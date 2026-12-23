import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { Pressable, View } from 'react-native';

type MemoryPromptProps = {
  text: string;
  onAlways: () => void;
  onDecline: () => void;
};

export default function MemoryPrompt({
  text,
  onAlways,
  onDecline,
}: MemoryPromptProps) {
  const styles = useStyles();

  return (
    <View style={styles.prompt}>
      <BodyText style={{ fontSize: 15, lineHeight: 21 }}>{text}</BodyText>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable style={[styles.button, styles.yes]} onPress={onAlways}>
          <BodyText style={[styles.label, styles.yesLabel]}>
            Yes, always
          </BodyText>
        </Pressable>
        <Pressable style={styles.button} onPress={onDecline}>
          <BodyText style={styles.label}>No</BodyText>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = themed((theme) => ({
  prompt: {
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: theme.raised,
  },
  button: {
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.field,
  },
  label: { fontSize: 15, fontFamily: Fonts.Inter600 },
  yes: { backgroundColor: theme.accent, borderColor: theme.accent },
  yesLabel: { color: theme.onAccent },
}));
