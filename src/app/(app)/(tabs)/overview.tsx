import BodyText from '@/components/BodyText';
import HeadlineText from '@/components/HeadlineText';
import Fonts from '@/constants/Fonts';
import { formatDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { listReceipts } from '@/lib/receipts';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Receipts = Awaited<ReturnType<typeof listReceipts>>;

export default function OverviewPage() {
  const insets = useSafeAreaInsets();

  const [receipts, setReceipts] = useState<Receipts | null>(null);
  const [failed, setFailed] = useState(false);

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

  return (
    <FlatList
      style={{ backgroundColor: 'white' }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20 }}
      data={receipts}
      keyExtractor={(receipt) => receipt.id}
      ListHeaderComponent={
        <>
          <HeadlineText style={{ marginBottom: 12 }}>Receipts</HeadlineText>

          {failed && (
            <BodyText style={styles.hint}>
              Your receipts could not be loaded. Check your connection and open
              this page again.
            </BodyText>
          )}
          {!failed && receipts?.length === 0 && (
            <BodyText style={styles.hint}>
              Saved receipts will appear here.
            </BodyText>
          )}
        </>
      }
      renderItem={({ item: { id, transactions: entry } }) => (
        <Pressable
          style={styles.row}
          onPress={() => router.push(`/receipts/${id}`)}
        >
          <View style={{ flex: 1 }}>
            <BodyText style={styles.store} numberOfLines={1}>
              {entry.merchant}
            </BodyText>
            <BodyText style={{ color: '#666F76', marginTop: 2 }}>
              {formatDate(entry.purchase_date)}
            </BodyText>
          </View>

          <BodyText style={{ fontSize: 17 }}>
            {formatMoney(0 - entry.amount_minor, entry.currency)}
          </BodyText>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  hint: { color: '#666F76', fontSize: 15 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EAECF0',
  },
  store: { fontSize: 17, fontFamily: Fonts.Inter700 },
});
