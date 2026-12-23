import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import Sheet from '@/components/receipts/Sheet';
import { CATEGORIES } from '@/constants/categories';
import { Pressable, StyleSheet } from 'react-native';

type CategoryPickerProps = { onChoose: (id: string | null) => void };

export default function CategoryPicker({ onChoose }: CategoryPickerProps) {
  return (
    <Sheet onClose={() => onChoose(null)}>
      {CATEGORIES.map(({ id, name }) => (
        <Pressable key={id} style={styles.row} onPress={() => onChoose(id)}>
          <CategoryBadge id={id} />
          <BodyText style={{ color: 'white', fontSize: 17 }}>{name}</BodyText>
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
  },
});
