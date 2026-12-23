import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import Sheet from '@/components/receipts/Sheet';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import {
  categoryName,
  subcategories,
  TAXONOMY,
} from '../../../supabase/functions/scan-receipt/categories';

type CategoryPickerProps = { onChoose: (id: string | null) => void };

export default function CategoryPicker({ onChoose }: CategoryPickerProps) {
  const { height } = useWindowDimensions();
  const [main, setMain] = useState<string | null>(null);

  const options = main
    ? [
        ...subcategories(main),
        { id: main, name: `${categoryName(main)}, not sorted` },
      ]
    : TAXONOMY;

  return (
    <Sheet onClose={() => (main ? setMain(null) : onChoose(null))}>
      {main && (
        <Pressable
          style={styles.row}
          accessibilityLabel="All categories"
          onPress={() => setMain(null)}
        >
          <Ionicons name="chevron-back" size={22} color="white" />
          <BodyText style={styles.name}>{categoryName(main)}</BodyText>
        </Pressable>
      )}

      <ScrollView key={main} style={{ maxHeight: height * 0.7 }}>
        {options.map(({ id, name }) => {
          const opens = !main && subcategories(id).length > 0;

          return (
            <Pressable
              key={id}
              style={styles.row}
              onPress={() => (opens ? setMain(id) : onChoose(id))}
            >
              <CategoryBadge id={id} />
              <BodyText style={styles.name}>{name}</BodyText>
              {opens && (
                <Ionicons name="chevron-forward" size={18} color="#9BA2AA" />
              )}
            </Pressable>
          );
        })}
      </ScrollView>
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
  name: { color: 'white', fontSize: 17, flex: 1 },
});
