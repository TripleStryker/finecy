import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import EntryForm, { emptyEntry } from '@/components/EntryForm';
import Segments from '@/components/Segments';
import { useTheme } from '@/constants/theme';
import { toCalendarDate } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { EVERY, nextDue, type Bill, type Every } from '@/lib/bills';
import { declineBill, deleteBill, loadBills, saveBill } from '@/lib/billStore';
import { formatAmount, parseAmount } from '@/lib/money';
import { newId } from '@/lib/receipts';
import { useAuth } from '@/providers/AuthProvider';
import { useDialog } from '@/providers/DialogProvider';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Toast } from 'toastify-react-native';

const goBack = () =>
  router.canGoBack() ? router.back() : router.replace('/calendar');

/** Adds an expected expense, or changes the one with the given id. */
export default function BillPage() {
  const theme = useTheme();
  const ask = useDialog();
  const { session } = useAuth();
  const { id: billId, date: startDate } = useLocalSearchParams<{
    id?: string;
    date?: string;
  }>();

  const [id] = useState(() => billId ?? newId());
  const [bill, setBill] = useState<Bill | null>(null);
  const [every, setEvery] = useState<Every>('month');
  const [values, setValues] = useState(() => emptyEntry(startDate));
  const [shownDate, setShownDate] = useState('');
  const { busy, setBusy, run } = useWork(goBack, billId ? 'Opening' : '');

  useEffect(() => {
    if (!billId) return;

    loadBills()
      .then((bills) => {
        const found = bills.find((one) => one.id === billId);

        if (!found) throw new Error('Not found');

        const next =
          nextDue(found, toCalendarDate(new Date())) ?? found.starts_on;

        setBill(found);
        setEvery(found.every);
        setShownDate(next);
        setValues({
          name: found.name,
          amountText: formatAmount(found.amount_minor),
          date: next,
          categoryId: found.category_id,
        });
        setBusy('');
      })
      .catch(() => {
        Toast.show({
          type: 'error',
          text1: 'Could not open this',
          text2: 'Check your connection and try again.',
        });
        goBack();
      });
  }, [billId, setBusy]);

  const amount = parseAmount(values.amountText);
  const ready =
    !!values.name.trim() && !!amount && amount > 0 && !!values.categoryId;

  const save = () =>
    run('Saving', async () => {
      if (!ready || !amount) return null;

      // Without a new rhythm or date the start stays, so nothing that still waits is lost.
      const isSameRhythm =
        bill && every === bill.every && values.date === shownDate;

      await saveBill({
        id,
        name: values.name.trim(),
        amount_minor: amount,
        category_id: values.categoryId,
        every,
        starts_on: isSameRhythm ? bill.starts_on : values.date,
      });

      return 'Expected expense saved';
    });

  const remove = () =>
    ask({
      title: `Stop expecting ${bill?.name}?`,
      message:
        'It disappears from the calendar. Spending you already added stays.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Stop expecting it',
          onPress: () =>
            run('Removing', async () => {
              await deleteBill(id);
              if (session && bill) declineBill(session.user.id, bill.name);

              return 'Expected expense removed';
            }),
        },
      ],
    });

  return (
    <EntryForm
      title={billId ? 'Expected expense' : 'New expected expense'}
      fallback="/calendar"
      values={values}
      onChange={setValues}
      nameLabel="Place or what it is for"
      dateLabel={billId ? 'Next due date' : 'First due date'}
      allowFuture
      busy={busy}
    >
      <BodyText style={{ color: theme.muted, fontSize: 15 }}>
        Comes back every
      </BodyText>
      <Segments options={EVERY} chosen={every} onChoose={setEvery} />

      <BodyText style={{ color: theme.muted, fontSize: 15, lineHeight: 21 }}>
        It waits in your calendar on each due date. It counts as spent only when
        you add it.
      </BodyText>

      <Button
        text="Save"
        disabled={!ready || !!busy}
        style={{ marginTop: 6 }}
        onPress={save}
      />

      {billId && (
        <Button text="Stop expecting it" kind="outline" onPress={remove} />
      )}
    </EntryForm>
  );
}
