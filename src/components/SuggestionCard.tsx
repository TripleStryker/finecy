import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDate } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { describeEvery, type Suggestion } from '@/lib/bills';
import { saveBill } from '@/lib/billStore';
import { formatMoney } from '@/lib/money';
import { newId } from '@/lib/receipts';
import { useState } from 'react';
import { View } from 'react-native';

type SuggestionCardProps = {
  suggestion: Suggestion;
  onAccepted: () => void;
  onDeclined: () => void;
};

/** Offers to expect a payment that looks regular. */
export default function SuggestionCard({
  suggestion: { name, amount, categoryId, every, last, next },
  onAccepted,
  onDeclined,
}: SuggestionCardProps) {
  const styles = useStyles();
  const [id] = useState(newId);
  const { busy, run } = useWork(onAccepted);

  const accept = () =>
    run('Saving', async () => {
      await saveBill({
        id,
        name,
        amount_minor: amount,
        category_id: categoryId,
        every,
        starts_on: next,
      });

      return `${name} is expected from now on`;
    });

  return (
    <View style={styles.card}>
      <BodyText style={styles.title}>{name} looks regular</BodyText>
      <BodyText style={styles.text}>
        You paid about {formatMoney(amount, 'EUR')}{' '}
        {describeEvery(every).toLowerCase()}, last on {formatDate(last)}. Expect
        it in your calendar from {formatDate(next)}?
      </BodyText>
      <View style={styles.buttons}>
        <Button
          text="Yes, expect it"
          style={styles.button}
          disabled={!!busy}
          onPress={accept}
        />
        <Button
          text="No"
          kind="outline"
          style={styles.button}
          disabled={!!busy}
          onPress={onDeclined}
        />
      </View>
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    marginTop: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  title: { fontSize: 17, fontFamily: Fonts.Inter600 },
  text: { color: theme.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  button: { flex: 1, width: 'auto', height: 48, paddingHorizontal: 8 },
}));
