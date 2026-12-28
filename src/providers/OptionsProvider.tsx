import { storage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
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

export type Options = {
  /** Records money put into investments. */
  investing: boolean;
  /** Shows what is safe to spend this week. */
  weekly_amount: boolean;
};

type OptionsData = Options & {
  setOption: (option: keyof Options, value: boolean) => Promise<void>;
};

const OFF: Options = { investing: false, weekly_amount: false };

const OptionsContext = createContext<OptionsData>({
  ...OFF,
  setOption: async () => {},
});

const cacheKey = (userId: string) => `options:${userId}`;

/** Parts of the app that are off until the person turns them on. The choice belongs to the account. */
export default function OptionsProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';

  const [options, setOptions] = useState<Options>(
    () => storage.getObject<Options>(cacheKey(userId)) ?? OFF,
  );

  const keep = useCallback(
    ({ investing, weekly_amount }: Options) => {
      storage.set(cacheKey(userId), { investing, weekly_amount });
      setOptions({ investing, weekly_amount });
    },
    [userId],
  );

  useEffect(() => {
    supabase
      .from('profiles')
      .select('investing, weekly_amount')
      .eq('id', userId)
      .single()
      .then(({ data }) => data && keep(data));
  }, [userId, keep]);

  const value = useMemo(
    () => ({
      ...options,
      setOption: async (option: keyof Options, on: boolean) => {
        const next = { ...options, [option]: on };
        const { error } = await supabase
          .from('profiles')
          .update(next)
          .eq('id', userId);

        if (error) throw new Error('Check your connection and try again.');

        keep(next);
      },
    }),
    [options, userId, keep],
  );

  return (
    <OptionsContext.Provider value={value}>{children}</OptionsContext.Provider>
  );
}

export const useOptions = () => useContext(OptionsContext);
