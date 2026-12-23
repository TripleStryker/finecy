import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

type LinkCardProps = { title: string; text: string; onPress: () => void };

/** Something worth knowing, which opens the page that shows more. */
export default function LinkCard({ title, text, onPress }: LinkCardProps) {
  const theme = useTheme();
  const styles = useStyles();

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      onPress={onPress}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <BodyText style={styles.title}>{title}</BodyText>
        <BodyText style={styles.text}>{text}</BodyText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.muted} />
    </Pressable>
  );
}

const useStyles = themed((theme) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  title: { fontSize: 15, fontFamily: Fonts.Inter600 },
  text: { fontSize: 15, lineHeight: 21, color: theme.muted },
}));
