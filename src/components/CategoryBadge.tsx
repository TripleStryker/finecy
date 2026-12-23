import { categoryIcon } from '@/constants/categories';
import { useTheme } from '@/constants/theme';
import { useCategories } from '@/providers/CategoriesProvider';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { View } from 'react-native';

export default function CategoryBadge({ id }: { id: string }) {
  const { categories } = useCategories();
  const { badge, onBadge } = useTheme();

  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: badge,
      }}
    >
      <MaterialCommunityIcons
        name={categoryIcon(id, categories.main(id))}
        size={22}
        color={onBadge}
      />
    </View>
  );
}
