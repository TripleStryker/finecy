import type { CategoryGroup, Item } from '@/types/Invoice';

// Puts the product in another category or subcategory
export default function moveItem(
  groups: CategoryGroup[],
  item: Item,
  to: string,
  subcategory?: string,
) {
  const updated = { ...item, subcategory };

  const categories = groups.map((category) => ({
    ...category,
    items:
      category.name === to
        ? category.items.map((i) => (i === item ? updated : i))
        : category.items.filter((i) => i !== item),
  }));

  const target = categories.find((category) => category.name === to);

  if (!target) {
    categories.push({ name: to, items: [updated] });
  } else if (!target.items.includes(updated)) {
    target.items.push(updated);
  }

  return categories.filter((category) => category.items.length > 0);
}
