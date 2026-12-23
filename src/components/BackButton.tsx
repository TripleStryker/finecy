import { useTheme } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';

/** Goes back, or to `fallback` when the page was opened directly. */
export default function BackButton({ fallback }: { fallback: Href }) {
  const { text } = useTheme();

  return (
    <Pressable
      style={{
        padding: 10,
        marginLeft: -12,
        marginBottom: 6,
        alignSelf: 'flex-start',
      }}
      accessibilityLabel="Back"
      accessibilityRole="button"
      onPress={() =>
        router.canGoBack() ? router.back() : router.replace(fallback)
      }
    >
      <Ionicons name="chevron-back" size={24} color={text} />
    </Pressable>
  );
}
