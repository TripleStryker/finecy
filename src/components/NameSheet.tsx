import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

type NameSheetProps = {
  title: string;
  initial?: string;
  action: string;
  onSubmit: (name: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks for one name. Stays open and explains if saving it fails. */
export default function NameSheet({
  title,
  initial = '',
  action,
  onSubmit,
  onClose,
}: NameSheetProps) {
  const [name, setName] = useState(initial);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy || !name.trim()) return;

    setBusy(true);
    setProblem('');

    try {
      await onSubmit(name.trim());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Please try again.');
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose}>
      <BodyText style={styles.title}>{title}</BodyText>
      <TextInput
        style={styles.input}
        value={name}
        autoFocus
        maxLength={40}
        accessibilityLabel="Category name"
        placeholder="For example Pets"
        placeholderTextColor="#9BA2AA"
        onChangeText={setName}
        onSubmitEditing={submit}
      />
      {!!problem && <BodyText style={styles.problem}>{problem}</BodyText>}
      <Button
        text={busy ? 'Saving' : action}
        style={{ marginTop: 16, opacity: name.trim() && !busy ? 1 : 0.4 }}
        onPress={submit}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { color: 'white', fontSize: 17, fontFamily: Fonts.Inter700 },
  input: {
    height: 50,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#4B535B',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: 'white',
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  problem: { color: '#FEC84B', fontSize: 15, marginTop: 10 },
});
