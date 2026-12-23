import type { Extraction } from '../../supabase/functions/scan-receipt/extraction.ts';
import type { MemoryQuestion } from './categoryMemory.ts';
import { allocate, formatAmount, parseAmount } from './money.ts';

export type DraftItem = {
  key: string;
  title: string;
  originalTitle: string | null;
  quantity: string | null;
  unit: string | null;
  unitPrice: string | null;
  discount: string | null;
  amount: string; // as typed; empty while unknown
  categoryId: string; // empty until chosen
  omitted: boolean;
  scannedCategoryId?: string; // what the scanner chose
  startCategoryId?: string; // what was shown first; a different choice is a correction
  question?: MemoryQuestion;
  forget?: string; // a remembered item the person declined
};

export type ReceiptDraft = {
  id: string;
  version: number; // 0 until the first save
  scanId: string | null;
  merchant: string;
  date: string | null; // YYYY-MM-DD, null while unknown
  time: string | null;
  currency: string;
  total: string;
  note: string;
  items: DraftItem[];
  placeQuestion?: MemoryQuestion & { categoryId: string };
  forgetPlace?: string;
};

export const newItem = (
  key: string,
  values: Partial<DraftItem> = {},
): DraftItem => ({
  key,
  title: '',
  originalTitle: null,
  quantity: null,
  unit: null,
  unitPrice: null,
  discount: null,
  amount: '',
  categoryId: '',
  omitted: false,
  ...values,
});

export const emptyDraft = (id: string): ReceiptDraft => ({
  id,
  version: 0,
  scanId: null,
  merchant: '',
  date: null,
  time: null,
  currency: 'EUR',
  total: '',
  note: '',
  items: [newItem('0')],
});

/** Spending typed by hand is a receipt with one item, so it can be opened and split up later. */
export const simpleDraft = (
  id: string,
  spending: { name: string; date: string; amount: number; categoryId: string },
): ReceiptDraft => ({
  ...emptyDraft(id),
  merchant: spending.name,
  date: spending.date,
  total: formatAmount(spending.amount),
  items: [
    newItem('0', {
      title: spending.name,
      amount: formatAmount(spending.amount),
      categoryId: spending.categoryId,
    }),
  ],
});

const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0);

export function draftFromScan(id: string, scan: Extraction): ReceiptDraft {
  const currency = scan.currency ?? '';
  const read = (text: string | null) =>
    text === null ? null : parseAmount(text, currency);
  const show = (minor: number | null) =>
    minor === null ? '' : formatAmount(minor, currency);

  let amounts = scan.items.map((item) => read(item.net_amount));
  const total = read(scan.total);
  const discount = Math.abs(read(scan.receipt_discount) ?? 0);
  const rounding = read(scan.cash_rounding) ?? 0;
  let addRounding = false;
  let shared: number[] = []; // each item's part of a discount on the whole receipt

  if (total !== null && amounts.every((amount) => amount !== null)) {
    const missing = total - sum(amounts as number[]);

    // A printed discount or rounding is used only when it explains the difference exactly.
    // Anything else stays visible for the person to correct.
    if (missing !== 0) {
      const shares = scan.items.map((item, index) =>
        item.category === 'deposits' ? 0 : Math.max(0, amounts[index] ?? 0),
      );
      const canShare = discount > 0 && sum(shares) >= discount;
      const explains = (minor: number) => missing === minor;

      addRounding =
        rounding !== 0 &&
        (explains(rounding) || (canShare && explains(rounding - discount)));

      if (canShare && explains(addRounding ? rounding - discount : -discount)) {
        const parts = allocate(discount, shares);

        shared = parts;
        amounts = amounts.map((amount, index) => (amount ?? 0) - parts[index]);
      }
    }
  }

  const items = scan.items.map((item, index) =>
    newItem(String(index), {
      title: item.title ?? '',
      originalTitle: item.title,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unit_price,
      // Kept with the item, so its normal price can still be told from what was paid.
      discount: shared[index]
        ? show(Math.abs(read(item.discount) ?? 0) + shared[index])
        : item.discount,
      amount: show(amounts[index]),
      categoryId: item.category,
      scannedCategoryId: item.category,
      startCategoryId: item.category,
    }),
  );

  if (addRounding) {
    items.push(
      newItem('rounding', {
        title: 'Cash rounding',
        amount: show(rounding),
        categoryId: 'adjustment',
      }),
    );
  }

  return {
    ...emptyDraft(id),
    scanId: id,
    merchant: scan.merchant ?? '',
    date: scan.purchase_date,
    time: scan.purchase_time,
    currency,
    total: show(total),
    items: items.length > 0 ? items : [newItem('0')],
  };
}

export type Review = {
  total: number | null;
  itemsTotal: number | null; // null while an amount is missing or invalid
  difference: number | null; // printed total minus items; must be 0 to save
  problems: string[];
};

export function reviewDraft(draft: ReceiptDraft): Review {
  const kept = draft.items.filter((item) => !item.omitted);
  const amounts = kept.map((item) => parseAmount(item.amount, draft.currency));
  const total = parseAmount(draft.total, draft.currency);
  const itemsTotal = amounts.some((amount) => amount === null)
    ? null
    : sum(amounts as number[]);
  const difference =
    total === null || itemsTotal === null ? null : total - itemsTotal;
  const problems: string[] = [];

  if (!draft.merchant.trim()) problems.push('Enter the store name');
  if (!draft.date) problems.push('Choose the purchase date');
  if (!/^[A-Z]{3}$/.test(draft.currency)) {
    problems.push('Enter the currency, for example EUR');
  }
  if (total === null) problems.push('Enter the receipt total');
  if (kept.length === 0) problems.push('Add at least one item');
  if (kept.some((item) => !item.title.trim())) {
    problems.push('Give every item a name');
  }
  if (kept.some((item) => !item.categoryId)) {
    problems.push('Choose a category for every item');
  }
  if (kept.length > 0 && itemsTotal === null) {
    problems.push('Check the item amounts');
  }

  return { total, itemsTotal, difference, problems };
}

/** The request for the save_receipt database function, or null if the draft is not ready. */
export function savePayload(draft: ReceiptDraft) {
  const { total, difference, problems } = reviewDraft(draft);

  if (problems.length > 0 || difference !== 0 || total === null) return null;

  return {
    id: draft.id,
    version: draft.version,
    scan_id: draft.scanId,
    merchant: draft.merchant.trim(),
    purchase_date: draft.date,
    purchase_time: draft.time,
    currency: draft.currency,
    total_minor: total,
    note: draft.note,
    items: draft.items.map((item) => ({
      title: item.title.trim() || 'Removed item',
      original_title: item.originalTitle,
      quantity: item.quantity,
      unit: item.unit,
      unit_price: item.unitPrice,
      discount_minor:
        item.discount === null
          ? null
          : parseAmount(item.discount, draft.currency),
      amount_minor: parseAmount(item.amount, draft.currency) ?? 0,
      category_id: item.categoryId || 'other', // only a removed item can lack one
      omitted: item.omitted,
    })),
  };
}
