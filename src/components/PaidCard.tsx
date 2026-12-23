import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDayShort } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { isInvestment, type Paid } from '@/lib/bills';
import { undoPayment } from '@/lib/billStore';
import { formatMoney } from '@/lib/money';
import { useDialog } from '@/providers/DialogProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

type PaidCardProps = {
  paid: Paid;
  today: string;
  /** Opens the payment, or the day it was made on. */
  onOpen: () => void;
  onChanged: () => void;
};

/** An expected expense that was paid, shown on its due date. It has no fill, because it is not new spending. */
export default function PaidCard({
  paid: { bill, date, paidOn, amount },
  today,
  onOpen,
  onChanged,
}: PaidCardProps) {
  const theme = useTheme();
  const styles = useStyles();
  const ask = useDialog();
  const { busy, run } = useWork(onChanged);
  const isElsewhere = paidOn !== date;
  const isPlan = isInvestment(bill);
  const verb = isPlan ? 'Invested' : 'Paid';
  const money = formatMoney(amount, 'EUR');

  const undo = () =>
    ask({
      title: isPlan
        ? `Undo investing in ${bill.name}?`
        : `Undo paying ${bill.name}?`,
      message: `${money} on ${formatDayShort(paidOn, today)} is removed from your ${isPlan ? 'investments' : 'spending'}, and ${bill.name} waits for you on ${formatDayShort(date, today)} again.`,
      actions: [
        { text: 'Keep it' },
        {
          text: isPlan ? 'Undo investment' : 'Undo payment',
          onPress: () =>
            run('Undoing', async () => {
              await undoPayment(bill.id, date);

              return `${bill.name} is expected again`;
            }),
        },
      ],
    });

  return (
    <View style={[styles.card, !!busy && { opacity: 0.6 }]}>
      <View style={styles.row}>
        <Ionicons name="checkmark-circle" size={28} color={theme.active} />
        <View style={{ flex: 1 }}>
          <BodyText style={styles.name}>{bill.name}</BodyText>
          <BodyText style={styles.details}>
            {isElsewhere
              ? `${verb} on ${formatDayShort(paidOn, today)}, and counted there`
              : `${verb} on its day`}
          </BodyText>
        </View>
        <BodyText style={[styles.name, isElsewhere && { color: theme.muted }]}>
          {money}
        </BodyText>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.link}
          accessibilityRole="button"
          onPress={onOpen}
        >
          <BodyText style={styles.linkText}>
            {isElsewhere
              ? `Go to ${formatDayShort(paidOn, today)}`
              : isPlan
                ? 'Open investment'
                : 'Open payment'}
          </BodyText>
        </Pressable>
        <Pressable
          style={styles.link}
          accessibilityRole="button"
          accessibilityLabel={`Undo ${bill.name}`}
          disabled={!!busy}
          onPress={undo}
        >
          <BodyText style={styles.linkText}>Undo</BodyText>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    marginTop: 10,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 4,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17, fontFamily: Fonts.Inter600 },
  details: { color: theme.muted, fontSize: 14, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 12, marginLeft: 32 },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { color: theme.active, fontSize: 15, fontFamily: Fonts.Inter600 },
}));
