import BodyText from '@/components/BodyText';
import FieldSheet from '@/components/FieldSheet';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatMonth, toCalendarDate } from '@/helpers/dates';
import { saveBudget } from '@/lib/ledger';
import { formatAmount, parseAmount } from '@/lib/money';
import { monthOf } from '@/lib/monthSummary';
import { useCategories } from '@/providers/CategoriesProvider';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Toast } from 'toastify-react-native';

type BudgetProps = {
  month: string;
  /** Null is the budget for all spending. */
  categoryId: string | null;
  budget?: number;
  onSaved: () => void;
};

/** Asks for a monthly amount and saves it from this month on. */
export function BudgetSheet({
  month,
  categoryId,
  budget,
  onSaved,
  onClose,
}: BudgetProps & { onClose: () => void }) {
  const styles = useStyles();
  const { categories } = useCategories();
  const name = categoryId ? categories.name(categoryId) : 'all spending';

  const save = async (amount: number | null) => {
    await saveBudget(categoryId, month, amount);
    onSaved();
    onClose();
  };

  const remove = () =>
    save(null).catch((error: Error) =>
      Toast.show({
        type: 'error',
        text1: 'Not removed',
        text2: error.message,
        useModal: true,
      }),
    );

  return (
    <FieldSheet
      title={`Monthly budget for ${name}`}
      label="Amount in euros"
      placeholder="For example 200"
      numeric
      initial={budget === undefined ? '' : formatAmount(budget)}
      action="Save budget"
      onClose={onClose}
      onSubmit={async (text) => {
        const amount = parseAmount(text);

        if (!amount || amount < 0) {
          throw new Error('Enter an amount such as 200 or 49.90.');
        }

        await save(amount);
      }}
    >
      <BodyText style={styles.hint}>
        It repeats every month from {formatMonth(month)}. Earlier months stay as
        they were.
      </BodyText>

      {budget !== undefined && (
        <Pressable
          style={styles.link}
          accessibilityRole="button"
          onPress={remove}
        >
          <BodyText style={styles.linkText}>Remove this budget</BodyText>
        </Pressable>
      )}
    </FieldSheet>
  );
}

/** Goes inside an AmountCard and opens its budget for editing. Only this month's can be changed, so past months keep theirs. */
export default function BudgetLink(props: BudgetProps) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);

  if (props.month !== monthOf(toCalendarDate(new Date()))) return null;

  return (
    <>
      <Pressable
        style={styles.onCard}
        accessibilityRole="button"
        onPress={() => setOpen(true)}
      >
        <BodyText style={styles.onCardText}>
          {props.budget === undefined
            ? 'Set a monthly budget'
            : 'Change budget'}
        </BodyText>
      </Pressable>

      {open && <BudgetSheet {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

const useStyles = themed((theme) => ({
  hint: { color: theme.muted, fontSize: 15, lineHeight: 21, marginTop: 14 },
  link: { paddingVertical: 10, alignSelf: 'flex-start' },
  onCard: {
    alignSelf: 'flex-start',
    marginTop: 8,
    marginBottom: -12,
    paddingVertical: 12,
  },
  onCardText: {
    color: theme.accent,
    fontSize: 16,
    fontFamily: Fonts.Inter600,
  },
  linkText: { color: theme.active, fontSize: 16, fontFamily: Fonts.Inter600 },
}));
