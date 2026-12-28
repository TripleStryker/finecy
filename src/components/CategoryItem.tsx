import Category from '@/enums/Category';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import AddField from '@/components/AddField';
import BodyText from '@/components/BodyText';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
  onChangeSubcategory: (item: Item, subcategory?: string) => void;
};

const findByName = (names: string[], title: string) =>
  names.find((name) => name.toLowerCase() === title.toLowerCase());

export default function CategoryItem({
  name,
  items,
  onChangeCategory,
  onChangeSubcategory,
}: CategoryItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const color = CategoryColorMap[name] || CustomCategoryColor;

  const customCategories =
    storage.getObject<string[]>('customCategories') || [];

  const allCategories = [...Object.keys(CategoryIconMap), ...customCategories];

  const selectCategory = (item: Item, category: string) => {
    setSelectedItem(null);
    onChangeCategory(item, category);
  };

  const addCategory = (item: Item, title: string) => {
    const existing = findByName(allCategories, title);

    if (!existing) {
      storage.set(
        'customCategories',
        JSON.stringify([...customCategories, title]),
      );
    }

    selectCategory(item, existing || title);
  };

  const subcategoriesByCategory =
    storage.getObject<Record<string, string[]>>('subcategories') || {};

  const subcategories = subcategoriesByCategory[name] || [];

  const selectSubcategory = (item: Item, subcategory: string) => {
    setSelectedItem(null);
    onChangeSubcategory(
      item,
      item.subcategory === subcategory ? undefined : subcategory,
    );
  };

  const addSubcategory = (item: Item, title: string) => {
    const existing = findByName(subcategories, title);

    if (!existing) {
      storage.set('subcategories', {
        ...subcategoriesByCategory,
        [name]: [...subcategories, title],
      });
    }

    setSelectedItem(null);
    onChangeSubcategory(item, existing || title);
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
            Tap a product to change its category or subcategory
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

                  {item.subcategory && (
                    <BodyText style={styles.hint}>{item.subcategory}</BodyText>
                  )}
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

                  <AddField
                    placeholder="New category"
                    onAdd={(title) => addCategory(item, title)}
                  />

                  <BodyText style={styles.hint}>
                    Subcategory of {capitalizeFirstLetter(name)}
                  </BodyText>

                  <View style={styles.subcategories}>
                    {subcategories.map((subcategory) => (
                      <Pressable
                        key={subcategory}
                        style={[
                          styles.subcategory,
                          item.subcategory === subcategory && {
                            backgroundColor: color,
                          },
                        ]}
                        onPress={() => selectSubcategory(item, subcategory)}
                      >
                        <BodyText style={styles.itemText}>
                          {subcategory}
                        </BodyText>
                      </Pressable>
                    ))}
                  </View>

                  <AddField
                    placeholder="New subcategory"
                    onAdd={(title) => addSubcategory(item, title)}
                  />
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
  subcategories: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subcategory: {
    backgroundColor: '#343B42',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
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
