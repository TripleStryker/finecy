import { weeksOf } from './calendar.ts';
import { monthOf, shiftMonth, type LedgerEntry } from './monthSummary.ts';
import { placeKey } from './spending.ts';

export type Every = 'week' | 'month' | 'year';

/** An expense or investment that comes back. A due date counts only after the person accepts it. */
export type Bill = {
  id: string;
  name: string;
  amount_minor: number;
  /** Null for an investment. */
  category_id: string | null;
  every: Every;
  starts_on: string;
  /** Due dates already decided: accepted with a payment, or skipped without one. */
  bill_marks: {
    due_on: string;
    /** When and how much was really paid. The money counts on that day, not on the due date. */
    payment: { entryId: string; date: string; amount: number } | null;
  }[];
};

export type Due = { bill: Bill; date: string };

/** A due date that was paid. `date` is the due date, `paidOn` the day the money counts. */
export type Paid = Due & { entryId: string; paidOn: string; amount: number };

export const EVERY: { id: Every; name: string; label: string }[] = [
  { id: 'week', name: 'Week', label: 'Every week' },
  { id: 'month', name: 'Month', label: 'Every month' },
  { id: 'year', name: 'Year', label: 'Every year' },
];

export const describeEvery = (every: Every) =>
  EVERY.find(({ id }) => id === every)?.label ?? '';

const dayNumber = (date: string) =>
  Date.parse(`${date}T00:00:00Z`) / (24 * 60 * 60 * 1000);

const daysBetween = (from: string, to: string) =>
  dayNumber(to) - dayNumber(from);

/** The dates in a month on which it is due. The 31st becomes the last day of a shorter month. */
export function dueDates(
  { every, starts_on: start }: Pick<Bill, 'every' | 'starts_on'>,
  month: string,
) {
  const dates = weeksOf(month)
    .flat()
    .filter((date) => date !== null);
  const due =
    every === 'week'
      ? dates.filter((date) => daysBetween(start, date) % 7 === 0)
      : every === 'month' || month.slice(5) === start.slice(5, 7)
        ? [dates[Math.min(Number(start.slice(8)), dates.length) - 1]]
        : [];

  return due.filter((date) => date >= start);
}

const markOf = ({ bill_marks: marks }: Bill, date: string) =>
  marks.find(({ due_on: due }) => due === date);

const byDate = (a: Due, b: Due) => a.date.localeCompare(b.date);

/** What still waits for a decision in a month, earliest first. */
export const openIn = (bills: Bill[], month: string): Due[] =>
  bills
    .flatMap((bill) =>
      dueDates(bill, month)
        .filter((date) => !markOf(bill, date))
        .map((date) => ({ bill, date })),
    )
    .sort(byDate);

/** What was skipped in a month. */
export const skippedIn = (bills: Bill[], month: string): Due[] =>
  bills
    .flatMap((bill) =>
      bill.bill_marks
        .filter(
          ({ due_on: date, payment }) => !payment && monthOf(date) === month,
        )
        .map(({ due_on: date }) => ({ bill, date })),
    )
    .sort(byDate);

export const isInvestment = ({ category_id: category }: Bill) =>
  category === null;

/** Investments are left out while the person has that option turned off. */
export const shownBills = (bills: Bill[], investing: boolean) =>
  investing ? bills : bills.filter((bill) => !isInvestment(bill));

/** Everything that was paid, by the id of its ledger entry. */
export const paymentsOf = (bills: Bill[]) =>
  new Map(
    bills.flatMap((bill) =>
      bill.bill_marks.flatMap(({ due_on: date, payment }) => {
        if (!payment) return [];

        const { entryId, date: paidOn, amount } = payment;
        const paid: Paid = { bill, date, entryId, paidOn, amount };

        return [[entryId, paid] as const];
      }),
    ),
  );

/** Everything due by today that waits for a decision, from this month and the two before it. */
export const waitingNow = (bills: Bill[], today: string) =>
  [-2, -1, 0]
    .flatMap((by) => openIn(bills, shiftMonth(monthOf(today), by)))
    .filter(({ date }) => date <= today);

/** The first undecided due date on or after a day. */
export function nextDue(bill: Bill, from: string) {
  const start = from > bill.starts_on ? from : bill.starts_on;

  for (let by = 0; by <= 24; by++) {
    const next = openIn([bill], shiftMonth(monthOf(start), by)).find(
      ({ date }) => date >= start,
    );

    if (next) return next.date;
  }

  return null;
}

type Spending = LedgerEntry & { merchant: string; amount_minor: number };

export type Suggestion = {
  key: string;
  name: string;
  amount: number;
  categoryId: string;
  every: Every;
  last: string;
  next: string;
};

const TIMES = 3; // how many regular payments in a row make a pattern

// How far apart two payments may be, and how late the next one may be before it has probably stopped.
const RHYTHMS = [
  { every: 'week', min: 6, max: 8, late: 4 },
  { every: 'month', min: 26, max: 35, late: 10 },
] as const;

const isSimilar = (a: number, b: number) =>
  Math.max(a, b) * 10 <= Math.min(a, b) * 11;

/**
 * Places that were paid about the same amount at regular times, and are not expected yet.
 * Shopping at one shop every week does not count unless the amounts are nearly equal too.
 */
export function suggestBills(
  entries: Spending[],
  bills: Bill[],
  declined: string[],
  today: string,
): Suggestion[] {
  const known = new Set([
    ...bills.map(({ name }) => placeKey(name)),
    ...declined,
  ]);
  const places = new Map<string, Spending[]>();
  const newestFirst = entries
    .filter(({ kind, currency }) => kind === 'expense' && currency === 'EUR')
    .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date));

  for (const entry of newestFirst) {
    const key = placeKey(entry.merchant);

    if (!known.has(key)) places.set(key, [...(places.get(key) ?? []), entry]);
  }

  return [...places].flatMap(([key, all]) => {
    const [latest] = all;
    const amount = 0 - latest.amount_minor;
    const similar = all
      .filter(
        (entry) => amount > 0 && isSimilar(amount, 0 - entry.amount_minor),
      )
      .slice(0, TIMES);
    const gaps = similar
      .slice(1)
      .map((entry, index) =>
        daysBetween(entry.purchase_date, similar[index].purchase_date),
      );
    const rhythm = RHYTHMS.find(({ min, max }) =>
      gaps.every((gap) => gap >= min && gap <= max),
    );
    const [largest] = [...latest.transaction_allocations].sort(
      (a, b) => a.amount_minor - b.amount_minor,
    );

    if (similar.length < TIMES || !rhythm || !largest) return [];

    const last = latest.purchase_date;
    const next = [0, 1]
      .flatMap((by) =>
        dueDates(
          { every: rhythm.every, starts_on: last },
          shiftMonth(monthOf(last), by),
        ),
      )
      .find((date) => date > last);

    if (!next || daysBetween(next, today) > rhythm.late) return [];

    return [
      {
        key,
        name: latest.merchant,
        amount,
        categoryId: largest.category_id,
        every: rhythm.every,
        last,
        next,
      },
    ];
  });
}
