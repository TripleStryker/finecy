import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDay } from '@/helpers/dates';
import {
  shadesOf,
  shortAmount,
  weeksOf,
  type CalendarDay,
} from '@/lib/calendar';
import { formatMoney } from '@/lib/money';
import { Pressable, View } from 'react-native';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type MonthGridProps = {
  month: string;
  days: Map<string, CalendarDay<unknown>>;
  today: string;
  chosen: string | null;
  onChoose: (date: string) => void;
};

/** A month of squares with each day's spending. The more expensive the day, the stronger its shade. */
export default function MonthGrid({
  month,
  days,
  today,
  chosen,
  onChoose,
}: MonthGridProps) {
  const theme = useTheme();
  const styles = useStyles();
  const shades = shadesOf(days);

  const square = (date: string | null, index: number) => {
    if (!date) return <View key={index} style={styles.square} />;

    const { spent = 0, income = 0 } = days.get(date) ?? {};
    const { background, text } = theme.shades[shades.get(date) ?? 0];
    const color = date > today ? theme.muted : text;
    const label = [
      formatDay(date, today),
      spent !== 0 ? `${formatMoney(spent, 'EUR')} spent` : 'nothing spent',
      income > 0 && `${formatMoney(income, 'EUR')} income`,
    ];

    return (
      <Pressable
        key={date}
        style={[
          styles.square,
          { backgroundColor: background },
          date === chosen && styles.chosen,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label.filter(Boolean).join(', ')}
        accessibilityState={{ selected: date === chosen }}
        onPress={() => onChoose(date)}
      >
        <BodyText
          style={[styles.number, { color }, date === today && styles.today]}
        >
          {Number(date.slice(8))}
        </BodyText>
        <BodyText
          style={[styles.amount, { color }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {spent !== 0 ? shortAmount(spent) : ' '}
        </BodyText>
        {income > 0 && <View style={styles.income} />}
      </Pressable>
    );
  };

  return (
    <View style={{ gap: 5 }}>
      <View style={styles.week}>
        {WEEKDAYS.map((day) => (
          <BodyText key={day} style={styles.weekday}>
            {day}
          </BodyText>
        ))}
      </View>

      {weeksOf(month).map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map(square)}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed((theme) => ({
  week: { flexDirection: 'row', gap: 5 },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    color: theme.muted,
    marginBottom: 2,
  },
  square: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chosen: { borderColor: theme.accent },
  number: { fontSize: 12, opacity: 0.8 },
  today: { textDecorationLine: 'underline', fontFamily: Fonts.Inter600 },
  amount: { fontSize: 15, fontFamily: Fonts.Inter600 },
  income: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.accent,
  },
}));
