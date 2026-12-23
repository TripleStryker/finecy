import { BUILT_IN, type CategoryIndex } from './categoryIndex.ts';
import { isSpending, monthOf } from './monthSummary.ts';

export type Purchase = {
  kind: string;
  currency: string;
  purchase_date: string;
  merchant: string;
  receipts: {
    id: string;
    receipt_items: {
      title: string;
      amount_minor: number;
      category_id: string;
      omitted: boolean;
    }[];
  } | null;
};

export type SpendingRow = {
  id: string;
  label: string;
  spent: number;
  count: number;
  refunds: { amount: number; date: string }[];
};

export type ReceiptPart = {
  id: string;
  merchant: string;
  date: string;
  spent: number;
};

/** Selects only the items of a main category that have no subcategory. */
const UNSORTED = '/unsorted';

const isSelected = (
  categories: CategoryIndex,
  selection: string,
  categoryId: string,
) =>
  selection.endsWith(UNSORTED)
    ? categoryId === selection.slice(0, -UNSORTED.length)
    : categoryId === selection || categories.main(categoryId) === selection;

export const selectionName = (
  selection: string,
  categories: CategoryIndex = BUILT_IN,
) =>
  selection.endsWith(UNSORTED)
    ? `${categories.name(selection.slice(0, -UNSORTED.length))}, not sorted`
    : categories.name(selection);

/** One place may be printed as "KEBABOOM OÜ" on one receipt and typed as "Kebaboom" on another. */
export const placeKey = (merchant: string) => {
  const name = merchant.toLowerCase().replace(/[.,"']/g, ' ');
  const words = name.split(/\s+/).filter(Boolean);
  const kept = words.filter(
    (word) => !['oü', 'as', 'uab', 'sia', 'ab', 'oy', 'oyj'].includes(word),
  );

  return (kept.length > 0 ? kept : words).join(' ');
};

const titleKey = (title: string) =>
  title.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Splits one category's spending in a month into subcategories, places and products.
 * Each list adds up to the same total, so nothing is counted twice or lost.
 */
export function spendingDetail(
  purchases: Purchase[],
  month: string,
  category: string,
  place?: string,
  categories: CategoryIndex = BUILT_IN,
) {
  const groups = new Map<string, SpendingRow>();
  const places = new Map<string, SpendingRow>();
  const products = new Map<string, SpendingRow>();
  const receipts = new Map<string, ReceiptPart>();
  let spent = 0;

  const newestFirst = [...purchases].sort((a, b) =>
    b.purchase_date.localeCompare(a.purchase_date),
  );

  for (const purchase of newestFirst) {
    const { receipts: receipt, merchant, purchase_date: date } = purchase;

    if (
      !receipt ||
      !isSpending(purchase) ||
      purchase.currency !== 'EUR' ||
      monthOf(date) !== month ||
      (place && placeKey(merchant) !== place)
    ) {
      continue;
    }

    for (const item of receipt.receipt_items) {
      if (item.omitted || !isSelected(categories, category, item.category_id))
        continue;

      const amount = item.amount_minor;
      const add = (
        rows: Map<string, SpendingRow>,
        key: string,
        label: string,
      ) => {
        const row = rows.get(key) ?? {
          id: key,
          label,
          spent: 0,
          count: 0,
          refunds: [],
        };

        row.spent += amount;
        row.count += 1;
        if (amount < 0) row.refunds.push({ amount: -amount, date });
        rows.set(key, row);
      };

      const isMain = item.category_id === category;

      add(
        groups,
        isMain ? category + UNSORTED : item.category_id,
        isMain ? 'Not sorted' : categories.name(item.category_id),
      );
      add(places, placeKey(merchant), merchant);
      add(products, titleKey(item.title), item.title);

      const part = receipts.get(receipt.id) ?? {
        id: receipt.id,
        merchant,
        date,
        spent: 0,
      };

      part.spent += amount;
      receipts.set(receipt.id, part);
      spent += amount;
    }
  }

  const sorted = (rows: Map<string, SpendingRow>) =>
    [...rows.values()].sort((a, b) => b.spent - a.spent);

  return {
    spent,
    groups: categories.all.some(({ parentId }) => parentId === category)
      ? sorted(groups)
      : [],
    places: sorted(places),
    products: sorted(products),
    receipts: [...receipts.values()],
  };
}
