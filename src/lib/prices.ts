import { parseAmount } from './money.ts';
import type { DraftItem } from './receiptDraft.ts';
import { placeKey } from './spending.ts';

/** An item as a receipt shows it. Amounts are in minor units, the other numbers as printed. */
export type PricedItem = {
  title: string;
  original_title: string | null;
  quantity: number | null;
  unit: string | null;
  unit_price: number | null;
  discount_minor: number | null;
  amount_minor: number;
  category_id: string;
  omitted: boolean;
};

export type PricedPurchase = {
  kind: string;
  currency: string;
  purchase_date: string;
  merchant: string;
  receipts: { id: string; receipt_items: PricedItem[] } | null;
};

/** An item that is still being checked, in the same form as a saved one. */
export const pricedItem = (
  item: DraftItem,
  amount: number,
  currency: string,
): PricedItem => ({
  title: item.title,
  original_title: item.originalTitle,
  quantity: item.quantity === null ? null : Number(item.quantity),
  unit: item.unit,
  unit_price: item.unitPrice === null ? null : Number(item.unitPrice),
  discount_minor: item.discount ? parseAmount(item.discount, currency) : null,
  amount_minor: amount,
  category_id: item.categoryId,
  omitted: item.omitted,
});

/** What one product cost at one shop on one day, before any discount. */
export type SeenPrice = {
  product: string; // the same only for the same product, size, unit, shop and currency
  title: string;
  merchant: string;
  unit: string; // empty for a price per piece
  price: number;
  currency: string;
  date: string;
  receiptId: string;
};

export type PriceChange = { before: SeenPrice; now: SeenPrice };

const PIECES = ['', 'tk', 'pcs', 'pc', 'st', 'kpl', 'gab', 'vnt'];
const LOOSE = ['fruit', 'vegetables', 'meat', 'fish'];
const NOT_PRODUCTS = ['deposits', 'adjustment'];
const SIZE = /\d\s*(kg|g|l|ml|cl|dl|tk|pcs)\b/i;

/** The printed name without case, accents and punctuation. The size stays: 100 g is not 200 g. */
export const productKey = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[.,](?=\d)/g, '$1_')
    .replace(/[!-/:-@[-^`{-~]/g, ' ')
    .replace(/(\d)\s+(kg|g|l|ml|cl|dl|tk|pcs)\b/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The normal price of one piece or one kilo, or null when the receipt leaves any doubt.
 * A missing hint is better than a wrong one.
 */
export function normalPrice(item: PricedItem) {
  const { quantity, amount_minor: amount } = item;
  const discount = Math.abs(item.discount_minor ?? 0);
  const full = amount + discount;
  const printed = item.unit?.trim().toLowerCase().replace(/\.$/, '') ?? '';
  const unit = PIECES.includes(printed) ? '' : printed;
  const each = item.unit_price === null ? null : item.unit_price * 100;

  if (item.omitted || amount <= 0 || NOT_PRODUCTS.includes(item.category_id))
    return null;

  if (quantity === null || quantity === 1) {
    if (each !== null && Math.abs(each - full) > 1) return null;

    // Without its weight, a loose product has no price that can be compared.
    const isLoose =
      quantity === null &&
      LOOSE.includes(item.category_id) &&
      !SIZE.test(item.original_title ?? item.title);

    return isLoose || (quantity === null && unit)
      ? null
      : { unit, price: full };
  }

  if (quantity <= 0) return null;

  const isWhole = Number.isInteger(quantity);

  if (!isWhole && !unit) return null;

  if (each !== null && Math.abs(quantity * each - full) <= 1)
    return { unit, price: Math.round(each) };

  // Either no price per piece is printed, or it is the one after the discount.
  const agrees = each === null || Math.abs(quantity * each - amount) <= 1;

  return agrees && isWhole && !unit && full % quantity === 0
    ? { unit, price: full / quantity }
    : null;
}

/** The prices on one receipt. A product printed with two different prices is left out. */
export function pricesOn(
  {
    currency,
    purchase_date: date,
    merchant,
  }: Omit<PricedPurchase, 'receipts' | 'kind'>,
  receiptId: string,
  items: PricedItem[],
) {
  const found = new Map<string, SeenPrice | null>();

  for (const item of items) {
    const printed = item.original_title ?? item.title;
    const name = productKey(printed);
    const normal = normalPrice(item);

    // Spending typed by hand is named after its place, not after a product.
    if (
      !normal ||
      !/[a-z\u0400-\u04ff]{3}/.test(name) ||
      (!item.original_title && placeKey(item.title) === placeKey(merchant))
    )
      continue;

    const product = [placeKey(merchant), currency, normal.unit, name].join('|');
    const other = found.get(product);

    found.set(
      product,
      other === null || (other && other.price !== normal.price)
        ? null
        : {
            ...normal,
            product,
            title: item.title,
            merchant,
            currency,
            date,
            receiptId,
          },
    );
  }

  return [...found.values()].filter((price) => price !== null);
}

/** A jump this large more likely means a misread receipt than a new price. */
const isBelievable = (before: number, now: number) =>
  now !== before && now * 2 <= before * 3 && before * 2 <= now * 3;

/** Every product's prices by day, oldest first. A day with two different prices is left out. */
export function priceHistory(purchases: PricedPurchase[]) {
  const history = new Map<string, SeenPrice[]>();
  const unclear = new Set<string>();
  const oldestFirst = [...purchases].sort((a, b) =>
    a.purchase_date.localeCompare(b.purchase_date),
  );

  for (const purchase of oldestFirst) {
    const { receipts: receipt } = purchase;

    if (!receipt) continue;

    for (const seen of pricesOn(purchase, receipt.id, receipt.receipt_items)) {
      const prices = history.get(seen.product) ?? [];
      const last = prices.at(-1);

      if (last?.date === seen.date) {
        if (last.price !== seen.price) unclear.add(seen.product + seen.date);
      } else history.set(seen.product, [...prices, seen]);
    }
  }

  return new Map(
    [...history].map(([product, prices]) => [
      product,
      prices.filter(({ date }) => !unclear.has(product + date)),
    ]),
  );
}

export type PriceHistory = ReturnType<typeof priceHistory>;

/** How a price differs from the last one seen on an earlier day at the same shop. */
export function changeOf(now: SeenPrice, history: PriceHistory) {
  const before = history
    .get(now.product)
    ?.findLast(
      ({ date, receiptId }) => date < now.date && receiptId !== now.receiptId,
    );

  return before && isBelievable(before.price, now.price)
    ? { before, now }
    : null;
}

/** All price changes seen in a month, newest first. */
export const priceChangesIn = (
  history: PriceHistory,
  month: string,
): PriceChange[] =>
  [...history.values()]
    .flat()
    .filter(({ date }) => date.startsWith(month))
    .flatMap((now) => changeOf(now, history) ?? [])
    .sort((a, b) => b.now.date.localeCompare(a.now.date));
