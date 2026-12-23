import AmountCard from '@/components/AmountCard';
import BodyText from '@/components/BodyText';
import BudgetLink, { BudgetSheet } from '@/components/BudgetLink';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import MonthSwitcher from '@/components/MonthSwitcher';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import ReceiptLine from '@/components/ReceiptLine';
import SpendingLine from '@/components/SpendingLine';
import Wordmark from '@/components/Wordmark';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate, formatMonth, toCalendarDate } from '@/helpers/dates';
import { hasSeenWelcome } from '@/helpers/welcome';
import { waitingNow, type Bill } from '@/lib/bills';
import { loadBills } from '@/lib/billStore';
import { spentOn, type Budgets } from '@/lib/budgets';
import { loadBudgets, loadEntries } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import {
  incomeIn,
  monthOf,
  shiftMonth,
  summarizeMonth,
} from '@/lib/monthSummary';
import { priceChangesIn, type PriceHistory } from '@/lib/prices';
import { loadPrices } from '@/lib/priceStore';
import { savingHint } from '@/lib/savingHint';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type HomeEntry = Awaited<ReturnType<typeof loadEntries>>[number];

export default function HomePage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { categories } = useCategories();

  const [month, setMonth] = useState(() => monthOf(toCalendarDate(new Date())));
  const [entries, setEntries] = useState<HomeEntry[] | null>(null);
  const [budgets, setBudgets] = useState<Budgets>(new Map());
  const [bills, setBills] = useState<Bill[]>([]);
  const [prices, setPrices] = useState<PriceHistory>(new Map());
  const [version, setVersion] = useState(0); // goes up when a budget changes
  const [choosing, setChoosing] = useState(false);
  const [budgetFor, setBudgetFor] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      Promise.all([
        loadEntries(shiftMonth(month, -1), shiftMonth(month, 1)),
        loadBudgets(month),
        loadBills(),
      ])
        .then(([data, monthBudgets, expected]) => {
          if (!current) return;

          setFailed(false);
          setEntries(data);
          setBudgets(monthBudgets);
          setBills(expected);
        })
        .catch(() => current && setFailed(true));

      // The page is useful without it, so a failure is not mentioned.
      loadPrices(userId).then(
        (history) => current && setPrices(history),
        () => undefined,
      );

      return () => {
        current = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, userId, version]),
  );

  if (session && !hasSeenWelcome(session.user.id)) {
    return <Redirect href="/welcome" />;
  }

  const changeMonth = (next: string) => {
    setEntries(null);
    setMonth(next);
  };

  const summary = entries && summarizeMonth(entries, month, categories);
  const before =
    entries && summarizeMonth(entries, shiftMonth(month, -1), categories);
  const hint = entries && savingHint(entries, month, categories);
  const recent = (entries ?? [])
    .filter((entry) => monthOf(entry.purchase_date) === month && entry.receipts)
    .slice(0, 3);

  const priceChanges = priceChangesIn(prices, month).length;
  const income = entries && incomeIn(entries, month);
  const isThisMonth = month === monthOf(toCalendarDate(new Date()));
  const categoryBudgets = [...budgets].flatMap(([id, budget]) =>
    id && entries && !categories.get(id)?.archived
      ? [{ id, budget, spent: spentOn(entries, month, id, categories) }]
      : [],
  );
  const waiting = isThisMonth
    ? waitingNow(bills, toCalendarDate(new Date())).length
    : 0;
  const reload = () => setVersion(version + 1);

  const openCategory = (category: string) =>
    router.push({ pathname: '/spending', params: { month, category } });

  return (
    <ScrollView
      style={{ marginTop: insets.top }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: 18,
        paddingBottom: 32,
      }}
    >
      <Wordmark />
      <BodyText style={styles.tagline}>
        Your money, thoughtfully managed.
      </BodyText>

      <MonthSwitcher month={month} onChange={changeMonth} />

      <AmountCard
        month={month}
        spent={summary && summary.spent}
        before={before && before.spent}
        budget={budgets.get(null)}
      >
        {entries && (
          <BudgetLink
            month={month}
            categoryId={null}
            budget={budgets.get(null)}
            onSaved={reload}
          />
        )}
      </AmountCard>

      <Button
        text="Scan a receipt"
        icon="scan"
        style={{ marginTop: 14 }}
        onPress={() => router.push('/scanInvoice')}
      />

      <Button
        text="Add by hand"
        icon="add"
        kind="outline"
        style={{ marginTop: 10 }}
        onPress={() => router.push('/entry')}
      />

      {waiting > 0 && (
        <Pressable
          style={({ pressed }) => [styles.saving, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          onPress={() => router.push('/calendar')}
        >
          <View style={{ flex: 1, gap: 3 }}>
            <BodyText style={styles.savingTitle}>Waiting for you</BodyText>
            <BodyText style={styles.savingText}>
              {waiting === 1
                ? '1 expected expense is due.'
                : `${waiting} expected expenses are due.`}{' '}
              Open the calendar to decide.
            </BodyText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        </Pressable>
      )}

      {failed && (
        <BodyText style={styles.hint}>
          Your spending could not be loaded. Check your connection and open this
          page again.
        </BodyText>
      )}

      {entries && (isThisMonth || categoryBudgets.length > 0) && (
        <View style={styles.budgets}>
          <BodyText style={styles.sectionText}>Monthly budgets</BodyText>
          {isThisMonth && (
            <Pressable
              style={styles.add}
              accessibilityRole="button"
              accessibilityLabel="Add a budget for one category"
              onPress={() => setChoosing(true)}
            >
              <Ionicons name="add" size={20} color={theme.active} />
              <BodyText style={styles.addText}>Add</BodyText>
            </Pressable>
          )}
        </View>
      )}

      {categoryBudgets.map(({ id, budget, spent }) => (
        <SpendingLine
          key={id}
          icon={<CategoryBadge id={id} />}
          label={categories.name(id)}
          spent={spent}
          budget={budget}
          onPress={() => openCategory(id)}
        />
      ))}

      {entries && isThisMonth && categoryBudgets.length === 0 && (
        <BodyText style={styles.budgetHint}>
          Set a limit for sweets, eating out or any other category.
        </BodyText>
      )}

      {choosing && (
        <CategoryPicker
          wholeCategories
          onChoose={(id) => {
            setChoosing(false);
            setBudgetFor(id);
          }}
        />
      )}

      {budgetFor && (
        <BudgetSheet
          month={month}
          categoryId={budgetFor}
          budget={budgets.get(budgetFor)}
          onSaved={reload}
          onClose={() => setBudgetFor(null)}
        />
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

      {priceChanges > 0 && (
        <Pressable
          style={({ pressed }) => [styles.saving, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: '/prices', params: { month } })
          }
        >
          <View style={{ flex: 1, gap: 3 }}>
            <BodyText style={styles.savingTitle}>Price changes</BodyText>
            <BodyText style={styles.savingText}>
              {priceChanges === 1
                ? '1 product costs'
                : `${priceChanges} products cost`}{' '}
              more or less than last time in the same shop.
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

      {!!income?.entries.length && summary && (
        <>
          <BodyText style={styles.section}>Income</BodyText>
          {income.entries.map((entry) => (
            <SpendingLine
              key={entry.id}
              label={entry.merchant}
              details={formatDate(entry.purchase_date)}
              spent={entry.amount_minor}
              onPress={() =>
                router.push({ pathname: '/entry', params: { id: entry.id } })
              }
            />
          ))}
          <BodyText style={styles.hint}>
            {income.total >= summary.spent
              ? `${formatMoney(income.total - summary.spent, 'EUR')} of your income is left after spending.`
              : `You spent ${formatMoney(summary.spent - income.total, 'EUR')} more than your income.`}
          </BodyText>
        </>
      )}

      {recent.length > 0 && (
        <BodyText style={styles.section}>Recent receipts</BodyText>
      )}

      {recent.map(
        (entry) =>
          entry.receipts && (
            <ReceiptLine key={entry.id} id={entry.receipts.id} entry={entry} />
          ),
      )}
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  tagline: { color: theme.muted, fontSize: 16, marginTop: 4 },
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  budgetHint: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  budgets: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  sectionText: { fontSize: 19, fontFamily: Fonts.Inter600, flexShrink: 1 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    paddingLeft: 16,
  },
  addText: {
    color: theme.active,
    fontSize: 16,
    fontFamily: Fonts.Inter600,
  },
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
