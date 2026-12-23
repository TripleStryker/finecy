import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import EntryForm, { emptyEntry } from '@/components/EntryForm';
import Segments from '@/components/Segments';
import { useTheme } from '@/constants/theme';
import { toCalendarDate } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import {
  EVERY,
  isInvestment,
  nextDue,
  type Bill,
  type Every,
} from '@/lib/bills';
import { declineBill, deleteBill, loadBills, saveBill } from '@/lib/billStore';
import { formatAmount, parseAmount } from '@/lib/money';
import { newId } from '@/lib/receipts';
import { useAuth } from '@/providers/AuthProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useOptions } from '@/providers/OptionsProvider';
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
  const { investing } = useOptions();
  const {
    id: billId,
    date: startDate,
    kind,
  } = useLocalSearchParams<{
    id?: string;
    date?: string;
    kind?: 'investment';
  }>();

  const [id] = useState(() => billId ?? newId());
  const [bill, setBill] = useState<Bill | null>(null);
  const [every, setEvery] = useState<Every>('month');
  const [isPlan, setIsPlan] = useState(kind === 'investment');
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
        setIsPlan(isInvestment(found));
        setEvery(found.every);
        setShownDate(next);
        setValues({
          name: found.name,
          amountText: formatAmount(found.amount_minor),
          date: next,
          categoryId: found.category_id ?? '',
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
    !!values.name.trim() &&
    !!amount &&
    amount > 0 &&
    (isPlan || !!values.categoryId);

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
        category_id: isPlan ? null : values.categoryId,
        every,
        starts_on: isSameRhythm ? bill.starts_on : values.date,
      });

      return isPlan ? 'Planned investment saved' : 'Expected expense saved';
    });

  const remove = () =>
    ask({
      title: `Stop expecting ${bill?.name}?`,
      message: 'It disappears from the calendar. What you already added stays.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Stop expecting it',
          onPress: () =>
            run('Removing', async () => {
              await deleteBill(id);
              if (session && bill && !isPlan)
                declineBill(session.user.id, bill.name);

              return isPlan
                ? 'Planned investment removed'
                : 'Expected expense removed';
            }),
        },
      ],
    });

  return (
    <EntryForm
      title={
        isPlan
          ? billId
            ? 'Planned investment'
            : 'New planned investment'
          : billId
            ? 'Expected expense'
            : 'New expected expense'
      }
      top={
        investing &&
        !billId && (
          <Segments
            options={[
              { id: 'expense', name: 'Expense' },
              { id: 'investment', name: 'Investment' },
            ]}
            chosen={isPlan ? 'investment' : 'expense'}
            onChoose={(chosen) => setIsPlan(chosen === 'investment')}
          />
        )
      }
      hasCategory={!isPlan}
      namePlaceholder={isPlan ? 'For example Index fund' : undefined}
      fallback="/calendar"
      values={values}
      onChange={setValues}
      nameLabel={isPlan ? 'What you invest in' : 'Place or what it is for'}
      dateLabel={billId ? 'Next due date' : 'First due date'}
      allowFuture
      busy={busy}
    >
      <BodyText style={{ color: theme.muted, fontSize: 15 }}>
        Comes back every
      </BodyText>
      <Segments options={EVERY} chosen={every} onChoose={setEvery} />

      <BodyText style={{ color: theme.muted, fontSize: 15, lineHeight: 21 }}>
        It waits in your calendar on each due date. It counts as{' '}
        {isPlan ? 'invested' : 'spent'} only when you add it.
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
