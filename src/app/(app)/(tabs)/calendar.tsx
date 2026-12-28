import HeadlineText from '@/components/HeadlineText';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CalendarPage() {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={{ padding: 20 }}>
        <HeadlineText>Calendar</HeadlineText>
        <Text style={{ fontSize: 16, color: '#666F76', marginTop: 12 }}>
          Coming soon: your receipts by date
        </Text>
      </View>
    </View>
  );
}
