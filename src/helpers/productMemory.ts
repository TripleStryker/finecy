import { storage } from '@/lib/storage';

export type RememberedProduct = {
  category: string;
  subcategory?: string;
  always?: boolean;
};

const STORAGE_KEY = 'rememberedProducts';

// Spaces, capital letters and punctuation are read differently on each scan
const getKey = (title: string) =>
  title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const getAll = () =>
  storage.getObject<Record<string, RememberedProduct>>(STORAGE_KEY) || {};

export const getRememberedProduct = (
  title?: string,
): RememberedProduct | undefined => getAll()[getKey(title || '')];

export const rememberProduct = (
  title: string | undefined,
  product: RememberedProduct,
) => {
  const key = getKey(title || '');

  if (key) {
    storage.set(STORAGE_KEY, { ...getAll(), [key]: product });
  }
};

export const renameRememberedSubcategory = (
  category: string,
  from: string | undefined,
  to: string,
) => {
  const products = Object.entries(getAll()).map(([key, product]) => [
    key,
    product.category === category && product.subcategory === from
      ? { ...product, subcategory: to }
      : product,
  ]);

  storage.set(STORAGE_KEY, Object.fromEntries(products));
};
