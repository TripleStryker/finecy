import { themed } from '@/constants/theme';
import type { PropsWithChildren } from 'react';
import { Modal, Pressable } from 'react-native';

/** A panel over the screen. Tapping outside it, or going back, closes it. */
export default function Sheet({
  onClose,
  children,
}: PropsWithChildren<{ onClose: () => void }>) {
  const styles = useStyles();

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.panel}>{children}</Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = themed((theme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: theme.backdrop,
  },
  panel: {
    backgroundColor: theme.surface,
    borderRadius: 24,
    padding: 20,
  },
}));
