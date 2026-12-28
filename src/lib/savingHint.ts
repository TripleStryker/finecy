import { BUILT_IN } from './categoryIndex.ts';
import { isSpending, monthOf, type LedgerEntry } from './monthSummary.ts';

/** Spending most people can cut without missing something they need. */
const EASY_TO_CUT = [
  'sweets',
  'snacks',
  'alcohol',
  'tobacco',
  'food_delivery',
  'eating_out',
];

/** The largest amount in a month that would be easy to reduce, or null if there is none. */
export function savingHint(
  entries: LedgerEntry[],
  month: string,
  categories = BUILT_IN,
) {
  const totals = new Map<string, number>();

  for (const entry of entries) {
    if (
      !isSpending(entry) ||
      entry.currency !== 'EUR' ||
      monthOf(entry.purchase_date) !== month
    )
      continue;

    for (const part of entry.transaction_allocations) {
      const id = [part.category_id, categories.main(part.category_id)].find(
        (candidate) => EASY_TO_CUT.includes(candidate),
      );

      if (id) totals.set(id, (totals.get(id) ?? 0) - part.amount_minor);
    }
  }

  const [largest] = [...totals].sort(([, a], [, b]) => b - a);

  return largest && largest[1] > 0
    ? { categoryId: largest[0], spent: largest[1] }
    : null;
}
