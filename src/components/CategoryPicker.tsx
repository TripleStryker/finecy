import AddField from '@/components/AddField';
import BodyText from '@/components/BodyText';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';
import CategoryIconMap from '@/constants/CategoryIconMap';
import Fonts from '@/constants/Fonts';
import Category from '@/enums/Category';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import { storage } from '@/lib/storage';
import IconSize from '@/svg/enums/IconSize';
import CloseIcon from '@/svg/icons/CloseIcon';
import type { Item } from '@/types/Invoice';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type CategoryPickerProps = {
  item: Item;
  current: string;
  onSelect: (category: string, subcategory?: string) => void;
  onDelete: (category: string, subcategory?: string) => void;
  onClose: () => void;
};

const findByName = (names: string[], title: string) =>
  names.find((name) => name.toLowerCase() === title.toLowerCase());

export default function CategoryPicker({
  item,
  current,
  onSelect,
  onDelete,
  onClose,
}: CategoryPickerProps) {
  const insets = useSafeAreaInsets();

  const [customCategories, setCustomCategories] = useState(
    storage.getObject<string[]>('customCategories') || [],
  );
  const [subcategories, setSubcategories] = useState(
    storage.getObject<Record<string, string[]>>('subcategories') || {},
  );

  // Category that is getting a new subcategory
  const [addingTo, setAddingTo] = useState<string>();

  const categories = [...Object.keys(CategoryIconMap), ...customCategories];

  const saveCategories = (names: string[]) => {
    storage.set('customCategories', JSON.stringify(names));
    setCustomCategories(names);
  };

  const saveSubcategories = (category: string, names: string[]) => {
    const updated = { ...subcategories, [category]: names };

    storage.set('subcategories', updated);
    setSubcategories(updated);
  };

  const addCategory = (title: string) => {
    const existing = findByName(categories, title);

    if (!existing) {
      saveCategories([...customCategories, title]);
    }

    onSelect(existing || title);
  };

  const addSubcategory = (category: string, title: string) => {
    const names = subcategories[category] || [];
    const existing = findByName(names, title);

    if (!existing) {
      saveSubcategories(category, [...names, title]);
    }

    onSelect(category, existing || title);
  };

  const confirmDelete = (category: string, subcategory?: string) => {
    Alert.alert(
      `Delete "${subcategory || category}"?`,
      'Saved receipts will not change.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (subcategory) {
              saveSubcategories(
                category,
                subcategories[category].filter((name) => name !== subcategory),
              );
            } else {
              saveCategories(
                customCategories.filter((name) => name !== category),
              );
              saveSubcategories(category, []);
            }

            onDelete(category, subcategory);
          },
        },
      ],
    );
  };

  return (
    <Modal
      animationType="slide"
      visible
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <BodyText style={styles.hint}>Choose a category for</BodyText>
            <BodyText style={styles.title}>
              {capitalizeFirstLetter(item.title || '')}
            </BodyText>
          </View>

          <Pressable style={{ padding: 4 }} onPress={onClose}>
            <CloseIcon size={IconSize.MD} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 16,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <AddField placeholder="New category" onAdd={addCategory} />

          {categories.map((category) => (
            <View key={category} style={styles.group}>
              <View style={styles.row}>
                <Pressable
                  style={styles.option}
                  onPress={() => onSelect(category)}
                >
                  <View
                    style={[
                      styles.icon,
                      {
                        backgroundColor:
                          CategoryColorMap[category] || CustomCategoryColor,
                      },
                    ]}
                  >
                    {CategoryIconMap[category] ||
                      CategoryIconMap[Category.Other]}
                  </View>

                  <BodyText style={styles.title}>
                    {capitalizeFirstLetter(category)}
                    {category === current && !item.subcategory && '  ✓'}
                  </BodyText>
                </Pressable>

                <Pressable
                  style={styles.action}
                  onPress={() =>
                    setAddingTo(addingTo === category ? undefined : category)
                  }
                >
                  <BodyText style={styles.link}>+ Subcategory</BodyText>
                </Pressable>

                {customCategories.includes(category) && (
                  <Pressable
                    style={styles.action}
                    onPress={() => confirmDelete(category)}
                  >
                    <BodyText style={styles.delete}>Delete</BodyText>
                  </Pressable>
                )}
              </View>

              {subcategories[category]?.map((subcategory) => (
                <View
                  key={subcategory}
                  style={[styles.row, styles.subcategory]}
                >
                  <Pressable
                    style={styles.option}
                    onPress={() => onSelect(category, subcategory)}
                  >
                    <BodyText style={styles.text}>
                      {subcategory}
                      {category === current &&
                        subcategory === item.subcategory &&
                        '  ✓'}
                    </BodyText>
                  </Pressable>

                  <Pressable
                    style={styles.action}
                    onPress={() => confirmDelete(category, subcategory)}
                  >
                    <BodyText style={styles.delete}>Delete</BodyText>
                  </Pressable>
                </View>
              ))}

              {addingTo === category && (
                <View style={styles.subcategory}>
                  <AddField
                    placeholder="New subcategory"
                    onAdd={(title) => addSubcategory(category, title)}
                    autoFocus
                  />
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1B2128',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
  group: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 48,
  },
  subcategory: {
    marginLeft: 56,
  },
  icon: {
    padding: 8,
    borderRadius: '50%',
  },
  action: {
    paddingVertical: 12,
    paddingLeft: 16,
  },
  hint: {
    color: '#9BA2AA',
    fontSize: 12,
  },
  title: {
    flexShrink: 1,
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
    fontSize: 16,
  },
  text: {
    color: '#D0D5DD',
  },
  link: {
    color: '#5AA4FE',
    fontSize: 12,
  },
  delete: {
    color: '#F97066',
    fontSize: 12,
  },
});
