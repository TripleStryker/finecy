import { Toast } from 'toastify-react-native';

/**
 * Says that something worked, at the bottom of the screen. It covers no controls at the top and
 * lets the person carry on. Problems stay at the top, over everything.
 */
export const sayDone = (
  text1: string,
  text2?: string,
  type: 'success' | 'warn' = 'success',
) => Toast.show({ type, text1, text2, position: 'bottom', useModal: false });
