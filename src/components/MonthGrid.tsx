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
  /** Expected expenses that wait for a decision, in euro cents per date. */
  expected: Map<string, number>;
  today: string;
  chosen: string | null;
  onChoose: (date: string) => void;
};

/** A month of squares with each day's spending. The more expensive the day, the stronger its shade. */
export default function MonthGrid({
  month,
  days,
  expected,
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
    const waiting = expected.get(date) ?? 0;
    const { background, text } = theme.shades[shades.get(date) ?? 0];
    const color = date > today ? theme.muted : text;
    const label = [
      formatDay(date, today),
      spent !== 0 ? `${formatMoney(spent, 'EUR')} spent` : 'nothing spent',
      income > 0 && `${formatMoney(income, 'EUR')} income`,
      waiting > 0 && `${formatMoney(waiting, 'EUR')} expected`,
    ];

    return (
      <Pressable
        key={date}
        style={[styles.square, date === chosen && styles.chosen]}
        accessibilityRole="button"
        accessibilityLabel={label.filter(Boolean).join(', ')}
        accessibilityState={{ selected: date === chosen }}
        onPress={() => onChoose(date)}
      >
        <View style={[styles.shade, { backgroundColor: background }]}>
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
            {spent !== 0 || waiting > 0 ? shortAmount(spent || waiting) : ' '}
          </BodyText>
          {waiting > 0 && (
            <View style={[styles.waiting, { borderColor: text }]} />
          )}
          {income > 0 && (
            <View style={[styles.income, { borderColor: color }]} />
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View>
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
  week: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    color: theme.muted,
    marginBottom: 2,
  },
  square: {
    flex: 1,
    height: 60,
    padding: 2,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  // The gap inside the ring keeps it visible around every shade.
  chosen: { borderColor: theme.active },
  shade: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  // Lies over the square, so it takes no room from the amount.
  waiting: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  number: { fontSize: 12, opacity: 0.8 },
  today: { textDecorationLine: 'underline', fontFamily: Fonts.Inter600 },
  amount: { fontSize: 15, fontFamily: Fonts.Inter600 },
  income: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    backgroundColor: theme.accent,
  },
}));
