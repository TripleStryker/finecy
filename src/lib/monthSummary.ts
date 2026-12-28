import { BUILT_IN } from './categoryIndex.ts';

export type LedgerEntry = {
  kind: string;
  currency: string;
  purchase_date: string;
  transaction_allocations: { category_id: string; amount_minor: number }[];
};

export type CategoryTotal = {
  categoryId: string;
  spent: number;
  refunds: { amount: number; date: string }[];
};

/** Income is money coming in, and an investment is still the person's money. Neither is spending. */
export const isSpending = ({ kind }: { kind: string }) =>
  kind === 'expense' || kind === 'refund';

export const monthOf = (date: string) => date.slice(0, 7);

export function shiftMonth(month: string, by: number) {
  const [year, number] = month.split('-').map(Number);
  const index = year * 12 + (number - 1) + by;

  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Totals per main category; subcategories are included in theirs. Spending counts in the month printed on the receipt. Other currencies are left out, not relabelled. */
export function summarizeMonth(
  entries: LedgerEntry[],
  month: string,
  categories = BUILT_IN,
) {
  const inMonth = entries.filter(
    (entry) => isSpending(entry) && monthOf(entry.purchase_date) === month,
  );
  const euro = inMonth.filter((entry) => entry.currency === 'EUR');
  const totals = new Map<string, CategoryTotal>();

  for (const entry of euro) {
    for (const part of entry.transaction_allocations) {
      const categoryId = categories.main(part.category_id);
      const current = totals.get(categoryId) ?? {
        categoryId,
        spent: 0,
        refunds: [],
      };

      totals.set(categoryId, {
        ...current,
        spent: current.spent - part.amount_minor,
        refunds:
          part.amount_minor > 0
            ? [
                ...current.refunds,
                { amount: part.amount_minor, date: entry.purchase_date },
              ]
            : current.refunds,
      });
    }
  }

  const rows = [...totals.values()].sort((a, b) => b.spent - a.spent);

  return {
    categories: rows,
    spent: rows.reduce((sum, category) => sum + category.spent, 0),
    otherCurrencies: inMonth.length - euro.length,
  };
}

/** Money that came in during a month. Refunds are not income; they lower the spending instead. */
export function incomeIn<T extends LedgerEntry & { amount_minor: number }>(
  entries: T[],
  month: string,
) {
  const income = entries.filter(
    (entry) =>
      entry.kind === 'income' &&
      entry.currency === 'EUR' &&
      monthOf(entry.purchase_date) === month,
  );

  return {
    entries: income,
    total: income.reduce((sum, entry) => sum + entry.amount_minor, 0),
  };
}

/** Money put into investments in a month, less what was taken out. */
export function investedIn(
  entries: (LedgerEntry & { amount_minor: number })[],
  month: string,
) {
  const investments = entries.filter(
    (entry) =>
      entry.kind === 'investment' && monthOf(entry.purchase_date) === month,
  );

  return {
    count: investments.length,
    total: investments.reduce((sum, entry) => sum - entry.amount_minor, 0),
  };
}
