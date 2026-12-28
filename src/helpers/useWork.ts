import { sayDone } from '@/helpers/notify';
import { useState } from 'react';
import { Toast } from 'toastify-react-native';

/**
 * Runs one request at a time. The work returns a message when it is done, or null when there is
 * nothing to say yet. `busy` is what to show meanwhile.
 */
export function useWork(onDone: () => void, initial = '') {
  const [busy, setBusy] = useState(initial);

  const run = async (label: string, work: () => Promise<string | null>) => {
    if (busy) return;

    setBusy(label);

    try {
      const done = await work();

      if (done) {
        sayDone(done);
        onDone();
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'That did not work',
        text2: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setBusy('');
    }
  };

  return { busy, setBusy, run };
}
