import Category from '@/enums/Category';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import BodyText from '@/components/BodyText';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { CategoryGroup, Item } from '@/types/Invoice';
import CategoryIconMap from '@/constants/CategoryIconMap';
import Fonts from '@/constants/Fonts';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';
import { storage } from '@/lib/storage';

type CategoryItemProps = CategoryGroup & {
  onChangeCategory: (item: Item, category: string) => void;
};

export default function CategoryItem({
  name,
  items,
  onChangeCategory,
}: CategoryItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const [newCategory, setNewCategory] = useState('');

  const color = CategoryColorMap[name] || CustomCategoryColor;

  const customCategories =
    storage.getObject<string[]>('customCategories') || [];

  const allCategories = [...Object.keys(CategoryIconMap), ...customCategories];

  const selectCategory = (item: Item, category: string) => {
    setSelectedItem(null);
    onChangeCategory(item, category);
  };

  const addCategory = (item: Item) => {
    const title = newCategory.trim();

    if (!title) {
      return;
    }

    const existing = allCategories.find(
      (category) => category.toLowerCase() === title.toLowerCase(),
    );

    if (!existing) {
      storage.set(
        'customCategories',
        JSON.stringify([...customCategories, title]),
      );
    }

    setNewCategory('');
    selectCategory(item, existing || title);
  };

  return (
    <View>
      <Pressable
        style={styles.container}
        onPress={() => setIsOpen((current) => !current)}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 16,
            flex: 1,
          }}
        >
          <View style={[styles.icon, { backgroundColor: color }]}>
            {CategoryIconMap[name] || CategoryIconMap[Category.Other]}
          </View>

          <BodyText
            style={{
              color: '#D0D5DD',
              fontFamily: Fonts.Inter700,
              fontSize: 16,
              flex: 1,
            }}
          >
            {capitalizeFirstLetter(name)}
          </BodyText>
        </View>

        <View
          style={{
            padding: 6,
            borderRadius: '50%',
            backgroundColor: '#343B42',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <CaretIcon
            size={IconSize.MD}
            color="#D0D5DD"
            rotate={isOpen ? 90 : 0}
          />
        </View>
      </Pressable>

      {isOpen && (
        <View
          style={{
            paddingHorizontal: 36,
            gap: 8,
            paddingTop: 8,
            paddingBottom: 16,
          }}
        >
          <BodyText style={styles.hint}>
            Tap a product to change its category
          </BodyText>

          {items.map((item, index) => (
            <View key={index}>
              <Pressable
                style={styles.item}
                onPress={() =>
                  setSelectedItem(selectedItem === item ? null : item)
                }
              >
                <View style={{ flex: 1 }}>
                  <BodyText style={styles.itemText}>
                    {capitalizeFirstLetter(item.title || '')}
                  </BodyText>
                </View>

                <View
                  style={{
                    minWidth: 30,
                    alignItems: 'flex-end',
                  }}
                >
                  <BodyText style={styles.itemText}>
                    {item.quantity}
                    {item.unit_type}
                  </BodyText>
                </View>

                <View
                  style={{
                    width: 60,
                    alignItems: 'flex-end',
                  }}
                >
                  <BodyText style={styles.itemText}>
                    {item.total_price}€
                  </BodyText>
                </View>
              </Pressable>

              {selectedItem === item && (
                <View style={styles.categories}>
                  {allCategories.map((category) => (
                    <Pressable
                      key={category}
                      style={styles.category}
                      onPress={() => selectCategory(item, category)}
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

                      <BodyText style={styles.hint}>
                        {capitalizeFirstLetter(category)}
                      </BodyText>
                    </Pressable>
                  ))}

                  <TextInput
                    value={newCategory}
                    onChangeText={setNewCategory}
                    onSubmitEditing={() => addCategory(item)}
                    style={styles.newCategory}
                    placeholder="New category"
                    placeholderTextColor="#666F76"
                    maxLength={20}
                    returnKeyType="done"
                  />

                  <Pressable
                    style={styles.addBtn}
                    onPress={() => addCategory(item)}
                  >
                    <BodyText>Add</BodyText>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    paddingVertical: 8,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  icon: {
    padding: 12,
    borderRadius: '50%',
  },

  item: {
    backgroundColor: '#343B42',

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,

    borderRadius: 8,

    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 12,
    paddingVertical: 12,
  },
  category: {
    width: '33.33%',
    alignItems: 'center',
    gap: 4,
  },
  newCategory: {
    flex: 1,
    minWidth: '70%',
    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
  },
  addBtn: {
    backgroundColor: '#5AA4FE',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  hint: {
    color: '#9BA2AA',
    fontSize: 12,
  },
  itemText: {
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
  },
});
