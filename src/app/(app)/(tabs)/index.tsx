import type { CategoryGroup, Item } from '@/types/Invoice';
import type Invoice from '@/types/Invoice';
import Category from '@/enums/Category';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/lib/types/supabase.database';
import { useAuth } from '@/providers/AuthProvider';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HeadlineText from '@/components/HeadlineText';
import { router, useFocusEffect } from 'expo-router';
import CaretIcon from '@/svg/icons/CaretIcon';
import IconSize from '@/svg/enums/IconSize';
import CategoryIconMap from '@/constants/CategoryIconMap';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import moveItem from '@/helpers/moveItem';
import CategoryPicker from '@/components/CategoryPicker';
import { Toast } from 'toastify-react-native';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';

export default function DashboardPage() {
  const insets = useSafeAreaInsets();

  const { profile } = useAuth();

  const [openCategory, setOpenCategory] = useState<string>();
  const [invoices, setInvoices] = useState<Tables<'invoices'>[]>([]);
  const [selected, setSelected] = useState<{ item: Item; category: string }>();

  useFocusEffect(
    useCallback(() => {
      if (!profile) {
        console.error(`[DashboardPage] No profile found`);

        supabase.auth.signOut().then(() => {
          router.replace('/auth/sign-in');
        });

        return;
      }

      supabase
        .from('invoices')
        .select('*')
        .eq('user_id', profile.id)
        .then((response) => {
          if (response.error) {
            console.error(`Error fetching invoices: ${response.error}`);
          } else {
            setInvoices(response.data);
          }
        });
    }, [profile]),
  );

  // Changes the name or category of the products in the saved receipts
  const changeCategory = (
    shouldChange: (item: Item, category: string) => boolean,
    to: string,
    getChanges: (item: Item) => Partial<Item>,
  ) => {
    invoices.forEach((invoice) => {
      const before = invoice.categories as CategoryGroup[];

      const items = before.flatMap(({ name, items }) =>
        items.filter((item) => shouldChange(item, name)),
      );

      if (items.length === 0) {
        return;
      }

      const setCategories = (categories: CategoryGroup[]) =>
        setInvoices((prev) =>
          prev.map((i) => (i.id === invoice.id ? { ...i, categories } : i)),
        );

      const categories = items.reduce(
        (acc, item) => moveItem(acc, item, to, getChanges(item)),
        before,
      );

      setCategories(categories);

      // Without the select a blocked change would not return an error
      supabase
        .from('invoices')
        .update({ categories })
        .eq('id', invoice.id)
        .select('id')
        .single()
        .then(({ error }) => {
          if (error) {
            console.error('Error changing product', error);
            setCategories(before);

            Toast.show({
              type: 'error',
              text1: 'Product was not changed',
              text2: error.message,
            });
          }
        });
    });

    setSelected(undefined);
  };

  const formattedCategories = useMemo(() => {
    const merged = invoices.reduce((acc, invoice) => {
      (invoice.categories as CategoryGroup[]).forEach((category) => {
        const existingCategory = acc.find((cat) => cat.name === category.name);

        if (existingCategory) {
          existingCategory.items.push(...category.items);
        } else {
          acc.push({ ...category, items: [...category.items] });
        }
      });

      return acc;
    }, [] as CategoryGroup[]);

    const formatted = merged.map((category) => {
      const total = category.items.reduce((acc, item) => {
        return acc + (item.total_price || 0);
      }, 0);

      const subcategories = category.items.reduce(
        (acc, { subcategory, total_price }) => {
          if (subcategory) {
            acc[subcategory] = (acc[subcategory] || 0) + (total_price || 0);
          }

          return acc;
        },
        {} as Record<string, number>,
      );

      return {
        ...category,
        total,
        subcategories,
        color: CategoryColorMap[category.name] || CustomCategoryColor,
        name: capitalizeFirstLetter(category.name),
        type: category.name,
      };
    });

    return formatted;
  }, [invoices]);

  const totalSpent = invoices.reduce((acc, invoice) => {
    return acc + ((invoice.original_data as Invoice | null)?.total || 0);
  }, 0);

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={{ padding: 20 }}>
        <HeadlineText>Dashboard</HeadlineText>
        <Text style={{ fontSize: 20, fontWeight: 'bold', marginTop: 12 }}>
          Total spent: {totalSpent.toFixed(2)}€
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1, marginVertical: 20 }}
        contentContainerStyle={{ padding: 25 }}
      >
        {formattedCategories.map((category) => (
          <Fragment key={category.name}>
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 10,
              }}
              onPress={() =>
                setOpenCategory(
                  openCategory === category.type ? undefined : category.type,
                )
              }
            >
              <View
                style={{
                  backgroundColor: category.color,
                  padding: 12,
                  borderRadius: '50%',
                }}
              >
                {CategoryIconMap[category.type] ||
                  CategoryIconMap[Category.Other]}
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 20, fontWeight: 'bold' }}>
                  {category.name}
                </Text>
                <Text style={{ color: '#666F76' }}>
                  Products: {category.items.length}
                </Text>
              </View>

              <Text
                style={{
                  fontSize: 20,
                  fontWeight: 'bold',
                  marginRight: 8,
                }}
              >
                {formattedCategories
                  .find((cat) => cat.name === category.name)
                  ?.total.toFixed(2)}
                €
              </Text>

              <CaretIcon
                size={IconSize.SM}
                color="#666F76"
                rotate={openCategory === category.type ? 90 : -90}
              />
            </Pressable>

            {Object.entries(category.subcategories).map(([name, total]) => (
              <View
                key={name}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginLeft: 60,
                  marginBottom: 10,
                }}
              >
                <Text style={{ fontSize: 16 }}>{name}</Text>
                <Text style={{ fontSize: 16 }}>{total.toFixed(2)}€</Text>
              </View>
            ))}

            {openCategory === category.type && (
              <Text
                style={{ color: '#666F76', marginLeft: 60, marginBottom: 10 }}
              >
                Tap a product to change its name or category
              </Text>
            )}

            {openCategory === category.type &&
              category.items.map((item, index) => (
                <Pressable
                  key={index}
                  onPress={() => setSelected({ item, category: category.type })}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginLeft: 60,
                    paddingVertical: 10,
                  }}
                >
                  <Text style={{ flex: 1, color: '#666F76' }}>
                    {capitalizeFirstLetter(item.title || '')}
                    {item.subcategory && ` (${item.subcategory})`}
                  </Text>
                  <Text style={{ color: '#666F76' }}>
                    {(item.total_price || 0).toFixed(2)}€
                  </Text>
                </Pressable>
              ))}
          </Fragment>
        ))}
      </ScrollView>

      {selected && (
        <CategoryPicker
          item={selected.item}
          current={selected.category}
          onSelect={(to, changes) =>
            changeCategory(
              (item) => item === selected.item,
              to,
              () => changes,
            )
          }
          // Deleting a name does not change saved receipts
          onDelete={() => {}}
          onMove={(to, name, subcategory) =>
            changeCategory(
              (item, category) =>
                category === name &&
                (!subcategory || item.subcategory === subcategory),
              to,
              (item) => ({ subcategory: item.subcategory || name }),
            )
          }
          onClose={() => setSelected(undefined)}
        />
      )}
    </View>
  );
}
