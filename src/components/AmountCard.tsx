import Bar from '@/components/Bar';
import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatMonth } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { shiftMonth } from '@/lib/monthSummary';
import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

type AmountCardProps = {
  month: string;
  /** Null while it is loading. */
  spent: number | null;
  before: number | null;
  budget?: number;
};

/** The page's main amount: what is left of the budget, or the spending compared with the month before. */
export default function AmountCard({
  month,
  spent,
  before,
  budget,
  children,
}: PropsWithChildren<AmountCardProps>) {
  const theme = useTheme();
  const styles = useStyles();

  const left = spent === null || budget === undefined ? null : budget - spent;
  const isOver = left !== null && left < 0;
  const main = left === null ? spent : Math.abs(left);
  const [whole, cents] =
    main === null ? [' ', ''] : formatMoney(main, 'EUR').split('.');
  const amountColor = isOver && { color: theme.onHeroProblem };
  const compareWith = budget ?? before;

  return (
    <View style={styles.card}>
      <BodyText style={styles.label}>
        {left === null ? 'Spent' : isOver ? 'Over budget' : 'Left to budget'} in{' '}
        {formatMonth(month)}
      </BodyText>
      <BodyText
        style={[styles.amount, amountColor]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {whole}
        {!!cents && (
          <BodyText style={[styles.cents, amountColor]}>.{cents}</BodyText>
        )}
      </BodyText>

      <View style={styles.row}>
        {spent !== null && budget !== undefined ? (
          <>
            <BodyText style={styles.label}>
              {formatMoney(spent, 'EUR')} spent
            </BodyText>
            <BodyText style={styles.label}>
              {formatMoney(budget, 'EUR')} budget
            </BodyText>
          </>
        ) : (
          <BodyText style={styles.label}>
            {before === null
              ? ' '
              : `${formatMonth(shiftMonth(month, -1))}: ${formatMoney(before, 'EUR')}`}
          </BodyText>
        )}
      </View>

      {spent !== null && compareWith !== null && compareWith > 0 && (
        <View style={{ marginTop: 10 }}>
          <Bar
            share={spent / compareWith}
            color={isOver ? theme.onHeroProblem : theme.accent}
            track={theme.heroTrack}
          />
        </View>
      )}

      {children}
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: { padding: 22, borderRadius: 24, backgroundColor: theme.hero },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 12,
  },
  label: { fontSize: 15, color: theme.onHeroMuted },
  amount: {
    marginTop: 4,
    marginBottom: 14,
    fontSize: 46,
    letterSpacing: -1,
    fontFamily: Fonts.Inter600,
    color: theme.onHero,
  },
  cents: { fontSize: 28, fontFamily: Fonts.Inter600, color: theme.onHero },
}));
