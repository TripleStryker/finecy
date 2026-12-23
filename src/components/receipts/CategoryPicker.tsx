import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import FieldSheet from '@/components/FieldSheet';
import Sheet from '@/components/receipts/Sheet';
import { themed, useTheme } from '@/constants/theme';
import { canHaveBudget } from '@/lib/budgets';
import { saveCategory } from '@/lib/receipts';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions } from 'react-native';

type CategoryPickerProps = {
  onChoose: (id: string | null) => void;
  /** For budgets and filters: a main category stands for everything in it. */
  wholeCategories?: boolean;
};

export default function CategoryPicker({
  onChoose,
  wholeCategories = false,
}: CategoryPickerProps) {
  const theme = useTheme();
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const { categories, reload } = useCategories();
  const [main, setMain] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const mainName = main && categories.name(main);
  const options = main
    ? [
        ...(wholeCategories ? [{ id: main, name: `All of ${mainName}` }] : []),
        ...categories.children(main),
        ...(wholeCategories
          ? []
          : [{ id: main, name: `${mainName}, not sorted` }]),
      ]
    : categories.mains.filter(
        ({ id }) => !wholeCategories || canHaveBudget(id),
      );

  if (creating) {
    return (
      <FieldSheet
        title={mainName ? `New group in ${mainName}` : 'New category'}
        action="Create and use"
        onClose={() => setCreating(false)}
        onSubmit={async (name) => {
          const id = await saveCategory({ id: null, name, parentId: main });

          await reload();
          onChoose(id);
        }}
      />
    );
  }

  return (
    <Sheet onClose={() => (main ? setMain(null) : onChoose(null))}>
      {main && (
        <Pressable
          style={styles.row}
          accessibilityLabel="All categories"
          onPress={() => setMain(null)}
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
          <BodyText style={styles.name}>{mainName}</BodyText>
        </Pressable>
      )}

      <ScrollView key={main} style={{ maxHeight: height * 0.65 }}>
        {options.map(({ id, name }) => {
          const opens = !main && categories.children(id).length > 0;

          return (
            <Pressable
              key={id}
              style={styles.row}
              onPress={() => (opens ? setMain(id) : onChoose(id))}
            >
              <CategoryBadge id={id} />
              <BodyText style={styles.name}>{name}</BodyText>
              {opens && (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={theme.muted}
                />
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable style={styles.row} onPress={() => setCreating(true)}>
        <Ionicons name="add" size={24} color={theme.active} />
        <BodyText style={[styles.name, { color: theme.active }]}>
          {mainName ? `New group in ${mainName}` : 'New category'}
        </BodyText>
      </Pressable>
    </Sheet>
  );
}

const useStyles = themed((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 8,
  },
  name: { fontSize: 17, flex: 1 },
}));
