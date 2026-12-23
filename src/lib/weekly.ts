import { openIn, paymentsOf, type Bill } from './bills.ts';
import { weeksOf } from './calendar.ts';
import { isSpending, monthOf, type LedgerEntry } from './monthSummary.ts';

type Entry = LedgerEntry & { id: string; amount_minor: number };

const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);

/**
 * What can still be spent this week, from Monday to Sunday, without going over the month's budget.
 * Expected expenses are set aside first, whether they are paid yet or not. The rest is shared
 * over the days from the start of this week, so money left over or overspent before it is spread
 * over the weeks to come. Only the days in this month count.
 */
export function weeklyAmount(
  entries: Entry[],
  bills: Bill[],
  budget: number,
  today: string,
) {
  const month = monthOf(today);
  const days = weeksOf(month);
  const week = days
    .map((dates) => dates.filter((date) => date !== null))
    .find((dates) => dates.includes(today));

  if (!week) throw new Error('A day is always in a week of its month');

  const daysLeft = days
    .flat()
    .filter((date) => date !== null && date >= week[0]).length;
  const payments = paymentsOf(bills);
  const spending = entries.filter(
    (entry) =>
      isSpending(entry) &&
      entry.currency === 'EUR' &&
      monthOf(entry.purchase_date) === month,
  );
  const spent = (chosen: Entry[]) =>
    sum(chosen.map(({ amount_minor: amount }) => 0 - amount));
  const planned = spending.filter(({ id }) => payments.has(id));
  const free = spending.filter(({ id }) => !payments.has(id));

  const setAside =
    spent(planned) +
    sum(
      openIn(bills, month)
        .filter(({ bill }) => bill.category_id !== null)
        .map(({ bill }) => bill.amount_minor),
    );
  const before = spent(
    free.filter(({ purchase_date: date }) => date < week[0]),
  );
  const thisWeek = spent(
    free.filter(({ purchase_date: date }) => date >= week[0]),
  );
  const rest = budget - setAside - before;
  const share = Math.floor((Math.max(0, rest) * week.length) / daysLeft);

  return {
    share,
    spent: thisWeek,
    left: share - thisWeek,
    setAside,
    until: week[week.length - 1],
  };
}
