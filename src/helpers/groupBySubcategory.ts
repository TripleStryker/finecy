import type { Item } from '@/types/Invoice';

export const NO_SUBCATEGORY = 'No subcategory';

export const getSum = (items: Item[]) =>
  items.reduce((acc, item) => acc + (item.total_price || 0), 0);

// Returns the subcategories with their products, highest sum first
export default function groupBySubcategory(items: Item[]) {
  const groups = items.reduce(
    (acc, item) => {
      const subcategory = item.subcategory || NO_SUBCATEGORY;

      acc[subcategory] = [...(acc[subcategory] || []), item];

      return acc;
    },
    {} as Record<string, Item[]>,
  );

  return Object.entries(groups).sort((a, b) => getSum(b[1]) - getSum(a[1]));
}
