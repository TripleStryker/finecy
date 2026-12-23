import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

type ReceiptLineProps = {
  id: string;
  /** Off when the list already says which day it is. */
  showDate?: boolean;
  entry: {
    merchant: string;
    purchase_date: string;
    amount_minor: number;
    currency: string;
  };
};

/** A saved receipt in a list. Tapping it opens the receipt. */
export default function ReceiptLine({
  id,
  entry,
  showDate = true,
}: ReceiptLineProps) {
  const styles = useStyles();

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      onPress={() => router.push(`/receipts/${id}`)}
    >
      <View style={{ flex: 1 }}>
        <BodyText style={styles.store} numberOfLines={1}>
          {entry.merchant}
        </BodyText>
        {showDate && (
          <BodyText style={styles.date}>
            {formatDate(entry.purchase_date)}
          </BodyText>
        )}
      </View>

      <BodyText style={styles.store}>
        {formatMoney(0 - entry.amount_minor, entry.currency)}
      </BodyText>
    </Pressable>
  );
}

const useStyles = themed((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  store: { fontSize: 17, fontFamily: Fonts.Inter600 },
  date: { color: theme.muted, marginTop: 3 },
}));
