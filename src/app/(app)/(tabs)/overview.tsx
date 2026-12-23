import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import ReceiptLine from '@/components/ReceiptLine';
import { useTheme } from '@/constants/theme';
import { listReceipts } from '@/lib/receipts';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Receipts = Awaited<ReturnType<typeof listReceipts>>;

export default function OverviewPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const hint = { color: theme.muted, fontSize: 16, lineHeight: 24 };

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
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{ padding: 22, paddingTop: insets.top + 18 }}
      data={receipts}
      keyExtractor={(receipt) => receipt.id}
      ListHeaderComponent={
        <>
          <HeadlineText style={{ marginBottom: 12 }}>Receipts</HeadlineText>

          {failed && (
            <BodyText style={hint}>
              Your receipts could not be loaded. Check your connection and open
              this page again.
            </BodyText>
          )}
          {!failed && receipts?.length === 0 && (
            <>
              <BodyText style={hint}>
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
        </>
      }
      renderItem={({ item: { id, transactions: entry } }) => (
        <ReceiptLine id={id} entry={entry} />
      )}
    />
  );
}
