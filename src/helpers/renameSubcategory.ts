import { renameRememberedSubcategory } from '@/helpers/productMemory';
import { storage } from '@/lib/storage';

// Changes the name in the user's list and in the remembered products
export default function renameSubcategory(
  category: string,
  from: string | undefined,
  to: string,
) {
  const subcategories =
    storage.getObject<Record<string, string[]>>('subcategories') || {};

  const names = (subcategories[category] || []).map((name) =>
    name === from ? to : name,
  );

  storage.set('subcategories', {
    ...subcategories,
    [category]: [...new Set([...names, to])],
  });

  renameRememberedSubcategory(category, from, to);
}
