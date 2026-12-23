import Fonts from '@/constants/Fonts';
import { useTheme } from '@/constants/theme';
import { Text, type TextProps } from 'react-native';

export default function BodyText(props: TextProps) {
  const { style, ...otherProps } = props;
  const { text } = useTheme();

  return (
    <Text
      style={[{ fontSize: 14, fontFamily: Fonts.Inter400, color: text }, style]}
      {...otherProps}
    />
  );
}
