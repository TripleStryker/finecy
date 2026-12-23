import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import Fonts from '@/constants/Fonts';
import type { DraftItem } from '@/lib/receiptDraft';
import MemoryPrompt from '@/components/receipts/MemoryPrompt';
import { useCategories } from '@/providers/CategoriesProvider';
import { declineItem } from '@/lib/categoryMemory';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

type ItemRowProps = {
  item: DraftItem;
  onChange: (values: Partial<DraftItem>) => void;
  onChooseCategory: () => void;
};

export default function ItemRow({
  item,
  onChange,
  onChooseCategory,
}: ItemRowProps) {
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
            style={[styles.input, item.omitted && styles.omitted]}
            value={item.title}
            editable={!item.omitted}
            maxLength={200}
            placeholder="Item name"
            placeholderTextColor="#9BA2AA"
            accessibilityLabel="Item name"
            onChangeText={(title) => onChange({ title })}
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
                !item.categoryId && !item.omitted && { color: '#5AA4FE' },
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
          placeholderTextColor="#9BA2AA"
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
            color="#D0D5DD"
          />
        </Pressable>
      </View>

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

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#262D34',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    height: 40,
    padding: 0,
    color: 'white',
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  amount: { width: 72, textAlign: 'right' },
  omitted: { color: '#9BA2AA', textDecorationLine: 'line-through' },
  details: { color: '#9BA2AA', fontSize: 13 },
});
