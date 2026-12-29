import HeadlineText from '@/components/HeadlineText';
import CategoryColorMap, {
  CustomCategoryColor,
} from '@/constants/CategoryColorMap';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import formatMonth from '@/helpers/formatMonth';
import getInvoiceMonth from '@/helpers/getInvoiceMonth';
import getInvoiceTotal from '@/helpers/getInvoiceTotal';
import useInvoices from '@/hooks/useInvoices';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import type { CategoryGroup } from '@/types/Invoice';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function OverviewPage() {
  const insets = useSafeAreaInsets();

  const { invoices, loading } = useInvoices();

  const [selectedMonth, setSelectedMonth] = useState<string>();

  // Only months that have receipts, oldest first
  const months = [...new Set(invoices.map(getInvoiceMonth))].sort();
  const month =
    months.find((name) => name === selectedMonth) || months[months.length - 1];
  const previousMonth = months[months.indexOf(month) - 1];
  const nextMonth = months[months.indexOf(month) + 1];

  const monthInvoices = invoices.filter((i) => getInvoiceMonth(i) === month);

  const total = monthInvoices.reduce((acc, i) => acc + getInvoiceTotal(i), 0);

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
        <Text style={[styles.text, { padding: 20 }]}>
          {!loading && 'No receipts yet'}
        </Text>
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

            <Text style={styles.title}>{formatMonth(month)}</Text>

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
            <Pressable
              key={name}
              style={{ gap: 6 }}
              onPress={() =>
                router.push({
                  pathname: '/categories/[name]',
                  params: { name, month },
                })
              }
            >
              <View style={styles.row}>
                <Text style={[styles.text, { flex: 1 }]}>
                  {capitalizeFirstLetter(name)}
                </Text>
                <Text style={[styles.text, { marginRight: 8 }]}>
                  {amount.toFixed(2)}€
                </Text>
                <CaretIcon size={IconSize.SM} color="#666F76" rotate={180} />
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
            </Pressable>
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
