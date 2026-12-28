import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import DueCard from '@/components/DueCard';
import HeadlineText from '@/components/HeadlineText';
import MonthGrid from '@/components/MonthGrid';
import MonthSwitcher from '@/components/MonthSwitcher';
import PaidCard from '@/components/PaidCard';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import SpendingLine from '@/components/SpendingLine';
import SuggestionCard from '@/components/SuggestionCard';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import {
  formatDay,
  formatDayShort,
  formatMonth,
  toCalendarDate,
} from '@/helpers/dates';
import {
  isInvestment,
  openIn,
  paymentsOf,
  shownBills,
  skippedIn,
  suggestBills,
  waitingNow,
  type Bill,
  type Due,
  type Paid,
} from '@/lib/bills';
import { declineBill, declinedBills, loadBills } from '@/lib/billStore';
import { daysIn, daysWithoutSpending } from '@/lib/calendar';
import { loadEntries } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { monthOf, shiftMonth } from '@/lib/monthSummary';
import { useAuth } from '@/providers/AuthProvider';
import { useCategories } from '@/providers/CategoriesProvider';
import { useOptions } from '@/providers/OptionsProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Entry = Awaited<ReturnType<typeof loadEntries>>[number];

const openEntry = ({ id, kind, receipts }: Entry) => {
  if (receipts) router.push(`/receipts/${receipts.id}`);
  else if (kind !== 'expense')
    router.push({ pathname: '/entry', params: { id } });
};

const describeKind = (kind: string, amount: number) => {
  if (kind === 'income') return 'Income';
  if (kind !== 'investment') return undefined;

  return amount < 0 ? 'Taken out of investments' : 'Investment';
};

export default function CalendarPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { session } = useAuth();
  const { categories } = useCategories();
  const { investing } = useOptions();
  const userId = session?.user.id ?? '';
  const today = toCalendarDate(new Date());

  const [month, setMonth] = useState(monthOf(today));
  const [chosen, setChosen] = useState<string | null>(today);
  const [category, setCategory] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [allEntries, setEntries] = useState<Entry[] | null>(null);
  const [allBills, setBills] = useState<Bill[]>([]);
  const [declined, setDeclined] = useState(() => declinedBills(userId));
  const [version, setVersion] = useState(0); // goes up when something here changes
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      setDeclined(declinedBills(userId));

      // The three months before show which payments are regular.
      Promise.all([
        loadEntries(shiftMonth(month, -3), shiftMonth(month, 1)),
        loadBills(),
      ])
        .then(([data, expenses]) => {
          if (!current) return;

          setFailed(false);
          setEntries(data);
          setBills(expenses);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, userId, version]),
  );

  const changeMonth = (next: string) => {
    setEntries(null);
    setMonth(next);
    setChosen(next === monthOf(today) ? today : null);
  };

  const goTo = (date: string) => {
    if (monthOf(date) !== month) changeMonth(monthOf(date));

    setChosen(date);
  };

  const entries =
    allEntries &&
    allEntries.filter(({ kind }) => investing || kind !== 'investment');
  const bills = shownBills(allBills, investing);
  const days = daysIn(entries ?? [], month, category, categories);
  const spent = [...days.values()].reduce((sum, day) => sum + day.spent, 0);
  const without = daysWithoutSpending(days, month, today);
  const other = (entries ?? []).filter(
    ({ currency, purchase_date: date }) =>
      currency !== 'EUR' && monthOf(date) === month,
  );
  const isThisMonth = month === monthOf(today);
  const isShown = ({ bill }: Due) =>
    !category ||
    (bill.category_id !== null &&
      (bill.category_id === category ||
        categories.main(bill.category_id) === category));
  const open = openIn(bills, month).filter(isShown);
  const expected = new Map<string, number>();

  for (const { bill, date } of open) {
    if (isInvestment(bill)) continue;

    expected.set(date, (expected.get(date) ?? 0) + bill.amount_minor);
  }

  const stillExpected = [...expected.values()].reduce((a, b) => a + b, 0);
  const investments = new Set([
    ...[...days].flatMap(([date, { invested }]) =>
      invested === null ? [] : [date],
    ),
    ...open.filter(({ bill }) => isInvestment(bill)).map(({ date }) => date),
  ]);
  const onDay = ({ date }: Due) => date === chosen;
  const openToday = open.filter(onDay);
  const skippedToday = skippedIn(bills, month).filter(isShown).filter(onDay);
  const payments = paymentsOf(bills);
  // Paid earlier or later than planned, so the money is on another day than the due date.
  const paidElsewhere = [...payments.values()].filter(
    (paid) =>
      paid.paidOn !== paid.date &&
      monthOf(paid.date) === month &&
      isShown(paid),
  );
  const settledToday = paidElsewhere.filter(onDay);
  const waiting = isThisMonth
    ? waitingNow(bills, today).filter((due) => isShown(due) && !onDay(due))
    : [];
  const suggestions =
    isThisMonth && !category && entries
      ? suggestBills(entries, bills, declined, today)
      : [];
  const reload = () => setVersion(version + 1);

  const dueCard = (due: Due, isSkipped = false) => (
    <DueCard
      key={`${due.bill.id}${due.date}`}
      due={due}
      today={today}
      isSkipped={isSkipped}
      hasDate={!onDay(due)}
      onChanged={reload}
    />
  );
  const paidCard = (paid: Paid, onOpen: () => void) => (
    <PaidCard
      key={`${paid.bill.id}${paid.date}`}
      paid={paid}
      today={today}
      onOpen={onOpen}
      onChanged={reload}
    />
  );
  const day = chosen ? days.get(chosen) : undefined;
  const name = category && categories.name(category);

  return (
    <ScrollView
      style={{ marginTop: insets.top }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: 18,
        paddingBottom: 32,
      }}
    >
      <HeadlineText>Calendar</HeadlineText>
      <MonthSwitcher month={month} onChange={changeMonth} />

      <View style={styles.filter}>
        <Pressable
          style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={`Show: ${name ?? 'All spending'}`}
          onPress={() => setChoosing(true)}
        >
          <BodyText style={styles.chipText} numberOfLines={1}>
            {name ?? 'All spending'}
          </BodyText>
          <Ionicons name="chevron-down" size={16} color={theme.muted} />
        </Pressable>

        {category && (
          <Pressable
            style={{ padding: 10 }}
            accessibilityRole="button"
            onPress={() => setCategory(null)}
          >
            <BodyText style={styles.link}>Show all</BodyText>
          </Pressable>
        )}
      </View>

      <MonthGrid
        month={month}
        days={days}
        expected={expected}
        settled={new Set(paidElsewhere.map(({ date }) => date))}
        investments={investments}
        today={today}
        chosen={chosen}
        onChoose={setChosen}
      />

      {failed && (
        <BodyText style={styles.hint}>
          Your spending could not be loaded. Check your connection and open this
          page again.
        </BodyText>
      )}

      {entries &&
        !failed &&
        (month <= monthOf(today) ||
          investments.size > 0 ||
          stillExpected > 0 ||
          paidElsewhere.length > 0) && (
          <BodyText style={styles.hint}>
            {month <= monthOf(today) &&
              `${formatMoney(spent, 'EUR')} ${name ? `on ${name} ` : ''}in ${formatMonth(month)}, and ${without} ${without === 1 ? 'day' : 'days'} without spending${name ? ' on it' : ''}. `}
            {stillExpected > 0 &&
              `${formatMoney(stillExpected, 'EUR')} more is expected, in the squares with a dashed edge. `}
            {paidElsewhere.length > 0 &&
              'A tick marks an expected expense that was paid on another day. '}
            Amounts are in whole euros
            {category ? '' : ', and a gold dot marks income'}.
            {investments.size > 0 && ' A ring marks an investment.'}
          </BodyText>
        )}

      {other.length > 0 && (
        <BodyText style={styles.hint}>
          Not included: {other.length}{' '}
          {other.length === 1 ? 'receipt' : 'receipts'} in another currency.
        </BodyText>
      )}

      {!chosen && (
        <BodyText style={styles.hint}>Tap a day to see what is in it.</BodyText>
      )}

      {chosen && entries && (
        <>
          <View style={styles.heading}>
            <BodyText style={styles.day}>{formatDay(chosen, today)}</BodyText>
            {!!day?.spent && (
              <BodyText style={styles.day}>
                {formatMoney(day.spent, 'EUR')}
              </BodyText>
            )}
          </View>

          {openToday.map((due) => dueCard(due))}
          {skippedToday.map((due) => dueCard(due, true))}

          {settledToday.map((paid) => paidCard(paid, () => goTo(paid.paidOn)))}

          {day?.entries.map(({ entry, amount }) => {
            const paid = payments.get(entry.id);

            if (paid && paid.date === chosen) {
              return paidCard({ ...paid, amount }, () => openEntry(entry));
            }

            return (
              <View key={entry.id}>
                <SpendingLine
                  label={entry.merchant}
                  details={describeKind(entry.kind, amount)}
                  spent={
                    entry.kind === 'investment' ? Math.abs(amount) : amount
                  }
                  onPress={() => openEntry(entry)}
                />
                {paid && (
                  <Pressable
                    style={styles.planned}
                    accessibilityRole="button"
                    onPress={() => goTo(paid.date)}
                  >
                    <BodyText style={styles.link}>
                      For {formatDayShort(paid.date, today)}
                    </BodyText>
                    <Ionicons
                      name="arrow-forward"
                      size={15}
                      color={theme.active}
                    />
                  </Pressable>
                )}
              </View>
            );
          })}

          {!day &&
            openToday.length + skippedToday.length + settledToday.length ===
              0 && (
              <BodyText style={[styles.hint, { marginTop: 6 }]}>
                {name ? `Nothing for ${name}.` : 'Nothing on this day.'}
              </BodyText>
            )}

          <Button
            text={
              chosen <= today ? 'Add by hand for this day' : 'Expect an expense'
            }
            icon="add"
            kind="outline"
            style={{ marginTop: 14 }}
            onPress={() =>
              router.push({
                pathname: chosen <= today ? '/entry' : '/bill',
                params: { date: chosen },
              })
            }
          />
        </>
      )}

      {entries && waiting.length > 0 && (
        <>
          <BodyText style={[styles.day, { marginTop: 26 }]}>
            Waiting for you
          </BodyText>
          {waiting.map((due) => dueCard(due))}
        </>
      )}

      {suggestions.map((suggestion) => (
        <SuggestionCard
          key={suggestion.key}
          suggestion={suggestion}
          onAccepted={reload}
          onDeclined={() => {
            declineBill(userId, suggestion.name);
            setDeclined(declinedBills(userId));
          }}
        />
      ))}

      <Pressable
        style={({ pressed }) => [styles.expected, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        onPress={() => router.push('/bills')}
      >
        <Ionicons name="repeat" size={22} color={theme.active} />
        <View style={{ flex: 1 }}>
          <BodyText style={styles.chipText}>Expected expenses</BodyText>
          <BodyText style={styles.expectedHint}>
            Rent, subscriptions and others that come back
          </BodyText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.muted} />
      </Pressable>

      {choosing && (
        <CategoryPicker
          wholeCategories
          onChoose={(id) => {
            setChoosing(false);
            if (id) setCategory(id);
          }}
        />
      )}
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  chip: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.field,
  },
  chipText: { fontSize: 15, fontFamily: Fonts.Inter600, flexShrink: 1 },
  link: { color: theme.active, fontSize: 15, fontFamily: Fonts.Inter600 },
  planned: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 44,
    marginTop: -8,
    paddingRight: 12,
  },
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 26,
    marginBottom: 4,
  },
  expected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 24,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  expectedHint: { color: theme.muted, fontSize: 14, marginTop: 2 },
  day: { fontSize: 19, fontFamily: Fonts.Inter600, flexShrink: 1 },
}));
