import HeadlineText from '@/components/HeadlineText';
import SavedItemPicker from '@/components/SavedItemPicker';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import formatMonth from '@/helpers/formatMonth';
import getInvoiceMonth from '@/helpers/getInvoiceMonth';
import renameSubcategory from '@/helpers/renameSubcategory';
import useInvoices from '@/hooks/useInvoices';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import type { CategoryGroup, Item } from '@/types/Invoice';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const NO_SUBCATEGORY = 'No subcategory';

const getSum = (items: Item[]) =>
  items.reduce((acc, item) => acc + (item.total_price || 0), 0);

export default function CategoryPage() {
  const insets = useSafeAreaInsets();

  const { name, month } = useLocalSearchParams<{
    name: string;
    month: string;
  }>();

  const { invoices, loading, changeItems } = useInvoices();

  const [openSubcategory, setOpenSubcategory] = useState<string>();
  const [selected, setSelected] = useState<Item>();

  // New name of the open subcategory while it is being renamed
  const [newName, setNewName] = useState<string>();

  const items = invoices
    .filter((invoice) => getInvoiceMonth(invoice) === month)
    .flatMap((invoice) => invoice.categories as CategoryGroup[])
    .filter((category) => category.name === name)
    .flatMap((category) => category.items);

  const subcategories = items.reduce(
    (acc, item) => {
      const subcategory = item.subcategory || NO_SUBCATEGORY;

      acc[subcategory] = [...(acc[subcategory] || []), item];

      return acc;
    },
    {} as Record<string, Item[]>,
  );

  const sorted = Object.entries(subcategories).sort(
    (a, b) => getSum(b[1]) - getSum(a[1]),
  );

  const rename = () => {
    const title = newName?.trim();

    setNewName(undefined);

    if (!title || !openSubcategory || title === openSubcategory) {
      return;
    }

    // An existing name is used as it is already written
    const to =
      Object.keys(subcategories).find(
        (subcategory) =>
          subcategory !== openSubcategory &&
          subcategory.toLowerCase() === title.toLowerCase(),
      ) || title;

    if (openSubcategory === NO_SUBCATEGORY) {
      // Only the products on this page, others may be something else
      const shown = subcategories[NO_SUBCATEGORY];

      changeItems(
        (item) => shown.includes(item),
        name,
        () => ({ subcategory: to }),
      );
    } else {
      changeItems(
        (item, category) =>
          category === name && item.subcategory === openSubcategory,
        name,
        () => ({ subcategory: to }),
      );
    }

    renameSubcategory(
      name,
      openSubcategory === NO_SUBCATEGORY ? undefined : openSubcategory,
      to,
    );
    setOpenSubcategory(to);
  };

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={[styles.row, { padding: 20, paddingLeft: 12 }]}>
        <Pressable style={{ padding: 8 }} onPress={() => router.back()}>
          <CaretIcon color="#1B2128" />
        </Pressable>

        <View style={{ flex: 1 }}>
          <HeadlineText>{capitalizeFirstLetter(name)}</HeadlineText>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 20,
          paddingTop: 0,
          paddingBottom: insets.bottom + 20,
        }}
      >
        <View style={[styles.row, { marginBottom: 12 }]}>
          <Text style={[styles.title, { flex: 1 }]}>{formatMonth(month)}</Text>
          <Text style={styles.title}>{getSum(items).toFixed(2)}€</Text>
        </View>

        {!loading && items.length === 0 && (
          <Text style={styles.text}>No products</Text>
        )}

        {sorted.map(([subcategory, subcategoryItems]) => {
          const isOpen = openSubcategory === subcategory;

          return (
            <View key={subcategory} style={styles.group}>
              <Pressable
                style={[styles.row, { paddingVertical: 14 }]}
                onPress={() => {
                  setNewName(undefined);
                  setOpenSubcategory(isOpen ? undefined : subcategory);
                }}
              >
                <Text style={[styles.text, { flex: 1 }]}>{subcategory}</Text>
                <Text style={styles.text}>
                  {getSum(subcategoryItems).toFixed(2)}€
                </Text>
                <CaretIcon
                  size={IconSize.SM}
                  color="#666F76"
                  rotate={isOpen ? 90 : -90}
                />
              </Pressable>

              {isOpen && newName === undefined && (
                <View style={styles.row}>
                  <Text style={[styles.hint, { flex: 1 }]}>
                    Tap a product to change its name or category
                  </Text>

                  <Pressable
                    style={{ padding: 8 }}
                    onPress={() =>
                      setNewName(
                        subcategory === NO_SUBCATEGORY ? '' : subcategory,
                      )
                    }
                  >
                    <Text style={styles.link}>Rename</Text>
                  </Pressable>
                </View>
              )}

              {isOpen && newName !== undefined && (
                <View style={styles.row}>
                  <TextInput
                    value={newName}
                    onChangeText={setNewName}
                    onSubmitEditing={rename}
                    style={styles.input}
                    placeholder="Subcategory name"
                    placeholderTextColor="#666F76"
                    maxLength={20}
                    returnKeyType="done"
                    autoFocus
                  />

                  <Pressable style={{ padding: 8 }} onPress={rename}>
                    <Text style={styles.link}>Save</Text>
                  </Pressable>
                </View>
              )}

              {isOpen &&
                subcategoryItems.map((item, index) => (
                  <Pressable
                    key={index}
                    style={[styles.row, { paddingVertical: 10 }]}
                    onPress={() => setSelected(item)}
                  >
                    <Text style={[styles.hint, { flex: 1 }]}>
                      {capitalizeFirstLetter(item.title || '')}
                    </Text>
                    <Text style={styles.hint}>
                      {(item.total_price || 0).toFixed(2)}€
                    </Text>
                  </Pressable>
                ))}
            </View>
          );
        })}
      </ScrollView>

      {selected && (
        <SavedItemPicker
          item={selected}
          category={name}
          changeItems={changeItems}
          onClose={() => setSelected(undefined)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  group: {
    borderBottomWidth: 1,
    borderBottomColor: '#EAECF0',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  text: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  hint: {
    color: '#666F76',
  },
  link: {
    color: '#0D6EFD',
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#1B2128',
    borderBottomWidth: 1,
    borderBottomColor: '#666F76',
  },
});
