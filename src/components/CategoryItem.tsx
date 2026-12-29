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
import groupBySubcategory, { getSum } from '@/helpers/groupBySubcategory';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';

type CategoryItemProps = CategoryGroup & {
  onSelectItem: (item: Item) => void;
};

export default function CategoryItem({
  name,
  items,
  onSelectItem,
}: CategoryItemProps) {
  const [isOpen, setIsOpen] = useState(true);

  const hasSubcategories = items.some((item) => item.subcategory);

  const color = CategoryColorMap[name] || CustomCategoryColor;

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
          {groupBySubcategory(items).map(([subcategory, subcategoryItems]) => (
            <View key={subcategory} style={{ gap: 8 }}>
              {hasSubcategories && (
                <View style={styles.subcategory}>
                  <BodyText style={[styles.subcategoryText, { flex: 1 }]}>
                    {subcategory}
                  </BodyText>
                  <BodyText style={styles.subcategoryText}>
                    {getSum(subcategoryItems).toFixed(2)}€
                  </BodyText>
                </View>
              )}

              {subcategoryItems.map((item, index) => (
                <Pressable
                  key={index}
                  style={styles.item}
                  onPress={() => onSelectItem(item)}
                >
                  <BodyText style={[styles.itemText, { flex: 1 }]}>
                    {capitalizeFirstLetter(item.title || '')}
                  </BodyText>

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
                      {(item.total_price || 0).toFixed(2)}€
                    </BodyText>
                  </View>
                </Pressable>
              ))}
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
  subcategory: {
    flexDirection: 'row',
    gap: 8,

    paddingTop: 8,
    paddingHorizontal: 16,
  },
  subcategoryText: {
    color: '#9BA2AA',
    fontFamily: Fonts.Inter700,
  },
  itemText: {
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
  },
});
