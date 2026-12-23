import type { PropsWithChildren } from 'react';
import { Modal, Pressable, StyleSheet } from 'react-native';

/** A panel over the screen. Tapping outside it, or going back, closes it. */
export default function Sheet({
  onClose,
  children,
}: PropsWithChildren<{ onClose: () => void }>) {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.panel}>{children}</Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#000000AA',
  },
  panel: { backgroundColor: '#1B2128', borderRadius: 16, padding: 16 },
});
