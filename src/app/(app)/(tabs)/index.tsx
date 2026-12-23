import AmountCard from '@/components/AmountCard';
import BodyText from '@/components/BodyText';
import BudgetLink, { BudgetSheet } from '@/components/BudgetLink';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import LinkCard from '@/components/LinkCard';
import MonthSwitcher from '@/components/MonthSwitcher';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import ReceiptLine from '@/components/ReceiptLine';
import SpendingLine from '@/components/SpendingLine';
import WeeklyCard from '@/components/WeeklyCard';
import Wordmark from '@/components/Wordmark';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate, formatMonth, toCalendarDate } from '@/helpers/dates';
import { hasSeenWelcome } from '@/helpers/welcome';
import { shownBills, waitingNow, type Bill } from '@/lib/bills';
import { loadBills } from '@/lib/billStore';
import { spentOn, type Budgets } from '@/lib/budgets';
import { loadBudgets, loadEntries } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import {
  incomeIn,
  investedIn,
  monthOf,
  shiftMonth,
  summarizeMonth,
} from '@/lib/monthSummary';
import { priceChangesIn, type PriceHistory } from '@/lib/prices';
import { loadPrices } from '@/lib/priceStore';
import { savingHint } from '@/lib/savingHint';
import { weeklyAmount } from '@/lib/weekly';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import { useOptions } from '@/providers/OptionsProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type HomeEntry = Awaited<ReturnType<typeof loadEntries>>[number];

function describeLeft(income: number, spent: number, invested: number) {
  const left = income - spent - invested;
  const amount = formatMoney(Math.abs(left), 'EUR');

  if (invested > 0)
    return left >= 0
      ? `${amount} of your income is left after spending and investing.`
      : `You spent and invested ${amount} more than your income.`;

  return left >= 0
    ? `${amount} of your income is left after spending.`
    : `You spent ${amount} more than your income.`;
}

export default function HomePage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { categories } = useCategories();
  const { investing, weekly_amount: isWeekly } = useOptions();

  const [month, setMonth] = useState(() => monthOf(toCalendarDate(new Date())));
  const [entries, setEntries] = useState<HomeEntry[] | null>(null);
  const [budgets, setBudgets] = useState<Budgets>(new Map());
  const [bills, setBills] = useState<Bill[]>([]);
  const [prices, setPrices] = useState<PriceHistory>(new Map());
  const [version, setVersion] = useState(0); // goes up when a budget changes
  const [choosing, setChoosing] = useState(false);
  const [settingBudget, setSettingBudget] = useState(false);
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
  const invested = investedIn(investing ? (entries ?? []) : [], month);
  const today = toCalendarDate(new Date());
  const isThisMonth = month === monthOf(today);
  const budget = budgets.get(null);
  const week =
    isWeekly && isThisMonth && entries && budget !== undefined
      ? weeklyAmount(entries, bills, budget, today)
      : null;
  const categoryBudgets = [...budgets].flatMap(([id, budget]) =>
    id && entries && !categories.get(id)?.archived
      ? [{ id, budget, spent: spentOn(entries, month, id, categories) }]
      : [],
  );
  const waiting = isThisMonth
    ? waitingNow(shownBills(bills, investing), today).length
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

      {week && <WeeklyCard week={week} />}
      {isWeekly && isThisMonth && entries && budget === undefined && (
        <LinkCard
          title="Safe to spend this week"
          text="Set a monthly budget first. The amount for each week comes from it."
          onPress={() => setSettingBudget(true)}
        />
      )}
      {settingBudget && (
        <BudgetSheet
          month={month}
          categoryId={null}
          onSaved={reload}
          onClose={() => setSettingBudget(false)}
        />
      )}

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
        <LinkCard
          title="Waiting for you"
          text={`${waiting === 1 ? '1 expected payment is due.' : `${waiting} expected payments are due.`} Open the calendar to decide.`}
          onPress={() => router.push('/calendar')}
        />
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
        <LinkCard
          title="Where you could save"
          text={`${categories.name(hint.categoryId)}: ${formatMoney(hint.spent, 'EUR')} in ${formatMonth(month)}. See what you bought.`}
          onPress={() => openCategory(hint.categoryId)}
        />
      )}

      {priceChanges > 0 && (
        <LinkCard
          title="Price changes"
          text={`${priceChanges === 1 ? '1 product costs' : `${priceChanges} products cost`} more or less than last time in the same shop.`}
          onPress={() =>
            router.push({ pathname: '/prices', params: { month } })
          }
        />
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
            {describeLeft(income.total, summary.spent, invested.total)}
          </BodyText>
        </>
      )}

      {invested.count > 0 && (
        <>
          <BodyText style={styles.section}>Investing</BodyText>
          <SpendingLine
            icon={<CategoryBadge id={null} />}
            label={
              invested.total < 0
                ? 'Taken out of investments'
                : 'Put into investments'
            }
            details="Not counted as spending"
            spent={Math.abs(invested.total)}
            onPress={() => router.push('/investing')}
          />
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
  section: {
    fontSize: 19,
    fontFamily: Fonts.Inter600,
    marginTop: 28,
    marginBottom: 4,
  },
}));
