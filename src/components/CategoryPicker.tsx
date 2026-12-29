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
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type CategoryPickerProps = {
  item: Item;
  current: string;
  isQuestion?: boolean;
  onSelect: (category: string, changes: Partial<Item>) => void;
  onDelete: (category: string, subcategory?: string) => void;
  onMove: (to: string, category: string, subcategory?: string) => void;
  onClose: () => void;
};

const findByName = (names: string[], title: string) =>
  names.find((name) => name.toLowerCase() === title.toLowerCase());

export default function CategoryPicker({
  item,
  current,
  isQuestion,
  onSelect,
  onDelete,
  onMove,
  onClose,
}: CategoryPickerProps) {
  const insets = useSafeAreaInsets();

  const oldTitle = capitalizeFirstLetter(item.title || '');

  const [title, setTitle] = useState(oldTitle);

  const newTitle = title.trim();
  const titleChanged = newTitle !== '' && newTitle !== oldTitle;

  // The corrected name is saved when a category is chosen or the list is closed
  const titleChange = titleChanged ? { title: newTitle } : {};

  const select = (category: string, subcategory?: string) =>
    onSelect(category, { subcategory, ...titleChange });

  const [customCategories, setCustomCategories] = useState(
    storage.getObject<string[]>('customCategories') || [],
  );
  const [subcategories, setSubcategories] = useState(
    storage.getObject<Record<string, string[]>>('subcategories') || {},
  );

  // Category that is getting a new subcategory
  const [addingTo, setAddingTo] = useState<string>();

  // Own category or subcategory that is being moved
  const [moving, setMoving] = useState<{
    category: string;
    subcategory?: string;
  }>();

  const categories = [...Object.keys(CategoryIconMap), ...customCategories];

  const saveCategories = (names: string[]) => {
    storage.set('customCategories', JSON.stringify(names));
    setCustomCategories(names);
  };

  const saveSubcategories = (changes: Record<string, string[]>) => {
    const updated = { ...subcategories, ...changes };

    storage.set('subcategories', updated);
    setSubcategories(updated);
  };

  const addCategory = (title: string) => {
    const existing = findByName(categories, title);

    if (!existing) {
      saveCategories([...customCategories, title]);
    }

    select(existing || title);
  };

  const addSubcategory = (category: string, title: string) => {
    const names = subcategories[category] || [];
    const existing = findByName(names, title);

    if (!existing) {
      saveSubcategories({ [category]: [...names, title] });
    }

    select(category, existing || title);
  };

  const moveTo = (target: string) => {
    if (!moving) {
      return;
    }

    const { category, subcategory } = moving;

    const own = subcategories[category] || [];
    const names = subcategories[target] || [];

    // There are only two levels, so the subcategories move along
    const moved = subcategory ? [subcategory] : [category, ...own];

    saveSubcategories({
      [category]: subcategory ? own.filter((name) => name !== subcategory) : [],
      [target]: [...names, ...moved.filter((name) => !findByName(names, name))],
    });

    if (!subcategory) {
      saveCategories(customCategories.filter((name) => name !== category));
    }

    setMoving(undefined);
    onMove(target, category, subcategory);
  };

  const startMoving = (category: string, subcategory?: string) => {
    setAddingTo(undefined);
    setMoving({ category, subcategory });
  };

  const close = () => {
    if (moving) {
      setMoving(undefined);
    } else if (titleChanged) {
      onSelect(current, titleChange);
    } else {
      onClose();
    }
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
              saveSubcategories({
                [category]: subcategories[category].filter(
                  (name) => name !== subcategory,
                ),
              });
            } else {
              saveCategories(
                customCategories.filter((name) => name !== category),
              );
              saveSubcategories({ [category]: [] });
            }

            onDelete(category, subcategory);
          },
        },
      ],
    );
  };

  const subcategoriesOf = (category: string) =>
    (!moving && subcategories[category]) || [];

  const visibleCategories = categories.filter(
    (category) => category !== moving?.category,
  );

  return (
    <Modal
      animationType="slide"
      visible
      statusBarTranslucent
      onRequestClose={close}
    >
      <StatusBar style="light" />

      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <BodyText style={styles.hint}>
              {moving ? 'Choose where to move' : 'Product name (tap to edit)'}
            </BodyText>
            {moving ? (
              <BodyText style={styles.title}>
                {moving.subcategory || moving.category}
              </BodyText>
            ) : (
              <TextInput
                value={title}
                onChangeText={setTitle}
                onSubmitEditing={close}
                multiline
                submitBehavior="blurAndSubmit"
                style={[styles.title, { paddingVertical: 4 }]}
                placeholder="Product name"
                placeholderTextColor="#666F76"
              />
            )}
          </View>

          <Pressable style={{ padding: 4 }} onPress={close}>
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
          {!moving && (
            <>
              <BodyText style={[styles.hint, { marginBottom: 8 }]}>
                {isQuestion
                  ? 'The app was not sure where this product goes. Choose a category or close the list to skip.'
                  : 'Choose a category'}
              </BodyText>
              <AddField placeholder="New category" onAdd={addCategory} />
            </>
          )}

          {visibleCategories.map((category) => (
            <View key={category} style={styles.group}>
              <View style={styles.row}>
                <Pressable
                  style={styles.option}
                  onPress={() => (moving ? moveTo(category) : select(category))}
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
                    {!moving &&
                      category === current &&
                      !item.subcategory &&
                      '  ✓'}
                  </BodyText>
                </Pressable>

                {!moving && (
                  <Pressable
                    style={styles.action}
                    onPress={() =>
                      setAddingTo(addingTo === category ? undefined : category)
                    }
                  >
                    <BodyText style={styles.link}>+ Subcategory</BodyText>
                  </Pressable>
                )}

                {!moving && customCategories.includes(category) && (
                  <>
                    <Pressable
                      style={styles.action}
                      onPress={() => startMoving(category)}
                    >
                      <BodyText style={styles.link}>Move</BodyText>
                    </Pressable>

                    <Pressable
                      style={styles.action}
                      onPress={() => confirmDelete(category)}
                    >
                      <BodyText style={styles.delete}>Delete</BodyText>
                    </Pressable>
                  </>
                )}
              </View>

              {subcategoriesOf(category).map((subcategory) => (
                <View
                  key={subcategory}
                  style={[styles.row, styles.subcategory]}
                >
                  <Pressable
                    style={styles.option}
                    onPress={() => select(category, subcategory)}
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
                    onPress={() => startMoving(category, subcategory)}
                  >
                    <BodyText style={styles.link}>Move</BodyText>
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
