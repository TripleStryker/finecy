import { categoryLook } from '@/constants/categories';
import { useCategories } from '@/providers/CategoriesProvider';
import IconSize from '@/svg/enums/IconSize';
import { View } from 'react-native';

export default function CategoryBadge({ id }: { id: string }) {
  const { categories } = useCategories();
  const { color, Icon } = categoryLook(categories.main(id));

  return (
    <View style={{ backgroundColor: color, padding: 10, borderRadius: 100 }}>
      <Icon size={IconSize.MD} color="white" />
    </View>
  );
}
