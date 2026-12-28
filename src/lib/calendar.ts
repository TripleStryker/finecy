import { BUILT_IN } from './categoryIndex.ts';
import { isSpending, monthOf, type LedgerEntry } from './monthSummary.ts';

export type CalendarDay<T> = {
  spent: number;
  income: number;
  /** Put into investments, less what was taken out. Null on a day without any. */
  invested: number | null;
  /** `amount` is the part that belongs to the chosen category, or the whole entry. */
  entries: { entry: T; amount: number }[];
};

/** The month in weeks that start on Monday. Null fills the days of the months around it. */
export function weeksOf(month: string) {
  const [year, number] = month.split('-').map(Number);
  const before = (new Date(year, number - 1, 1).getDay() + 6) % 7;
  const length = new Date(year, number, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(before).fill(null),
    ...Array.from(
      { length },
      (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
    ),
  ];

  while (cells.length % 7 > 0) cells.push(null);

  return Array.from({ length: cells.length / 7 }, (_, week) =>
    cells.slice(week * 7, week * 7 + 7),
  );
}

/** Spending, income and investments in euros per date. With a category, only that category's spending. */
export function daysIn<T extends LedgerEntry & { amount_minor: number }>(
  entries: T[],
  month: string,
  categoryId: string | null = null,
  categories = BUILT_IN,
) {
  const days = new Map<string, CalendarDay<T>>();

  for (const entry of entries) {
    const { purchase_date: date } = entry;
    const isIncome = entry.kind === 'income';
    const isInvestment = entry.kind === 'investment';

    if (
      entry.currency !== 'EUR' ||
      monthOf(date) !== month ||
      (categoryId && !isSpending(entry))
    )
      continue;

    const parts = entry.transaction_allocations.filter(
      ({ category_id: id }) =>
        id === categoryId || categories.main(id) === categoryId,
    );

    if (categoryId && parts.length === 0) continue;

    const amount = isIncome
      ? entry.amount_minor
      : categoryId
        ? parts.reduce((sum, part) => sum - part.amount_minor, 0)
        : 0 - entry.amount_minor;
    const day = days.get(date) ?? {
      spent: 0,
      income: 0,
      invested: null,
      entries: [],
    };

    days.set(date, {
      spent: day.spent + (isSpending(entry) ? amount : 0),
      income: day.income + (isIncome ? amount : 0),
      invested: isInvestment ? (day.invested ?? 0) + amount : day.invested,
      entries: [...day.entries, { entry, amount }],
    });
  }

  return days;
}

export const SHADES = 3;

/**
 * A shade from 1 to 3 for each day with spending. Days are compared by rank, not by amount,
 * so paying the rent does not make every other day look the same.
 */
export function shadesOf(days: Map<string, { spent: number }>) {
  const spending = [...days].filter(([, { spent }]) => spent > 0);

  return new Map(
    spending.map(([date, { spent }]) => {
      const cheaper = spending.filter(([, day]) => day.spent < spent).length;

      return [date, 1 + Math.floor((cheaper / spending.length) * SHADES)];
    }),
  );
}

/** Whole euros, short enough for a small square. The exact amount is shown when the day is opened. */
export function shortAmount(minor: number) {
  if (minor > 0 && minor < 100) return '<€1';

  const euros = Math.round(Math.abs(minor) / 100);

  return `${minor < 0 && euros > 0 ? '-' : ''}€${euros}`;
}

/** How many days so far had no spending. Days that have not come yet are not counted. */
export const daysWithoutSpending = (
  days: Map<string, { spent: number }>,
  month: string,
  today: string,
) =>
  weeksOf(month)
    .flat()
    .filter(
      (date) => date && date <= today && (days.get(date)?.spent ?? 0) <= 0,
    ).length;
