import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { useState } from 'react';
import { TextInput } from 'react-native';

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
  const theme = useTheme();
  const styles = useStyles();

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
        placeholderTextColor={theme.muted}
        onChangeText={setName}
        onSubmitEditing={submit}
      />
      {!!problem && <BodyText style={styles.problem}>{problem}</BodyText>}
      <Button
        text={busy ? 'Saving' : action}
        disabled={!name.trim() || busy}
        style={{ marginTop: 16 }}
        onPress={submit}
      />
    </Sheet>
  );
}

const useStyles = themed((theme) => ({
  title: { fontSize: 18, fontFamily: Fonts.Inter600 },
  input: {
    height: 52,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.field,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: theme.text,
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  problem: { color: theme.problem, fontSize: 15, marginTop: 10 },
}));
