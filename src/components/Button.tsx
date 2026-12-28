import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

type ButtonProps = {
  text: string;
  onPress: () => void;
  /** Gold is for the one thing to do next on a page. Everything else is an outline. */
  kind?: 'gold' | 'outline';
  icon?: ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function Button({
  text,
  onPress,
  kind = 'gold',
  icon,
  disabled = false,
  style,
}: ButtonProps) {
  const styles = useStyles();
  const label = kind === 'gold' ? styles.goldText : styles.outlineText;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        styles[kind],
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
        style,
      ]}
      onPress={onPress}
    >
      {icon && <Ionicons name={icon} size={22} color={label.color} />}
      <BodyText style={[styles.text, label]} numberOfLines={1}>
        {text}
      </BodyText>
    </Pressable>
  );
}

const useStyles = themed((theme) => ({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
    height: 56,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
  },
  gold: { backgroundColor: theme.accent, borderColor: theme.accent },
  outline: { borderColor: theme.field },
  text: { fontSize: 17, fontFamily: Fonts.Inter600, flexShrink: 1 },
  goldText: { color: theme.onAccent },
  outlineText: { color: theme.text },
}));
