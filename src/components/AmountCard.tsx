import Bar from '@/components/Bar';
import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatMonth } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { shiftMonth } from '@/lib/monthSummary';
import { View } from 'react-native';

type AmountCardProps = {
  label: string;
  month: string;
  /** Null while it is loading. */
  spent: number | null;
  before: number | null;
};

/** The page's main amount, compared with the whole month before. */
export default function AmountCard({
  label,
  month,
  spent,
  before,
}: AmountCardProps) {
  const theme = useTheme();
  const styles = useStyles();
  const [whole, cents] =
    spent === null ? [' ', ''] : formatMoney(spent, 'EUR').split('.');

  return (
    <View style={styles.card}>
      <BodyText style={styles.label}>{label}</BodyText>
      <BodyText style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
        {whole}
        {!!cents && <BodyText style={styles.cents}>.{cents}</BodyText>}
      </BodyText>

      <BodyText style={styles.label}>
        {before === null
          ? ' '
          : `${formatMonth(shiftMonth(month, -1))}: ${formatMoney(before, 'EUR')}`}
      </BodyText>
      {spent !== null && before !== null && before > 0 && (
        <View style={{ marginTop: 10 }}>
          <Bar
            share={spent / before}
            color={theme.accent}
            track={theme.heroTrack}
          />
        </View>
      )}
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: { padding: 22, borderRadius: 24, backgroundColor: theme.hero },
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
