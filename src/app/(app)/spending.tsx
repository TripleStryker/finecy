import BodyText from '@/components/BodyText';
import HeadlineText from '@/components/HeadlineText';
import SpendingLine from '@/components/SpendingLine';
import Fonts from '@/constants/Fonts';
import { formatDate, formatMonth } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import { shiftMonth } from '@/lib/monthSummary';
import { loadPurchases } from '@/lib/receipts';
import {
  selectionName,
  spendingDetail,
  type Purchase,
  type SpendingRow,
} from '@/lib/spending';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Section = ({ title, children }: PropsWithChildren<{ title: string }>) => (
  <View style={{ marginTop: 24 }}>
    <BodyText style={styles.section}>{title}</BodyText>
    {children}
  </View>
);

/** One category in one month, and optionally one place: from groups down to products. */
export default function SpendingPage() {
  const insets = useSafeAreaInsets();
  const { categories } = useCategories();
  const { month, category, place } = useLocalSearchParams<{
    month: string;
    category: string;
    place?: string;
  }>();

  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      loadPurchases(shiftMonth(month, -1), shiftMonth(month, 1))
        .then((data) => {
          if (!current) return;

          setFailed(false);
          setPurchases(data);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, [month]),
  );

  const detail =
    purchases && spendingDetail(purchases, month, category, place, categories);
  const before =
    purchases &&
    spendingDetail(
      purchases,
      shiftMonth(month, -1),
      category,
      place,
      categories,
    );
  const hasGroups = !!detail && detail.groups.length > 0;
  const name = selectionName(category, categories);

  const open = (params: { category?: string; place?: string }) =>
    router.push({
      pathname: '/spending',
      params: { month, category, ...(place && { place }), ...params },
    });

  const share = (row: SpendingRow) =>
    detail && detail.spent > 0 && row.spent > 0
      ? `${Math.round((row.spent / detail.spent) * 100)}%`
      : undefined;

  return (
    <ScrollView
      style={{ backgroundColor: 'white' }}
      contentContainerStyle={{
        padding: 20,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <Pressable
        style={styles.back}
        accessibilityLabel="Back"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/')
        }
      >
        <Ionicons name="chevron-back" size={24} color="#1B2128" />
      </Pressable>

      <HeadlineText>{(place && detail?.places[0]?.label) || name}</HeadlineText>
      <BodyText style={styles.hint}>
        {place ? `${name}, ${formatMonth(month)}` : formatMonth(month)}
      </BodyText>

      {failed && (
        <BodyText style={[styles.hint, { marginTop: 16 }]}>
          Your spending could not be loaded. Check your connection and open this
          page again.
        </BodyText>
      )}

      {detail && before && (
        <>
          <BodyText style={styles.total}>
            {formatMoney(detail.spent, 'EUR')}
          </BodyText>
          <BodyText style={styles.hint}>
            {formatMonth(shiftMonth(month, -1))}:{' '}
            {formatMoney(before.spent, 'EUR')}
          </BodyText>

          {hasGroups && (
            <Section title="What you bought">
              {detail.groups.map((row) => (
                <SpendingLine
                  key={row.id}
                  {...row}
                  details={share(row)}
                  onPress={() => open({ category: row.id })}
                />
              ))}
            </Section>
          )}

          {!place && detail.places.length > 0 && (
            <Section title="Where">
              {detail.places.map((row) => (
                <SpendingLine
                  key={row.id}
                  {...row}
                  details={share(row)}
                  onPress={() => open({ place: row.id })}
                />
              ))}
            </Section>
          )}

          {(!hasGroups || place) && detail.products.length > 0 && (
            <Section title="Products">
              {detail.products.map((row) => (
                <SpendingLine
                  key={row.id}
                  {...row}
                  details={
                    row.count > 1 ? `On ${row.count} receipt lines` : undefined
                  }
                />
              ))}
            </Section>
          )}

          {place && detail.receipts.length > 0 && (
            <Section title="Receipts">
              {detail.receipts.map((receipt) => (
                <SpendingLine
                  key={receipt.id}
                  label={formatDate(receipt.date)}
                  spent={receipt.spent}
                  onPress={() => router.push(`/receipts/${receipt.id}`)}
                />
              ))}
            </Section>
          )}

          {detail.receipts.length === 0 && (
            <BodyText style={[styles.hint, { marginTop: 24 }]}>
              Nothing here this month.
            </BodyText>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  back: {
    padding: 8,
    marginLeft: -10,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  total: { fontSize: 36, fontFamily: Fonts.Inter700, marginTop: 16 },
  hint: { color: '#666F76', fontSize: 15 },
  section: { fontSize: 16, fontFamily: Fonts.Inter700, marginBottom: 4 },
});
