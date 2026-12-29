import moveItem from '@/helpers/moveItem';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/lib/types/supabase.database';
import { useAuth } from '@/providers/AuthProvider';
import type { CategoryGroup, Item } from '@/types/Invoice';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Toast } from 'toastify-react-native';

export type ChangeItems = (
  shouldChange: (item: Item, category: string) => boolean,
  to: string,
  getChanges: (item: Item) => Partial<Item>,
) => void;

// Loads the saved receipts of the user, last scanned first
export default function useInvoices() {
  const { profile } = useAuth();

  const [invoices, setInvoices] = useState<Tables<'invoices'>[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!profile) {
        return;
      }

      supabase
        .from('invoices')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          if (error) {
            console.error('Error fetching invoices', error);
          } else {
            setInvoices(data);
          }

          setLoading(false);
        });
    }, [profile]),
  );

  // Changes the name or category of the products in the saved receipts
  const changeItems: ChangeItems = (shouldChange, to, getChanges) => {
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
  };

  // Changes the shop name of a saved receipt
  const changeName = async (invoice: Tables<'invoices'>, name: string) => {
    const setName = (name: string | null) =>
      setInvoices((prev) =>
        prev.map((i) => (i.id === invoice.id ? { ...i, name } : i)),
      );

    setName(name);

    // Without the select a blocked change would not return an error
    const { error } = await supabase
      .from('invoices')
      .update({ name })
      .eq('id', invoice.id)
      .select('id')
      .single();

    if (error) {
      console.error('Error changing name', error);
      setName(invoice.name);

      Toast.show({
        type: 'error',
        text1: 'Name was not changed',
        text2: error.message,
      });
    }
  };

  return { invoices, loading, changeItems, changeName };
}
