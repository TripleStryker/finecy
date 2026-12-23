import { placeKey } from './spending.ts';

export type ReceiptOrder = 'newest' | 'oldest' | 'shop';

export type ListedReceipt = {
  id: string;
  transactions: { merchant: string; purchase_date: string };
};

/** Every shop with its number of receipts, by name. "MAXIMA OÜ" and "Maxima" are one shop. */
export function shopsIn(receipts: ListedReceipt[]) {
  const shops = new Map<string, { key: string; name: string; count: number }>();

  for (const { transactions: entry } of receipts) {
    const key = placeKey(entry.merchant);
    const shop = shops.get(key) ?? { key, name: entry.merchant, count: 0 };

    shops.set(key, { ...shop, count: shop.count + 1 });
  }

  return [...shops.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Splits a list that is newest first into sections: one per date, or one per shop.
 * `title` is a calendar date or a shop name. A shop's receipts stay newest first.
 */
export function groupReceipts<T extends ListedReceipt>(
  receipts: T[],
  order: ReceiptOrder,
  shop: string | null = null,
) {
  const kept = shop
    ? receipts.filter(
        ({ transactions: entry }) => placeKey(entry.merchant) === shop,
      )
    : receipts;
  const sections = new Map<string, { title: string; data: T[] }>();

  for (const receipt of order === 'oldest' ? [...kept].reverse() : kept) {
    const { merchant, purchase_date: date } = receipt.transactions;
    const key = order === 'shop' ? placeKey(merchant) : date;
    const section = sections.get(key) ?? {
      title: order === 'shop' ? merchant : date,
      data: [],
    };

    section.data.push(receipt);
    sections.set(key, section);
  }

  return order === 'shop'
    ? [...sections]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, section]) => section)
    : [...sections.values()];
}
