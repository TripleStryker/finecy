import Bar from '@/components/Bar';
import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type SpendingLineProps = {
  label: string;
  details?: string;
  spent: number;
  /** Its part of the page's total, from 0 to 1. Draws a bar. */
  share?: number;
  /** Shows how much of this budget is used, instead of `share` and `details`. */
  budget?: number;
  refunds?: { amount: number; date: string }[];
  icon?: ReactNode;
  onPress?: () => void;
};

const explainNegative = (refunds: { amount: number; date: string }[]) => {
  const list = refunds.map(
    ({ amount, date }) =>
      `${formatMoney(amount, 'EUR')} back on ${formatDate(date)}`,
  );

  return `Below zero because you got ${list.join(' and ')}. You don’t owe anything.`;
};

export default function SpendingLine({
  label,
  details,
  spent,
  share,
  budget,
  refunds = [],
  icon,
  onPress,
}: SpendingLineProps) {
  const theme = useTheme();
  const styles = useStyles();

  const left = budget === undefined ? 0 : budget - spent;
  const isOver = left < 0;
  const hint =
    budget === undefined
      ? details
      : `${formatMoney(Math.abs(left), 'EUR')} ${isOver ? 'over' : 'left'}`;
  const bar = budget === undefined ? share : spent / budget;

  return (
    <Pressable
      style={({ pressed }) => [
        { paddingVertical: 11 },
        pressed && { opacity: 0.6 },
      ]}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
    >
      <View style={styles.row}>
        {icon}

        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <BodyText style={{ fontSize: 17 }}>{label}</BodyText>
              {hint && (
                <BodyText
                  style={[styles.hint, isOver && { color: theme.problem }]}
                >
                  {hint}
                </BodyText>
              )}
            </View>

            <BodyText style={styles.amount}>
              {formatMoney(spent, 'EUR')}
              {budget !== undefined && ` / ${formatMoney(budget, 'EUR')}`}
            </BodyText>
          </View>

          {bar !== undefined && (bar > 0 || budget !== undefined) && (
            <Bar
              share={bar}
              color={isOver ? theme.problem : theme.active}
              track={theme.track}
            />
          )}
        </View>

        {onPress && (
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        )}
      </View>

      {spent < 0 && refunds.length > 0 && (
        <BodyText style={[styles.hint, { marginTop: 6 }]}>
          {explainNegative(refunds)}
        </BodyText>
      )}
    </Pressable>
  );
}

const useStyles = themed((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontSize: 17, fontFamily: Fonts.Inter600 },
  hint: { color: theme.muted, fontSize: 14, marginTop: 2 },
}));
