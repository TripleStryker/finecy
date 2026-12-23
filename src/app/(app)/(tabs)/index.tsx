import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import SpendingLine from '@/components/SpendingLine';
import Fonts from '@/constants/Fonts';
import { formatMonth, toCalendarDate } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import {
  monthOf,
  shiftMonth,
  summarizeMonth,
  type LedgerEntry,
} from '@/lib/monthSummary';
import { supabase } from '@/lib/supabase';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function DashboardPage() {
  const insets = useSafeAreaInsets();
  const { categories } = useCategories();

  const [month, setMonth] = useState(() => monthOf(toCalendarDate(new Date())));
  const [entries, setEntries] = useState<LedgerEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      supabase
        .from('transactions')
        .select(
          'kind, currency, purchase_date, transaction_allocations(category_id, amount_minor)',
        )
        .gte('purchase_date', `${month}-01`)
        .lt('purchase_date', `${shiftMonth(month, 1)}-01`)
        .then(({ data, error }) => {
          if (!current) return;

          setFailed(!!error);
          setEntries(data);
        });

      return () => {
        current = false;
      };
    }, [month]),
  );

  const changeMonth = (by: number) => {
    setEntries(null);
    setMonth(shiftMonth(month, by));
  };

  const summary = entries && summarizeMonth(entries, month, categories);

  return (
    <ScrollView
      style={{ backgroundColor: 'white' }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20 }}
    >
      <HeadlineText>Dashboard</HeadlineText>

      <View style={styles.months}>
        <Pressable
          style={styles.arrow}
          accessibilityLabel="Previous month"
          onPress={() => changeMonth(-1)}
        >
          <Ionicons name="chevron-back" size={24} color="#1B2128" />
        </Pressable>

        <BodyText style={styles.month}>{formatMonth(month)}</BodyText>

        <Pressable
          style={styles.arrow}
          accessibilityLabel="Next month"
          onPress={() => changeMonth(1)}
        >
          <Ionicons name="chevron-forward" size={24} color="#1B2128" />
        </Pressable>
      </View>

      <BodyText style={styles.label}>Spent</BodyText>
      <BodyText style={styles.total}>
        {summary ? formatMoney(summary.spent, 'EUR') : ' '}
      </BodyText>

      {failed && (
        <BodyText style={styles.hint}>
          Your spending could not be loaded. Check your connection and open this
          page again.
        </BodyText>
      )}

      {summary?.categories.length === 0 && (
        <BodyText style={styles.hint}>
          No spending in euros this month. Scan a receipt to get started.
        </BodyText>
      )}

      {summary?.categories.map((category) => (
        <SpendingLine
          key={category.categoryId}
          icon={<CategoryBadge id={category.categoryId} />}
          label={categories.name(category.categoryId)}
          spent={category.spent}
          refunds={category.refunds}
          onPress={() =>
            router.push({
              pathname: '/spending',
              params: { month, category: category.categoryId },
            })
          }
        />
      ))}

      {!!summary?.otherCurrencies && (
        <BodyText style={styles.hint}>
          Not included: {summary.otherCurrencies}{' '}
          {summary.otherCurrencies === 1 ? 'receipt' : 'receipts'} in another
          currency.
        </BodyText>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  months: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 16,
  },
  arrow: { padding: 10 },
  month: { fontSize: 18, fontFamily: Fonts.Inter700 },
  label: { color: '#666F76', fontSize: 16 },
  total: { fontSize: 36, fontFamily: Fonts.Inter700, marginBottom: 24 },
  hint: { color: '#666F76', fontSize: 15, marginTop: 8 },
});
