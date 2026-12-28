import {
  indexCategories,
  type CategoryIndex,
  type OwnCategory,
} from '@/lib/categoryIndex';
import { listOwnCategories } from '@/lib/receipts';
import { storage } from '@/lib/storage';
import { useAuth } from '@/providers/AuthProvider';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

type CategoriesData = {
  categories: CategoryIndex;
  reload: () => Promise<void>;
};

const CategoriesContext = createContext<CategoriesData | null>(null);

const cacheKey = (userId: string) => `ownCategories:${userId}`;

export const dropCachedCategories = (userId: string) =>
  storage.delete(cacheKey(userId));

/** The built-in categories and the person's own. The last known list is used until a new one loads. */
export default function CategoriesProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const [own, setOwn] = useState<OwnCategory[]>(
    () =>
      storage.getObject<{ list: OwnCategory[] }>(cacheKey(userId))?.list ?? [],
  );

  const reload = useCallback(async () => {
    const list = await listOwnCategories();

    storage.set(cacheKey(userId), { list });
    setOwn(list);
  }, [userId]);

  useEffect(() => {
    reload().catch(() => console.warn('Own categories could not be loaded'));
  }, [reload]);

  const value = useMemo(
    () => ({ categories: indexCategories(own), reload }),
    [own, reload],
  );

  return (
    <CategoriesContext.Provider value={value}>
      {children}
    </CategoriesContext.Provider>
  );
}

export const useCategories = () => {
  const context = useContext(CategoriesContext);

  if (!context) {
    throw new Error('useCategories must be used within a CategoriesProvider');
  }

  return context;
};
