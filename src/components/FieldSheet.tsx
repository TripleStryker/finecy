import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { useState, type PropsWithChildren } from 'react';
import { TextInput } from 'react-native';

type FieldSheetProps = {
  title: string;
  /** What the field is for, read out by screen readers. */
  label?: string;
  placeholder?: string;
  numeric?: boolean;
  initial?: string;
  action: string;
  onSubmit: (value: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks for one name or amount. Stays open and explains if saving it fails. */
export default function FieldSheet({
  title,
  label = 'Category name',
  placeholder = 'For example Pets',
  numeric = false,
  initial = '',
  action,
  onSubmit,
  onClose,
  children,
}: PropsWithChildren<FieldSheetProps>) {
  const theme = useTheme();
  const styles = useStyles();

  const [value, setValue] = useState(initial);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy || !value.trim()) return;

    setBusy(true);
    setProblem('');

    try {
      await onSubmit(value.trim());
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
        value={value}
        autoFocus
        maxLength={40}
        accessibilityLabel={label}
        placeholder={placeholder}
        keyboardType={numeric ? 'numeric' : 'default'}
        placeholderTextColor={theme.muted}
        onChangeText={(text) => {
          setValue(text);
          setProblem('');
        }}
        onSubmitEditing={submit}
      />
      {!!problem && <BodyText style={styles.problem}>{problem}</BodyText>}
      <Button
        text={busy ? 'Saving' : action}
        disabled={!value.trim() || busy}
        style={{ marginTop: 16 }}
        onPress={submit}
      />
      {children}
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
