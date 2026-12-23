import BodyText from '@/components/BodyText';
import HeadlineText from '@/components/HeadlineText';
import { useTheme } from '@/constants/theme';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CalendarPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        gap: 8,
        padding: 22,
        paddingTop: insets.top + 18,
        backgroundColor: theme.background,
      }}
    >
      <HeadlineText>Calendar</HeadlineText>
      <BodyText style={{ color: theme.muted, fontSize: 16, lineHeight: 24 }}>
        This page is not ready yet. Your spending is on Home, and every saved
        receipt is in Receipts.
      </BodyText>
    </View>
  );
}
