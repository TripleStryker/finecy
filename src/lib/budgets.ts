import { BUILT_IN } from './categoryIndex.ts';
import { isSpending, monthOf, type LedgerEntry } from './monthSummary.ts';

export type BudgetRow = {
  category_id: string | null;
  from_month: string;
  amount_minor: number | null;
};

/** The budget per category id. The key null is the budget for all spending. */
export type Budgets = Map<string | null, number>;

/** Deposits come back and adjustments only correct a total, so neither can be planned. */
export const canHaveBudget = (categoryId: string) =>
  !['deposits', 'adjustment'].includes(categoryId);

/** A budget holds until a later one replaces it, so changing it leaves earlier months as they were. */
export function budgetsIn(rows: BudgetRow[], month: string): Budgets {
  const budgets: Budgets = new Map();
  const oldestFirst = rows
    .filter((row) => monthOf(row.from_month) <= month)
    .sort((a, b) => a.from_month.localeCompare(b.from_month));

  for (const { category_id: id, amount_minor: amount } of oldestFirst) {
    if (amount === null) budgets.delete(id);
    else budgets.set(id, amount);
  }

  return budgets;
}

/** What was spent on a category in a month, including its subcategories. */
export function spentOn(
  entries: LedgerEntry[],
  month: string,
  categoryId: string,
  categories = BUILT_IN,
) {
  return entries
    .filter(
      (entry) =>
        isSpending(entry) &&
        entry.currency === 'EUR' &&
        monthOf(entry.purchase_date) === month,
    )
    .flatMap((entry) => entry.transaction_allocations)
    .filter(
      ({ category_id: id }) =>
        id === categoryId || categories.main(id) === categoryId,
    )
    .reduce((sum, { amount_minor: amount }) => sum - amount, 0);
}
