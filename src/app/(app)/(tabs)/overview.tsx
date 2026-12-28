import HeadlineText from '@/components/HeadlineText';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/lib/types/supabase.database';
import { useAuth } from '@/providers/AuthProvider';
import CaretIcon from '@/svg/icons/CaretIcon';
import type { CategoryGroup } from '@/types/Invoice';
import type Invoice from '@/types/Invoice';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Toast } from 'toastify-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const getMonth = (invoice: Tables<'invoices'>) => {
  const date = new Date(invoice.date_time || invoice.created_at);

  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${year}-${month}`;
};

export default function OverviewPage() {
  const insets = useSafeAreaInsets();

  const { profile } = useAuth();

  const [invoices, setInvoices] = useState<Tables<'invoices'>[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      if (!profile) {
        return;
      }

      supabase
        .from('invoices')
        .select('*')
        .eq('user_id', profile.id)
        .then(({ data, error }) => {
          if (error) {
            console.error('Error fetching invoices', error);
          } else {
            setInvoices(data);
          }
        });
    }, [profile]),
  );

  // Only months that have receipts, oldest first
  const months = [...new Set(invoices.map(getMonth))].sort();
  const month =
    months.find((name) => name === selectedMonth) || months[months.length - 1];
  const previousMonth = months[months.indexOf(month) - 1];
  const nextMonth = months[months.indexOf(month) + 1];

  const monthInvoices = invoices.filter((i) => getMonth(i) === month);

  const total = monthInvoices.reduce(
    (acc, i) => acc + ((i.original_data as Invoice | null)?.total || 0),
    0,
  );

  const totals: Record<string, number> = {};

  monthInvoices.forEach((invoice) => {
    (invoice.categories as CategoryGroup[]).forEach(({ name, items }) => {
      items.forEach((item) => {
        totals[name] = (totals[name] || 0) + (item.total_price || 0);
      });
    });
  });

  const categories = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const highest = categories[0]?.[1] || 1;

  const deleteInvoice = (id: number) => {
    // Without the select a blocked delete would not return an error
    supabase
      .from('invoices')
      .delete()
      .eq('id', id)
      .select('id')
      .single()
      .then(({ error }) => {
        if (error) {
          console.error('Error deleting invoice', error);

          Toast.show({
            type: 'error',
            text1: 'Receipt was not deleted',
            text2: error.message,
          });
        } else {
          setInvoices((prev) => prev.filter((i) => i.id !== id));
        }
      });
  };

  const confirmDelete = (invoice: Tables<'invoices'>) =>
    Alert.alert(
      `Delete "${invoice.name}"?`,
      'The receipt and its products will be deleted. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteInvoice(invoice.id),
        },
      ],
    );

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={{ padding: 20 }}>
        <HeadlineText>Overview</HeadlineText>
      </View>

      {!month ? (
        <Text style={[styles.text, { padding: 20 }]}>No receipts yet</Text>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
          <View style={styles.row}>
            <Pressable
              style={{ padding: 8, opacity: previousMonth ? 1 : 0.2 }}
              disabled={!previousMonth}
              onPress={() => setSelectedMonth(previousMonth)}
            >
              <CaretIcon color="#1B2128" />
            </Pressable>

            <Text style={styles.title}>
              {new Date(`${month}-01T12:00`).toLocaleDateString('en-GB', {
                month: 'long',
                year: 'numeric',
              })}
            </Text>

            <Pressable
              style={{ padding: 8, opacity: nextMonth ? 1 : 0.2 }}
              disabled={!nextMonth}
              onPress={() => setSelectedMonth(nextMonth)}
            >
              <CaretIcon color="#1B2128" rotate={180} />
            </Pressable>
          </View>

          <View style={styles.row}>
            <Text style={styles.title}>Total spent</Text>
            <Text style={styles.title}>{total.toFixed(2)}€</Text>
          </View>

          {categories.map(([name, amount]) => (
            <View key={name} style={{ gap: 6 }}>
              <View style={styles.row}>
                <Text style={styles.text}>{capitalizeFirstLetter(name)}</Text>
                <Text style={styles.text}>{amount.toFixed(2)}€</Text>
              </View>

              <View
                style={{
                  height: 12,
                  borderRadius: 6,
                  width: `${Math.max((amount / highest) * 100, 2)}%`,
                  backgroundColor:
                    CategoryColorMap[name] || CustomCategoryColor,
                }}
              />
            </View>
          ))}

          <Text style={[styles.title, { marginTop: 12 }]}>Receipts</Text>

          {monthInvoices
            .sort((a, b) =>
              (b.date_time || '').localeCompare(a.date_time || ''),
            )
            .map((invoice) => (
              <View key={invoice.id} style={[styles.row, { gap: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.text}>{invoice.name}</Text>
                  <Text style={{ color: '#666F76' }}>
                    {new Date(
                      invoice.date_time || invoice.created_at,
                    ).toLocaleDateString('en-GB')}
                  </Text>
                </View>

                <Text style={styles.text}>
                  {(
                    (invoice.original_data as Invoice | null)?.total || 0
                  ).toFixed(2)}
                  €
                </Text>

                <Pressable
                  style={{ paddingVertical: 12 }}
                  onPress={() => confirmDelete(invoice)}
                >
                  <Text style={{ color: '#D92D20' }}>Delete</Text>
                </Pressable>
              </View>
            ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  text: {
    fontSize: 16,
  },
});
