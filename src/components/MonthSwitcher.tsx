import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatMonth } from '@/helpers/dates';
import { shiftMonth } from '@/lib/monthSummary';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

type MonthSwitcherProps = {
  month: string;
  onChange: (month: string) => void;
};

export default function MonthSwitcher({ month, onChange }: MonthSwitcherProps) {
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.months}>
      <Pressable
        style={styles.arrow}
        accessibilityLabel="Previous month"
        onPress={() => onChange(shiftMonth(month, -1))}
      >
        <Ionicons name="chevron-back" size={22} color={theme.text} />
      </Pressable>

      <BodyText style={styles.month}>{formatMonth(month)}</BodyText>

      <Pressable
        style={styles.arrow}
        accessibilityLabel="Next month"
        onPress={() => onChange(shiftMonth(month, 1))}
      >
        <Ionicons name="chevron-forward" size={22} color={theme.text} />
      </Pressable>
    </View>
  );
}

const useStyles = themed(() => ({
  months: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
    marginHorizontal: -10,
  },
  arrow: { padding: 11 },
  month: { fontSize: 17, fontFamily: Fonts.Inter600 },
}));
