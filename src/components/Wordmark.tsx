import HeadlineText from '@/components/HeadlineText';
import { useTheme } from '@/constants/theme';
import { Text } from 'react-native';

export default function Wordmark({ size = 34 }: { size?: number }) {
  const { accent } = useTheme();

  return (
    <HeadlineText
      style={{ fontSize: size, letterSpacing: size * -0.03 }}
      accessibilityLabel="Finecy"
    >
      finecy<Text style={{ color: accent }}>.</Text>
    </HeadlineText>
  );
}
