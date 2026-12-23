import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import FieldSheet from '@/components/FieldSheet';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import type { Category } from '@/lib/categoryIndex';
import type { Remembered } from '@/lib/categoryMemory';
import { loadMemory, remember, saveCategory } from '@/lib/receipts';
import { useDialog } from '@/providers/DialogProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

type Editing = { category?: Category; parentId: string | null };

const showProblem = (error: unknown) =>
  Toast.show({
    type: 'error',
    text1: 'That did not work',
    text2: error instanceof Error ? error.message : 'Please try again.',
  });

/** The person's categories, and what the app remembers from their corrections. */
export default function CategoriesPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const ask = useDialog();
  const { categories, reload } = useCategories();

  const [editing, setEditing] = useState<Editing | null>(null);
  const [memory, setMemory] = useState<Remembered[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadMemory()
      .then(setMemory)
      .catch(() => setFailed(true));
  }, []);

  const remove = (category: Category) =>
    ask({
      title: `Remove ${category.name}?`,
      message:
        'You can’t choose it any more, and what the app remembered for it is forgotten. Spending already in it stays there.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Remove',
          onPress: async () => {
            try {
              await saveCategory({ ...category, archived: true });
              await reload();
              setMemory(await loadMemory());
            } catch (error) {
              showProblem(error);
            }
          },
        },
      ],
    });

  const forget = async (entry: Remembered) => {
    try {
      await remember([{ ...entry, category_id: null }]);
      setMemory((all) => all && all.filter((other) => other !== entry));
    } catch {
      showProblem(new Error('Check your connection and try again.'));
    }
  };

  const line = (category: Category) => (
    <View key={category.id} style={styles.row}>
      {category.parentId === null ? (
        <CategoryBadge id={category.id} />
      ) : (
        <View style={{ width: 44 }} />
      )}

      <BodyText style={styles.name}>{category.name}</BodyText>

      {category.own && (
        <>
          <Pressable
            style={styles.action}
            accessibilityLabel={`Rename ${category.name}`}
            onPress={() => setEditing({ category, parentId: null })}
          >
            <Ionicons name="pencil" size={20} color={theme.muted} />
          </Pressable>
          <Pressable
            style={styles.action}
            accessibilityLabel={`Remove ${category.name}`}
            onPress={() => remove(category)}
          >
            <Ionicons name="trash-outline" size={20} color={theme.muted} />
          </Pressable>
        </>
      )}
      {category.parentId === null && category.id !== 'deposits' && (
        <Pressable
          style={styles.action}
          accessibilityLabel={`New group in ${category.name}`}
          onPress={() => setEditing({ parentId: category.id })}
        >
          <Ionicons name="add" size={24} color={theme.active} />
        </Pressable>
      )}
    </View>
  );

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <BackButton fallback="/profile" />

      <HeadlineText>Categories</HeadlineText>

      <Pressable
        style={styles.row}
        onPress={() => setEditing({ parentId: null })}
      >
        <Ionicons name="add" size={24} color={theme.active} />
        <BodyText style={[styles.name, { color: theme.active }]}>
          New category
        </BodyText>
      </Pressable>

      {categories.mains
        .filter(({ id }) => id !== 'adjustment')
        .map((main) => [main, ...categories.children(main.id)].map(line))}

      <BodyText style={styles.section}>Remembered from you</BodyText>
      <BodyText style={styles.hint}>
        {failed
          ? 'This list could not be loaded. Check your connection and open this page again.'
          : memory?.length === 0
            ? 'When you move a scanned item or a whole receipt to another category, it is remembered here.'
            : 'New scans are sorted this way. Remove a line to let the scanner decide again.'}
      </BodyText>

      {memory?.map((entry) => (
        <View key={`${entry.kind}:${entry.key}`} style={styles.row}>
          <View style={{ flex: 1 }}>
            <BodyText style={{ fontSize: 17 }}>
              {entry.kind === 'place'
                ? `Everything from ${entry.label}`
                : entry.label}
            </BodyText>
            <BodyText style={styles.hint}>
              {categories.name(entry.category_id)}
              {entry.always ? ', always' : ', asks you first'}
            </BodyText>
          </View>
          <Pressable
            style={styles.action}
            accessibilityLabel={`Forget ${entry.label}`}
            onPress={() => forget(entry)}
          >
            <Ionicons name="close" size={22} color={theme.muted} />
          </Pressable>
        </View>
      ))}

      {editing && (
        <FieldSheet
          title={
            editing.category
              ? `Rename ${editing.category.name}`
              : editing.parentId
                ? `New group in ${categories.name(editing.parentId)}`
                : 'New category'
          }
          initial={editing.category?.name}
          action={editing.category ? 'Rename' : 'Create'}
          onClose={() => setEditing(null)}
          onSubmit={async (name) => {
            await saveCategory({
              id: editing.category?.id ?? null,
              name,
              parentId: editing.parentId,
            });
            await reload();
            setEditing(null);
          }}
        />
      )}
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
  },
  name: { fontSize: 17, flex: 1 },
  action: { padding: 8 },
  section: { fontSize: 19, fontFamily: Fonts.Inter600, marginTop: 28 },
  hint: { color: theme.muted, fontSize: 14, marginTop: 2 },
}));
