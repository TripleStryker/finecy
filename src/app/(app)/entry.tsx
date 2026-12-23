import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import Loader from '@/components/Loader';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import DatePicker from '@/components/receipts/DatePicker';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate, toCalendarDate } from '@/helpers/dates';
import { deleteIncome, loadIncome, saveIncome } from '@/lib/ledger';
import { formatAmount, parseAmount } from '@/lib/money';
import { simpleDraft, savePayload } from '@/lib/receiptDraft';
import { isProbablySaved, newId, saveReceipt } from '@/lib/receipts';
import { useDialog } from '@/providers/DialogProvider';
import { useCategories } from '@/providers/CategoriesProvider';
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

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Adds spending or income without a receipt, or changes the income with the given id. */
export default function EntryPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const ask = useDialog();
  const { categories } = useCategories();
  const { id: incomeId, date: startDate } = useLocalSearchParams<{
    id?: string;
    date?: string;
  }>();

  // The same id is used for every try, so a repeated save never counts the money twice.
  const [id] = useState(() => incomeId ?? newId());
  const [isIncome, setIsIncome] = useState(!!incomeId);
  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(
    () => startDate ?? toCalendarDate(new Date()),
  );
  const [categoryId, setCategoryId] = useState('');
  const [sheet, setSheet] = useState<'date' | 'category' | null>(null);
  const [busy, setBusy] = useState(incomeId ? 'Opening income' : '');

  useEffect(() => {
    if (!incomeId) return;

    loadIncome(incomeId)
      .then((income) => {
        setName(income.merchant);
        setAmountText(formatAmount(income.amount_minor));
        setDate(income.purchase_date);
        setBusy('');
      })
      .catch(() => {
        Toast.show({
          type: 'error',
          text1: 'Could not open this income',
          text2: 'Check your connection and try again.',
        });
        goBack();
      });
  }, [incomeId]);

  const amount = parseAmount(amountText);
  const ready =
    !!name.trim() && !!amount && amount > 0 && (isIncome || !!categoryId);

  const run = async (label: string, work: () => Promise<string | null>) => {
    if (busy) return;

    setBusy(label);

    try {
      const done = await work();

      if (done) {
        Toast.show({ type: 'success', text1: done });
        goBack();
      } else {
        setBusy('');
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'That did not work',
        text2: error instanceof Error ? error.message : 'Please try again.',
      });
      setBusy('');
    }
  };

  const save = (evenIfSaved = false) =>
    run('Saving', async () => {
      if (!ready || !amount) return null;

      if (isIncome) {
        await saveIncome({ id, source: name.trim(), date, amount });

        return 'Income saved';
      }

      const payload = savePayload(
        simpleDraft(id, { name, date, amount, categoryId }),
      );

      if (!payload) return null;

      if (!evenIfSaved && (await isProbablySaved(payload))) {
        ask({
          title: 'You may have this already',
          message:
            'Saved spending has the same name, date and amount. Saving this too would count the money twice.',
          actions: [
            { text: 'Don’t save it', onPress: goBack },
            { text: 'It’s different, save it', onPress: () => save(true) },
          ],
        });

        return null;
      }

      await saveReceipt(payload);

      return 'Spending saved';
    });

  const remove = () =>
    ask({
      title: 'Delete this income?',
      message: 'This cannot be undone.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Delete',
          onPress: () =>
            run('Deleting', async () => {
              await deleteIncome(id);

              return 'Income deleted';
            }),
        },
      ],
    });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 22,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 32,
          gap: 12,
        }}
      >
        <View>
          <BackButton fallback="/" />
          <HeadlineText>{incomeId ? 'Income' : 'Add by hand'}</HeadlineText>
        </View>

        {!incomeId && (
          <View style={styles.kinds}>
            {[false, true].map((income) => (
              <Pressable
                key={String(income)}
                style={[styles.kind, isIncome === income && styles.chosen]}
                accessibilityRole="button"
                accessibilityState={{ selected: isIncome === income }}
                onPress={() => setIsIncome(income)}
              >
                <BodyText
                  style={[
                    styles.kindText,
                    isIncome === income && { color: theme.background },
                  ]}
                >
                  {income ? 'Income' : 'Spending'}
                </BodyText>
              </Pressable>
            ))}
          </View>
        )}

        <BodyText style={styles.label}>Amount in euros</BodyText>
        <TextInput
          style={styles.input}
          value={amountText}
          keyboardType="numeric"
          maxLength={12}
          accessibilityLabel="Amount in euros"
          onChangeText={setAmountText}
        />
        {!!amountText && (!amount || amount < 0) && (
          <BodyText style={styles.problem}>
            Enter an amount such as 12 or 12.50.
          </BodyText>
        )}

        <BodyText style={styles.label}>
          {isIncome ? 'Where it came from' : 'Place or what it was for'}
        </BodyText>
        <TextInput
          style={styles.input}
          value={name}
          maxLength={200}
          accessibilityLabel="Name"
          placeholder={isIncome ? 'For example Salary' : 'For example Rent'}
          placeholderTextColor={theme.muted}
          onChangeText={setName}
        />

        {!isIncome && (
          <>
            <BodyText style={styles.label}>Category</BodyText>
            <Pressable
              style={[styles.input, styles.choice]}
              accessibilityRole="button"
              accessibilityLabel="Category"
              onPress={() => setSheet('category')}
            >
              {!!categoryId && <CategoryBadge id={categoryId} />}
              <BodyText style={{ fontSize: 16 }}>
                {categoryId ? categories.name(categoryId) : 'Choose'}
              </BodyText>
            </Pressable>
          </>
        )}

        <BodyText style={styles.label}>Date</BodyText>
        <Pressable
          style={[styles.input, styles.choice]}
          accessibilityRole="button"
          accessibilityLabel="Date"
          onPress={() => setSheet('date')}
        >
          <BodyText style={{ fontSize: 16 }}>{formatDate(date)}</BodyText>
        </Pressable>

        <Button
          text={isIncome ? 'Save income' : 'Save spending'}
          disabled={!ready || !!busy}
          style={{ marginTop: 12 }}
          onPress={() => save()}
        />

        {incomeId && (
          <Button text="Delete income" kind="outline" onPress={remove} />
        )}
      </ScrollView>

      {sheet === 'date' && (
        <DatePicker
          date={date}
          onChoose={(chosen) => {
            setSheet(null);
            if (chosen) setDate(chosen);
          }}
        />
      )}

      {sheet === 'category' && (
        <CategoryPicker
          onChoose={(chosen) => {
            setSheet(null);
            if (chosen) setCategoryId(chosen);
          }}
        />
      )}

      {!!busy && <Loader text={busy} />}
    </KeyboardAvoidingView>
  );
}

const useStyles = themed((theme) => ({
  label: { color: theme.muted, fontSize: 15 },
  problem: { color: theme.problem, fontSize: 15 },
  kinds: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: theme.raised,
  },
  kind: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  chosen: { backgroundColor: theme.text },
  kindText: { fontSize: 16, fontFamily: Fonts.Inter600 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.field,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: theme.text,
    backgroundColor: theme.surface,
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
}));
