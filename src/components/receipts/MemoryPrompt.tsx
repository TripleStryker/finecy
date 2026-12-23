import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { Pressable, StyleSheet, View } from 'react-native';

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
  return (
    <View style={{ gap: 6 }}>
      <BodyText style={{ color: '#D0D5DD', fontSize: 14 }}>{text}</BodyText>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable style={styles.button} onPress={onAlways}>
          <BodyText style={styles.label}>Yes, always</BodyText>
        </Pressable>
        <Pressable style={styles.button} onPress={onDecline}>
          <BodyText style={styles.label}>No</BodyText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 100,
    backgroundColor: '#343B42',
  },
  label: { color: 'white', fontSize: 14, fontFamily: Fonts.Inter700 },
});
