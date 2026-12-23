import AmountCard from '@/components/AmountCard';
import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import ReceiptLine from '@/components/ReceiptLine';
import SpendingLine from '@/components/SpendingLine';
import Wordmark from '@/components/Wordmark';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatMonth, toCalendarDate } from '@/helpers/dates';
import { hasSeenWelcome } from '@/helpers/welcome';
import { formatMoney } from '@/lib/money';
import {
  monthOf,
  shiftMonth,
  summarizeMonth,
  type LedgerEntry,
} from '@/lib/monthSummary';
import { savingHint } from '@/lib/savingHint';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type HomeEntry = LedgerEntry & {
  merchant: string;
  amount_minor: number;
  receipts: { id: string } | null;
};

export default function HomePage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const { categories } = useCategories();

  const [month, setMonth] = useState(() => monthOf(toCalendarDate(new Date())));
  const [entries, setEntries] = useState<HomeEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      supabase
        .from('transactions')
        .select(
          'kind, currency, purchase_date, merchant, amount_minor, receipts(id), transaction_allocations(category_id, amount_minor)',
        )
        .gte('purchase_date', `${shiftMonth(month, -1)}-01`)
        .lt('purchase_date', `${shiftMonth(month, 1)}-01`)
        .order('purchase_date', { ascending: false })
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

  if (session && !hasSeenWelcome(session.user.id)) {
    return <Redirect href="/welcome" />;
  }

  const changeMonth = (by: number) => {
    setEntries(null);
    setMonth(shiftMonth(month, by));
  };

  const summary = entries && summarizeMonth(entries, month, categories);
  const before =
    entries && summarizeMonth(entries, shiftMonth(month, -1), categories);
  const hint = entries && savingHint(entries, month, categories);
  const recent = (entries ?? [])
    .filter((entry) => monthOf(entry.purchase_date) === month && entry.receipts)
    .slice(0, 3);

  const openCategory = (category: string) =>
    router.push({ pathname: '/spending', params: { month, category } });

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: insets.top + 18,
        paddingBottom: 32,
      }}
    >
      <Wordmark />
      <BodyText style={styles.tagline}>
        Your money, thoughtfully managed.
      </BodyText>

      <View style={styles.months}>
        <Pressable
          style={styles.arrow}
          accessibilityLabel="Previous month"
          onPress={() => changeMonth(-1)}
        >
          <Ionicons name="chevron-back" size={22} color={theme.text} />
        </Pressable>

        <BodyText style={styles.month}>{formatMonth(month)}</BodyText>

        <Pressable
          style={styles.arrow}
          accessibilityLabel="Next month"
          onPress={() => changeMonth(1)}
        >
          <Ionicons name="chevron-forward" size={22} color={theme.text} />
        </Pressable>
      </View>

      <AmountCard
        month={month}
        spent={summary && summary.spent}
        before={before && before.spent}
      />

      <Button
        text="Scan a receipt"
        icon="scan"
        style={{ marginTop: 14 }}
        onPress={() => router.push('/scanInvoice')}
      />

      {failed && (
        <BodyText style={styles.hint}>
          Your spending could not be loaded. Check your connection and open this
          page again.
        </BodyText>
      )}

      {summary?.categories.length === 0 && (
        <BodyText style={styles.hint}>
          No spending in euros in {formatMonth(month)}. Scan a receipt and you
          will see here where the money went.
        </BodyText>
      )}

      {hint && (
        <Pressable
          style={({ pressed }) => [styles.saving, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          onPress={() => openCategory(hint.categoryId)}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <BodyText style={styles.savingTitle}>Where you could save</BodyText>
            <BodyText style={styles.savingText}>
              {categories.name(hint.categoryId)}:{' '}
              {formatMoney(hint.spent, 'EUR')} in {formatMonth(month)}. See what
              you bought.
            </BodyText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        </Pressable>
      )}

      {!!summary?.categories.length && (
        <BodyText style={styles.section}>Where it went</BodyText>
      )}

      {summary?.categories.map((category) => (
        <SpendingLine
          key={category.categoryId}
          icon={<CategoryBadge id={category.categoryId} />}
          label={categories.name(category.categoryId)}
          spent={category.spent}
          share={summary.spent > 0 ? category.spent / summary.spent : undefined}
          refunds={category.refunds}
          onPress={() => openCategory(category.categoryId)}
        />
      ))}

      {!!summary?.otherCurrencies && (
        <BodyText style={styles.hint}>
          Not included: {summary.otherCurrencies}{' '}
          {summary.otherCurrencies === 1 ? 'receipt' : 'receipts'} in another
          currency.
        </BodyText>
      )}

      {recent.length > 0 && (
        <BodyText style={styles.section}>Recent receipts</BodyText>
      )}

      {recent.map(
        (entry) =>
          entry.receipts && (
            <ReceiptLine
              key={entry.receipts.id}
              id={entry.receipts.id}
              entry={entry}
            />
          ),
      )}
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  tagline: { color: theme.muted, fontSize: 16, marginTop: 4 },
  months: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
    marginHorizontal: -10,
  },
  arrow: { padding: 11 },
  month: { fontSize: 17, fontFamily: Fonts.Inter600 },
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  saving: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  savingTitle: { fontSize: 15, fontFamily: Fonts.Inter600 },
  savingText: { fontSize: 15, lineHeight: 21, color: theme.muted },
  section: {
    fontSize: 19,
    fontFamily: Fonts.Inter600,
    marginTop: 28,
    marginBottom: 4,
  },
}));
