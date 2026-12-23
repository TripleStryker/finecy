import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

type ReceiptLineProps = {
  id: string;
  /** What the heading above already says, so the line does not repeat it. */
  under?: 'day' | 'shop';
  entry: {
    merchant: string;
    purchase_date: string;
    amount_minor: number;
    currency: string;
  };
};

/** A saved receipt in a list. Tapping it opens the receipt. */
export default function ReceiptLine({ id, entry, under }: ReceiptLineProps) {
  const styles = useStyles();
  const date = formatDate(entry.purchase_date);

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      onPress={() => router.push(`/receipts/${id}`)}
    >
      <View style={{ flex: 1 }}>
        <BodyText
          style={under === 'shop' ? styles.day : styles.store}
          numberOfLines={1}
        >
          {under === 'shop' ? date : entry.merchant}
        </BodyText>
        {!under && <BodyText style={styles.date}>{date}</BodyText>}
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
  day: { fontSize: 17 },
  date: { color: theme.muted, marginTop: 3 },
}));
