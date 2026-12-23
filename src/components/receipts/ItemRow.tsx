import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import type { DraftItem } from '@/lib/receiptDraft';
import MemoryPrompt from '@/components/receipts/MemoryPrompt';
import { useCategories } from '@/providers/CategoriesProvider';
import { declineItem } from '@/lib/categoryMemory';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, TextInput, View } from 'react-native';

type ItemRowProps = {
  item: DraftItem;
  /** How its price differs from last time. */
  priceNote?: string | null;
  onChange: (values: Partial<DraftItem>) => void;
  onChooseCategory: () => void;
};

export default function ItemRow({
  item,
  priceNote,
  onChange,
  onChooseCategory,
}: ItemRowProps) {
  const theme = useTheme();
  const styles = useStyles();
  const { categories } = useCategories();
  const category = item.categoryId
    ? categories.name(item.categoryId)
    : 'Choose a category';
  const quantity =
    item.quantity &&
    [item.quantity, item.unit, item.unitPrice && `× ${item.unitPrice}`]
      .filter(Boolean)
      .join(' ');
  const discount = item.discount && `${item.discount} off`;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable
          accessibilityLabel={`Category: ${category}. Change`}
          disabled={item.omitted}
          style={item.omitted && { opacity: 0.4 }}
          onPress={onChooseCategory}
        >
          <CategoryBadge id={item.categoryId} />
        </Pressable>

        <View style={{ flex: 1 }}>
          <TextInput
            style={[
              styles.input,
              styles.itemName,
              item.omitted && styles.omitted,
            ]}
            value={item.title}
            editable={!item.omitted}
            multiline
            submitBehavior="blurAndSubmit"
            maxLength={200}
            placeholder="Item name"
            placeholderTextColor={theme.muted}
            accessibilityLabel="Item name"
            onChangeText={(title) =>
              onChange({ title: title.replace(/\n/g, ' ') })
            }
          />

          <Pressable
            accessible={false}
            disabled={item.omitted}
            hitSlop={8}
            onPress={onChooseCategory}
          >
            <BodyText
              style={[
                styles.details,
                !item.categoryId && !item.omitted && styles.missing,
              ]}
            >
              {[category, quantity, discount].filter(Boolean).join(' · ')}
            </BodyText>
          </Pressable>
        </View>

        <TextInput
          style={[styles.input, styles.amount, item.omitted && styles.omitted]}
          value={item.amount}
          editable={!item.omitted}
          placeholder="0.00"
          placeholderTextColor={theme.muted}
          keyboardType="numeric"
          accessibilityLabel="Item amount"
          onChangeText={(amount) => onChange({ amount })}
        />

        <Pressable
          style={{ padding: 8 }}
          accessibilityLabel={item.omitted ? 'Put item back' : 'Remove item'}
          onPress={() => onChange({ omitted: !item.omitted })}
        >
          <Ionicons
            name={item.omitted ? 'arrow-undo' : 'close'}
            size={22}
            color={theme.muted}
          />
        </Pressable>
      </View>

      {!!priceNote && <BodyText style={styles.price}>{priceNote}</BodyText>}

      {item.question?.answer === 'none' && !item.omitted && (
        <MemoryPrompt
          text={
            item.question.exact
              ? `You put this in ${category} last time. Always do that?`
              : `Similar to “${item.question.label}”, which you put in ${category}. Always put this there too?`
          }
          onAlways={() =>
            item.question &&
            onChange({ question: { ...item.question, answer: 'always' } })
          }
          onDecline={() => onChange(declineItem(item))}
        />
      )}
      {item.question?.answer === 'always' && (
        <BodyText style={styles.details}>
          From now on this goes to {category} without asking.
        </BodyText>
      )}
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    gap: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    minHeight: 40,
    padding: 0,
    color: theme.text,
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  itemName: { paddingVertical: 8, textAlignVertical: 'center' },
  amount: { width: 72, textAlign: 'right', fontFamily: Fonts.Inter600 },
  missing: { color: theme.active, fontFamily: Fonts.Inter600 },
  omitted: { color: theme.muted, textDecorationLine: 'line-through' },
  price: { color: theme.active, fontSize: 14, marginLeft: 54 },
  details: { color: theme.muted, fontSize: 14 },
}));
