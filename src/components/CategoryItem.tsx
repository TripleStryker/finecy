import Category from '@/enums/Category';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import BodyText from '@/components/BodyText';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { CategoryGroup, Item } from '@/types/Invoice';
import CategoryIconMap from '@/constants/CategoryIconMap';
import Fonts from '@/constants/Fonts';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import CategoryColorMap from '@/constants/CategoryColorMap';

type CategoryItemProps = CategoryGroup & {
  onChangeCategory: (item: Item, category: Category) => void;
};

export default function CategoryItem({
  name,
  items,
  onChangeCategory,
}: CategoryItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const color = CategoryColorMap[name] || CategoryColorMap[Category.Other];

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
            {CategoryIconMap[name as Category]}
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
                  {(Object.keys(CategoryIconMap) as Category[]).map(
                    (category) => (
                      <Pressable
                        key={category}
                        style={[
                          styles.icon,
                          { backgroundColor: CategoryColorMap[category] },
                        ]}
                        onPress={() => {
                          setSelectedItem(null);
                          onChangeCategory(item, category);
                        }}
                      >
                        {CategoryIconMap[category]}
                      </Pressable>
                    ),
                  )}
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
    justifyContent: 'space-between',
    paddingTop: 8,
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
