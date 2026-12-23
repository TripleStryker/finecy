import AmountCard from '@/components/AmountCard';
import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import BudgetLink from '@/components/BudgetLink';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import SpendingLine from '@/components/SpendingLine';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate, formatMonth } from '@/helpers/dates';
import { canHaveBudget, type Budgets } from '@/lib/budgets';
import { loadBudgets } from '@/lib/ledger';
import { shiftMonth } from '@/lib/monthSummary';
import { loadPurchases } from '@/lib/receipts';
import {
  selectionName,
  spendingDetail,
  type Purchase,
  type SpendingRow,
} from '@/lib/spending';
import { useCategories } from '@/providers/CategoriesProvider';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type PropsWithChildren } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  const styles = useStyles();

  return (
    <View style={{ marginTop: 28 }}>
      <BodyText style={styles.section}>{title}</BodyText>
      {children}
    </View>
  );
}

/** One category in one month, and optionally one place: from groups down to products. */
export default function SpendingPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { categories } = useCategories();
  const { month, category, place } = useLocalSearchParams<{
    month: string;
    category: string;
    place?: string;
  }>();

  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [budgets, setBudgets] = useState<Budgets>(new Map());
  const [version, setVersion] = useState(0); // goes up when a budget changes
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      Promise.all([
        loadPurchases(shiftMonth(month, -1), shiftMonth(month, 1)),
        loadBudgets(month),
      ])
        .then(([data, monthBudgets]) => {
          if (!current) return;

          setFailed(false);
          setPurchases(data);
          setBudgets(monthBudgets);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, version]),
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
  // A budget covers a whole category, not one place or its unsorted items.
  const hasBudget =
    !place && canHaveBudget(category) && !!categories.get(category);
  const budget = hasBudget ? budgets.get(category) : undefined;
  const name = selectionName(category, categories);

  const open = (params: { category?: string; place?: string }) =>
    router.push({
      pathname: '/spending',
      params: { month, category, ...(place && { place }), ...params },
    });

  const shareOf = (row: SpendingRow) => {
    if (!detail || detail.spent <= 0 || row.spent <= 0) return {};

    const share = row.spent / detail.spent;

    return { share, details: `${Math.round(share * 100)}%` };
  };

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <BackButton fallback="/" />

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
          <View style={{ marginTop: 18 }}>
            <AmountCard
              month={month}
              spent={detail.spent}
              before={before.spent}
              budget={budget}
            >
              {hasBudget && (
                <BudgetLink
                  month={month}
                  categoryId={category}
                  budget={budget}
                  onSaved={() => setVersion(version + 1)}
                />
              )}
            </AmountCard>
          </View>

          {hasGroups && (
            <Section title="What you bought">
              {detail.groups.map((row) => (
                <SpendingLine
                  key={row.id}
                  {...row}
                  {...shareOf(row)}
                  icon={<CategoryBadge id={row.id.split('/')[0]} />}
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
                  {...shareOf(row)}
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

const useStyles = themed((theme) => ({
  hint: { color: theme.muted, fontSize: 16, marginTop: 2 },
  section: { fontSize: 19, fontFamily: Fonts.Inter600, marginBottom: 4 },
}));
