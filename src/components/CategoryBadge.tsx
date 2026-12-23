import { categoryById } from '@/constants/categories';
import IconSize from '@/svg/enums/IconSize';
import { View } from 'react-native';

export default function CategoryBadge({ id }: { id: string }) {
  const { color, Icon } = categoryById(id);

  return (
    <View style={{ backgroundColor: color, padding: 10, borderRadius: 100 }}>
      <Icon size={IconSize.MD} color="white" />
    </View>
  );
}
