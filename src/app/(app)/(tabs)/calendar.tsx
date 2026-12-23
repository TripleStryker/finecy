import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import MonthGrid from '@/components/MonthGrid';
import MonthSwitcher from '@/components/MonthSwitcher';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import SpendingLine from '@/components/SpendingLine';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDay, formatMonth, toCalendarDate } from '@/helpers/dates';
import { daysIn, daysWithoutSpending } from '@/lib/calendar';
import { loadEntries } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { monthOf, shiftMonth } from '@/lib/monthSummary';
import { useCategories } from '@/providers/CategoriesProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Entry = Awaited<ReturnType<typeof loadEntries>>[number];

const openEntry = ({ id, kind, receipts }: Entry) => {
  if (receipts) router.push(`/receipts/${receipts.id}`);
  else if (kind === 'income')
    router.push({ pathname: '/entry', params: { id } });
};

export default function CalendarPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { categories } = useCategories();
  const today = toCalendarDate(new Date());

  const [month, setMonth] = useState(monthOf(today));
  const [chosen, setChosen] = useState<string | null>(today);
  const [category, setCategory] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      loadEntries(month, shiftMonth(month, 1))
        .then((data) => {
          if (!current) return;

          setFailed(false);
          setEntries(data);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, [month]),
  );

  const changeMonth = (next: string) => {
    setEntries(null);
    setMonth(next);
    setChosen(next === monthOf(today) ? today : null);
  };

  const days = daysIn(entries ?? [], month, category, categories);
  const spent = [...days.values()].reduce((sum, day) => sum + day.spent, 0);
  const without = daysWithoutSpending(days, month, today);
  const other = (entries ?? []).filter(({ currency }) => currency !== 'EUR');
  const day = chosen ? days.get(chosen) : undefined;
  const name = category && categories.name(category);

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: insets.top + 18,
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

      {entries && !failed && month <= monthOf(today) && (
        <BodyText style={styles.hint}>
          {formatMoney(spent, 'EUR')} {name ? `on ${name} ` : ''}in{' '}
          {formatMonth(month)}, and {without} {without === 1 ? 'day' : 'days'}{' '}
          without spending
          {name ? ' on it' : ''}. Amounts are in whole euros
          {category ? '' : ', and a gold dot marks income'}.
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

          {day?.entries.map(({ entry, amount }) => (
            <SpendingLine
              key={entry.id}
              label={entry.merchant}
              details={entry.kind === 'income' ? 'Income' : undefined}
              spent={amount}
              onPress={() => openEntry(entry)}
            />
          ))}

          {!day && (
            <BodyText style={[styles.hint, { marginTop: 6 }]}>
              {name ? `Nothing for ${name}.` : 'Nothing on this day.'}
            </BodyText>
          )}

          {chosen <= today && (
            <Button
              text="Add by hand for this day"
              icon="add"
              kind="outline"
              style={{ marginTop: 14 }}
              onPress={() =>
                router.push({ pathname: '/entry', params: { date: chosen } })
              }
            />
          )}
        </>
      )}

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
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 26,
    marginBottom: 4,
  },
  day: { fontSize: 19, fontFamily: Fonts.Inter600, flexShrink: 1 },
}));
