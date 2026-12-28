import { useScheme } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ToastManager from 'toastify-react-native';

const TAB_BAR = 68;

/** Where short messages appear, clear of the phone's status icons and the app's tabs. */
export default function Toasts() {
  const insets = useSafeAreaInsets();
  const scheme = useScheme();

  return (
    <ToastManager
      theme={scheme}
      topOffset={insets.top + 8}
      bottomOffset={insets.bottom + TAB_BAR + 12}
    />
  );
}
