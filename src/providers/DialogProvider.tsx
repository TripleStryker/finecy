import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from 'react';

type Dialog = {
  title: string;
  message: string;
  /** The first one is what most people want. Closing the dialog another way does nothing. */
  actions: { text: string; onPress?: () => void }[];
};

const DialogContext = createContext<(dialog: Dialog) => void>(() => {});

/** Shows questions in the app's own look instead of the phone's plain box. */
export default function DialogProvider({ children }: PropsWithChildren) {
  const styles = useStyles();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  return (
    <DialogContext.Provider value={setDialog}>
      {children}

      {dialog && (
        <Sheet onClose={() => setDialog(null)}>
          <BodyText style={styles.title}>{dialog.title}</BodyText>
          <BodyText style={styles.message}>{dialog.message}</BodyText>

          {dialog.actions.map(({ text, onPress }, index) => (
            <Button
              key={text}
              text={text}
              kind={index === 0 ? 'gold' : 'outline'}
              style={{ marginTop: index === 0 ? 20 : 10 }}
              onPress={() => {
                setDialog(null);
                onPress?.();
              }}
            />
          ))}
        </Sheet>
      )}
    </DialogContext.Provider>
  );
}

/** Returns a function that asks the person something. */
export const useDialog = () => useContext(DialogContext);

const useStyles = themed((theme) => ({
  title: { fontSize: 19, fontFamily: Fonts.Inter600 },
  message: { color: theme.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
}));
