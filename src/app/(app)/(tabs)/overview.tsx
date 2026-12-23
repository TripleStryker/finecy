import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import ChoiceSheet from '@/components/ChoiceSheet';
import HeadlineText from '@/components/HeadlineText';
import ReceiptLine from '@/components/ReceiptLine';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDay } from '@/helpers/dates';
import { groupReceipts, shopsIn, type ReceiptOrder } from '@/lib/receiptList';
import { listReceipts } from '@/lib/receipts';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Receipts = Awaited<ReturnType<typeof listReceipts>>;

const ORDERS: { id: ReceiptOrder; name: string }[] = [
  { id: 'newest', name: 'Newest first' },
  { id: 'oldest', name: 'Oldest first' },
  { id: 'shop', name: 'By shop, A to Z' },
];

const ALL_SHOPS = '';

export default function OverviewPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();

  const [receipts, setReceipts] = useState<Receipts | null>(null);
  const [failed, setFailed] = useState(false);
  const [order, setOrder] = useState<ReceiptOrder>('newest');
  const [shop, setShop] = useState(ALL_SHOPS);
  const [choosing, setChoosing] = useState<'order' | 'shop' | null>(null);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      listReceipts()
        .then((data) => {
          if (!current) return;

          setFailed(false);
          setReceipts(data);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, []),
  );

  const shops = shopsIn(receipts ?? []);
  // Its last receipt may have been renamed since it was chosen.
  const chosenShop = shops.find(({ key }) => key === shop);
  const sections = groupReceipts(receipts ?? [], order, chosenShop?.key);

  const chip = (kind: 'order' | 'shop', text: string, label: string) => (
    <Pressable
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text}`}
      onPress={() => setChoosing(kind)}
    >
      <BodyText style={styles.chipText} numberOfLines={1}>
        {text}
      </BodyText>
      <Ionicons name="chevron-down" size={16} color={theme.muted} />
    </Pressable>
  );

  return (
    <>
      <SectionList
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={{ padding: 22, paddingTop: insets.top + 18 }}
        sections={sections}
        keyExtractor={(receipt) => receipt.id}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <>
            <HeadlineText style={{ marginBottom: 12 }}>Receipts</HeadlineText>

            {failed && (
              <BodyText style={styles.hint}>
                Your receipts could not be loaded. Check your connection and
                open this page again.
              </BodyText>
            )}
            {!failed && receipts?.length === 0 && (
              <>
                <BodyText style={styles.hint}>
                  Your saved receipts will be listed here.
                </BodyText>
                <Button
                  text="Scan a receipt"
                  icon="scan"
                  style={{ marginTop: 20 }}
                  onPress={() => router.push('/scanInvoice')}
                />
              </>
            )}

            {!!receipts?.length && (
              <View style={styles.chips}>
                {chip(
                  'order',
                  ORDERS.find(({ id }) => id === order)?.name ?? '',
                  'Order',
                )}
                {chip('shop', chosenShop?.name ?? 'All shops', 'Shop')}
              </View>
            )}
          </>
        }
        renderSectionHeader={({ section: { title } }) => (
          <BodyText style={[styles.section, order === 'shop' && styles.shop]}>
            {order === 'shop' ? title : formatDay(title)}
          </BodyText>
        )}
        renderItem={({ item: { id, transactions: entry } }) => (
          <ReceiptLine
            id={id}
            entry={entry}
            under={order === 'shop' ? 'shop' : 'day'}
          />
        )}
      />

      {choosing === 'order' && (
        <ChoiceSheet
          title="Order"
          options={ORDERS}
          chosen={order}
          onChoose={setOrder}
          onClose={() => setChoosing(null)}
        />
      )}

      {choosing === 'shop' && (
        <ChoiceSheet
          title="Show receipts from"
          options={[
            { id: ALL_SHOPS, name: 'All shops' },
            ...shops.map(({ key, name, count }) => ({
              id: key,
              name,
              details: String(count),
            })),
          ]}
          chosen={chosenShop?.key ?? ALL_SHOPS}
          onChoose={setShop}
          onClose={() => setChoosing(null)}
        />
      )}
    </>
  );
}

const useStyles = themed((theme) => ({
  hint: { color: theme.muted, fontSize: 16, lineHeight: 24 },
  chips: { flexDirection: 'row', gap: 10 },
  chip: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.field,
  },
  chipText: { fontSize: 15, fontFamily: Fonts.Inter600, flexShrink: 1 },
  section: { color: theme.muted, fontSize: 15, marginTop: 24 },
  shop: { color: theme.text, fontSize: 17, fontFamily: Fonts.Inter600 },
}));
