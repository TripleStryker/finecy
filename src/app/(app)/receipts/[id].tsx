import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Loader from '@/components/Loader';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import DatePicker from '@/components/receipts/DatePicker';
import ItemRow from '@/components/receipts/ItemRow';
import MemoryPrompt from '@/components/receipts/MemoryPrompt';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { sayDone } from '@/helpers/notify';
import { describeChange } from '@/helpers/priceText';
import {
  changeOf,
  pricedItem,
  pricesOn,
  type PriceHistory,
} from '@/lib/prices';
import { loadPrices } from '@/lib/priceStore';
import { formatDate } from '@/helpers/dates';
import { declinePlace, lessonsFrom } from '@/lib/categoryMemory';
import { formatAmount, formatMoney, parseAmount } from '@/lib/money';
import {
  newItem,
  reviewDraft,
  savePayload,
  type DraftItem,
  type ReceiptDraft,
} from '@/lib/receiptDraft';
import {
  discardScan,
  dropLocalDraft,
  isProbablySaved,
  keepLocalDraft,
  loadLocalDraft,
  loadReceipt,
  newId,
  receiptPhotoUrl,
  remember,
  saveReceipt,
} from '@/lib/receipts';
import { useAuth } from '@/providers/AuthProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

const goBack = () =>
  router.canGoBack() ? router.back() : router.replace('/overview');

export default function ReceiptPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const ask = useDialog();
  const { session } = useAuth();
  const { categories } = useCategories();
  const userId = session?.user.id ?? '';
  const { id, draft: isDraft } = useLocalSearchParams<{
    id: string;
    draft?: string;
  }>();

  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [changed, setChanged] = useState(false);
  const [working, setWorking] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [choosingDate, setChoosingDate] = useState(false);
  const [prices, setPrices] = useState<PriceHistory>(new Map());
  const [categoryFor, setCategoryFor] = useState<string | null>(null);

  useEffect(() => {
    if (isDraft) {
      const local = loadLocalDraft(userId);

      if (local?.id === id) setDraft(local);
      else goBack();

      return;
    }

    loadReceipt(id)
      .then(setDraft)
      .catch(() => {
        Toast.show({
          type: 'error',
          text1: 'Could not open this receipt',
          text2: 'Check your connection and try again.',
        });
        goBack();
      });
  }, [id, isDraft, userId]);

  // The receipt is useful without this, so a failure is not mentioned.
  useEffect(() => {
    loadPrices(userId).then(setPrices, () => undefined);
  }, [userId]);

  if (!draft) return <Loader text="Opening receipt" />;

  const update = (values: Partial<ReceiptDraft>) => {
    const next = { ...draft, ...values };

    setDraft(next);
    setChanged(true);

    // An unfinished new receipt survives closing the app.
    if (isDraft) keepLocalDraft(userId, next);
  };

  const updateItem = (key: string, values: Partial<DraftItem>) =>
    update({
      items: draft.items.map((item) =>
        item.key === key ? { ...item, ...values } : item,
      ),
    });

  const addItem = (values?: Partial<DraftItem>) =>
    update({ items: [...draft.items, newItem(newId(), values)] });

  const review = reviewDraft(draft);
  const payload = savePayload(draft);
  const difference = review.difference ?? 0;
  const show = (minor: number) => formatMoney(minor, draft.currency || 'EUR');

  const priceNote = (item: DraftItem) => {
    const amount = parseAmount(item.amount, draft.currency);

    if (!draft.date || !amount) return null;

    const [now] = pricesOn(
      {
        currency: draft.currency,
        purchase_date: draft.date,
        merchant: draft.merchant,
      },
      id,
      [pricedItem(item, amount, draft.currency)],
    );
    const change = now && changeOf(now, prices);

    return change && describeChange(change);
  };

  const discard = async () => {
    setWorking('Removing');

    try {
      if (draft.scanId) await discardScan(draft.scanId);

      dropLocalDraft(userId);
      sayDone('Receipt removed');
      goBack();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Not removed',
        text2: error instanceof Error ? error.message : 'Please try again.',
      });
      setWorking('');
    }
  };

  const save = async (evenIfSaved = false) => {
    if (!payload || working) return;

    setWorking('Saving');

    try {
      if (isDraft && !evenIfSaved && (await isProbablySaved(payload))) {
        setWorking('');
        ask({
          title: 'You may have this receipt already',
          message:
            'A saved receipt has the same store, date and total. Saving this one too would count the money twice. If you don’t save it, this one is removed and the saved one stays.',
          actions: [
            { text: 'Don’t save it', onPress: discard },
            { text: 'It’s different, save it', onPress: () => save(true) },
          ],
        });

        return;
      }

      await saveReceipt(payload);

      if (isDraft) dropLocalDraft(userId);

      const lessons = lessonsFrom(draft, categories);
      const remembered = await remember(lessons).then(
        () => true,
        () => false,
      );

      sayDone(
        'Receipt saved',
        !remembered
          ? 'Your category choices could not be remembered this time.'
          : lessons.some((lesson) => lesson.category_id)
            ? 'Your category choices are remembered.'
            : undefined,
        remembered ? 'success' : 'warn',
      );
      router.dismissTo('/overview');
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Not saved',
        text2: error instanceof Error ? error.message : 'Please try again.',
      });
      setWorking('');
    }
  };

  const close = () => {
    if (isDraft) {
      return ask({
        title: 'Finish this receipt later?',
        message: 'It is not saved yet, so it does not count in your spending.',
        actions: [
          { text: 'Keep it for later', onPress: goBack },
          { text: 'Remove it', onPress: discard },
        ],
      });
    }

    if (!changed) return goBack();

    ask({
      title: 'Leave without saving?',
      message: 'Your changes will be lost.',
      actions: [{ text: 'Stay' }, { text: 'Leave', onPress: goBack }],
    });
  };

  const togglePhoto = async () => {
    if (photoUrl || !draft.scanId) return setPhotoUrl(null);

    const url = await receiptPhotoUrl(draft.scanId);

    if (url) setPhotoUrl(url);
    else Toast.show({ type: 'error', text1: 'The photo could not be opened' });
  };

  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: theme.background,
        paddingTop: insets.top,
      }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Pressable
          style={{ padding: 8 }}
          accessibilityLabel="Close"
          onPress={close}
        >
          <Ionicons name="close" size={26} color={theme.text} />
        </Pressable>

        <BodyText style={styles.title}>
          {isDraft ? 'Check your receipt' : 'Receipt'}
        </BodyText>

        <View style={{ width: 42 }} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          paddingBottom: 28,
        }}
      >
        {draft.scanId && (
          <Pressable style={styles.linkArea} onPress={togglePhoto}>
            <BodyText style={styles.link}>
              {photoUrl ? 'Hide photo' : 'Show photo'}
            </BodyText>
          </Pressable>
        )}

        {photoUrl && (
          <Image
            source={{ uri: photoUrl }}
            style={{ height: 420 }}
            contentFit="contain"
            accessibilityLabel="Receipt photo"
          />
        )}

        <BodyText style={styles.label}>Store</BodyText>
        <TextInput
          style={styles.input}
          value={draft.merchant}
          maxLength={200}
          accessibilityLabel="Store"
          onChangeText={(merchant) => update({ merchant })}
        />

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1.3, gap: 12 }}>
            <BodyText style={styles.label}>Date</BodyText>
            <Pressable
              style={[styles.input, { justifyContent: 'center' }]}
              onPress={() => setChoosingDate(true)}
            >
              <BodyText style={styles.value}>
                {draft.date ? formatDate(draft.date) : 'Choose'}
              </BodyText>
            </Pressable>
          </View>

          <View style={{ flex: 1, gap: 12 }}>
            <BodyText style={styles.label}>Total</BodyText>
            <TextInput
              style={styles.input}
              value={draft.total}
              keyboardType="numeric"
              accessibilityLabel="Total"
              onChangeText={(total) => update({ total })}
            />
          </View>

          <View style={{ flex: 0.8, gap: 12 }}>
            <BodyText style={styles.label}>Currency</BodyText>
            <TextInput
              style={styles.input}
              value={draft.currency}
              maxLength={3}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel="Currency"
              onChangeText={(currency) =>
                update({ currency: currency.toUpperCase() })
              }
            />
          </View>
        </View>

        <View style={styles.summary}>
          {review.problems.map((problem) => (
            <BodyText key={problem} style={styles.problem}>
              {problem}
            </BodyText>
          ))}

          {review.itemsTotal !== null && (
            <BodyText style={styles.sum}>
              Items add up to {show(review.itemsTotal)}
            </BodyText>
          )}

          {difference !== 0 && (
            <>
              <BodyText style={styles.problem}>
                {difference > 0
                  ? `The items are ${show(difference)} less than the total. Check for a missing item or a wrong amount.`
                  : `The items are ${show(-difference)} more than the total. Check for a missed discount or a wrong amount.`}
              </BodyText>

              <Button
                text="Add as an adjustment"
                kind="outline"
                onPress={() =>
                  addItem({
                    title: 'Adjustment',
                    categoryId: 'adjustment',
                    amount: formatAmount(difference, draft.currency),
                  })
                }
              />
            </>
          )}
        </View>

        <BodyText style={styles.section}>Items</BodyText>
        <BodyText style={styles.label}>
          Tap an icon to change where an item belongs.
        </BodyText>

        {draft.placeQuestion && (
          <View style={styles.summary}>
            {draft.placeQuestion.answer === 'none' ? (
              <MemoryPrompt
                text={`You put everything from ${draft.placeQuestion.label} in ${categories.name(draft.placeQuestion.categoryId)} last time. Always do that?`}
                onAlways={() =>
                  draft.placeQuestion &&
                  update({
                    placeQuestion: { ...draft.placeQuestion, answer: 'always' },
                  })
                }
                onDecline={() => update(declinePlace(draft))}
              />
            ) : (
              <BodyText style={styles.label}>
                From now on everything from {draft.placeQuestion.label} goes to{' '}
                {categories.name(draft.placeQuestion.categoryId)} without
                asking.
              </BodyText>
            )}
          </View>
        )}

        {draft.items.map((item) => (
          <ItemRow
            key={item.key}
            item={item}
            priceNote={priceNote(item)}
            onChange={(values) => updateItem(item.key, values)}
            onChooseCategory={() => setCategoryFor(item.key)}
          />
        ))}

        <Pressable style={styles.linkArea} onPress={() => addItem()}>
          <BodyText style={styles.link}>Add an item</BodyText>
        </Pressable>

        <BodyText style={styles.label}>Note</BodyText>
        <TextInput
          style={[styles.input, styles.note]}
          value={draft.note}
          multiline
          maxLength={2000}
          accessibilityLabel="Note"
          onChangeText={(note) => update({ note })}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <Button
          text="Save receipt"
          disabled={!payload || !!working}
          onPress={() => save()}
        />
      </View>

      {choosingDate && (
        <DatePicker
          date={draft.date}
          onChoose={(date) => {
            setChoosingDate(false);
            if (date) update({ date });
          }}
        />
      )}

      {categoryFor && (
        <CategoryPicker
          onChoose={(categoryId) => {
            setCategoryFor(null);
            if (categoryId) {
              updateItem(categoryFor, { categoryId, question: undefined });
            }
          }}
        />
      )}

      {!!working && <Loader text={working} />}
    </KeyboardAvoidingView>
  );
}

const useStyles = themed((theme) => ({
  header: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 18, fontFamily: Fonts.Inter600 },
  section: { fontSize: 19, fontFamily: Fonts.Inter600, marginTop: 12 },
  label: { color: theme.muted, fontSize: 15 },
  value: { fontSize: 16 },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: theme.field,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: theme.text,
    backgroundColor: theme.surface,
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  note: { height: 90, paddingVertical: 12, textAlignVertical: 'top' },
  linkArea: { paddingVertical: 10, alignSelf: 'flex-start' },
  link: { color: theme.active, fontSize: 16, fontFamily: Fonts.Inter600 },
  summary: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  sum: { fontSize: 17, fontFamily: Fonts.Inter600 },
  problem: { color: theme.problem, fontSize: 15, lineHeight: 21 },
  footer: {
    paddingTop: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    backgroundColor: theme.background,
  },
}));
