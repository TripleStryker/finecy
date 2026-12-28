import Fonts from '@/constants/Fonts';
import { useTheme } from '@/constants/theme';
import { Text, type TextProps } from 'react-native';

export default function HeadlineText(props: TextProps) {
  const { style, ...otherProps } = props;
  const { text } = useTheme();

  return (
    <Text
      accessibilityRole="header"
      style={[
        {
          fontSize: 32,
          fontFamily: Fonts.Serif,
          letterSpacing: -0.5,
          color: text,
        },
        style,
      ]}
      {...otherProps}
    />
  );
}
