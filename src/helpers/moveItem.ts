import type { CategoryGroup, Item } from '@/types/Invoice';

// Changes the product and puts it in the given category
export default function moveItem(
  groups: CategoryGroup[],
  item: Item,
  to: string,
  changes: Partial<Item>,
) {
  const updated = { ...item, ...changes };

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
