import Bar from '@/components/Bar';
import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDayShort } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import type { weeklyAmount } from '@/lib/weekly';
import { View } from 'react-native';

type WeeklyCardProps = { week: ReturnType<typeof weeklyAmount> };

/** What is safe to spend this week. Spending more is explained, not scolded. */
export default function WeeklyCard({
  week: { share, spent, left, setAside, until },
}: WeeklyCardProps) {
  const theme = useTheme();
  const styles = useStyles();
  const isOver = left < 0;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <BodyText style={styles.title}>Safe to spend this week</BodyText>
        <BodyText style={styles.amount}>
          {formatMoney(Math.max(0, left), 'EUR')}
        </BodyText>
      </View>
      {share > 0 && (
        <Bar share={spent / share} color={theme.active} track={theme.track} />
      )}
      <BodyText style={styles.text}>
        {isOver
          ? `You spent ${formatMoney(-left, 'EUR')} more than this week’s ${formatMoney(share, 'EUR')}, so the coming weeks get a little less.`
          : share === 0
            ? 'This month’s budget is fully used or set aside.'
            : `Until ${formatDayShort(until)}, from ${formatMoney(share, 'EUR')} for this week.`}
        {setAside > 0 &&
          ` ${formatMoney(setAside, 'EUR')} of the month’s budget is for expected expenses.`}
      </BodyText>
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    gap: 10,
    marginTop: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: { flexShrink: 1, fontSize: 16, fontFamily: Fonts.Inter600 },
  amount: { fontSize: 24, fontFamily: Fonts.Inter600 },
  text: { color: theme.muted, fontSize: 15, lineHeight: 21 },
}));
