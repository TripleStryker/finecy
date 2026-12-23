import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { formatDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

type SpendingLineProps = {
  label: string;
  details?: string;
  spent: number;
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
  refunds = [],
  icon,
  onPress,
}: SpendingLineProps) {
  return (
    <Pressable
      style={{ paddingVertical: 8 }}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
    >
      <View style={styles.row}>
        {icon}

        <View style={{ flex: 1 }}>
          <BodyText style={{ fontSize: 18 }}>{label}</BodyText>
          {details && <BodyText style={styles.hint}>{details}</BodyText>}
        </View>

        <BodyText style={styles.amount}>{formatMoney(spent, 'EUR')}</BodyText>

        {onPress && (
          <Ionicons name="chevron-forward" size={18} color="#9BA2AA" />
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontSize: 18, fontFamily: Fonts.Inter700 },
  hint: { color: '#666F76', fontSize: 14 },
});
