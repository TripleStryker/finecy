import Button from '@/components/Button';
import EntryForm, { emptyEntry } from '@/components/EntryForm';
import Segments from '@/components/Segments';
import { toCalendarDate } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { acceptBill, acceptInvestment, loadBills } from '@/lib/billStore';
import {
  deleteIncome,
  deleteInvestment,
  loadEntry,
  saveIncome,
  saveInvestment,
} from '@/lib/ledger';
import { isInvestment } from '@/lib/bills';
import { formatAmount, parseAmount } from '@/lib/money';
import { savePayload, simpleDraft } from '@/lib/receiptDraft';
import { isProbablySaved, newId, saveReceipt } from '@/lib/receipts';
import { useDialog } from '@/providers/DialogProvider';
import { useOptions } from '@/providers/OptionsProvider';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Toast } from 'toastify-react-native';

type Kind = 'spending' | 'income' | 'investment';

const TITLES: Record<Kind, string> = {
  spending: 'Spending',
  income: 'Income',
  investment: 'Investment',
};

const FIELDS: Record<Kind, { nameLabel?: string; namePlaceholder?: string }> = {
  spending: {},
  income: {
    nameLabel: 'Where it came from',
    namePlaceholder: 'For example Salary',
  },
  investment: {
    nameLabel: 'What you invest in',
    namePlaceholder: 'For example Index fund',
  },
};

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Adds spending, income or an investment by hand, or changes the income or investment with the
 * given id. With `bill` and `due`, it accepts that expected payment once, after a change.
 */
export default function EntryPage() {
  const ask = useDialog();
  const {
    id: entryId,
    date: startDate,
    bill: billId,
    due,
    kind: startKind,
  } = useLocalSearchParams<{
    id?: string;
    date?: string;
    bill?: string;
    due?: string;
    kind?: Kind;
  }>();
  const { investing } = useOptions();

  // The same id is used for every try, so a repeated save never counts the money twice.
  const [id] = useState(() => entryId ?? newId());
  const [kind, setKind] = useState<Kind>(startKind ?? 'spending');
  const [isTakenOut, setIsTakenOut] = useState(false); // only for an investment
  const [values, setValues] = useState(() => emptyEntry(startDate));
  const { busy, setBusy, run } = useWork(
    goBack,
    entryId || billId ? 'Opening' : '',
  );

  useEffect(() => {
    const load = async () => {
      if (entryId) {
        const entry = await loadEntry(entryId);
        const amount = entry.amount_minor;

        setKind(entry.kind === 'investment' ? 'investment' : 'income');
        setIsTakenOut(amount > 0);

        return {
          name: entry.merchant,
          amountText: formatAmount(Math.abs(amount)),
          date: entry.purchase_date,
          categoryId: '',
        };
      }

      const bill = (await loadBills()).find((one) => one.id === billId);
      const today = toCalendarDate(new Date());

      if (!bill || !due)
        throw new Error('This expense is not expected any more');

      setKind(isInvestment(bill) ? 'investment' : 'spending');

      return {
        name: bill.name,
        amountText: formatAmount(bill.amount_minor),
        date: due < today ? due : today,
        categoryId: bill.category_id ?? '',
      };
    };

    if (!entryId && !billId) return;

    load()
      .then((loaded) => {
        setValues(loaded);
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
  }, [entryId, billId, due, setBusy]);

  const { name, amountText, date, categoryId } = values;
  const amount = parseAmount(amountText);
  const ready =
    !!name.trim() &&
    !!amount &&
    amount > 0 &&
    (kind !== 'spending' || !!categoryId);

  const save = (evenIfSaved = false) =>
    run('Saving', async () => {
      if (!ready || !amount) return null;

      if (kind === 'investment') {
        const investment = {
          id,
          name: name.trim(),
          date,
          amount: isTakenOut ? 0 - amount : amount,
        };

        if (billId && due) await acceptInvestment(billId, due, investment);
        else await saveInvestment(investment);

        return 'Investment saved';
      }

      if (kind === 'income') {
        await saveIncome({ id, source: name.trim(), date, amount });

        return 'Income saved';
      }

      const payload = savePayload(
        simpleDraft(id, { name, date, amount, categoryId }),
      );

      if (!payload) return null;

      if (!evenIfSaved && (await isProbablySaved(payload))) {
        ask({
          title: 'You may have this already',
          message:
            'Saved spending has the same name, date and amount. Saving this too would count the money twice.',
          actions: [
            { text: 'Don’t save it', onPress: goBack },
            { text: 'It’s different, save it', onPress: () => save(true) },
          ],
        });

        return null;
      }

      if (billId && due) await acceptBill(billId, due, payload);
      else await saveReceipt(payload);

      return 'Spending saved';
    });

  const remove = () =>
    ask({
      title: `Delete this ${kind}?`,
      message: 'This cannot be undone.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Delete',
          onPress: () =>
            run('Deleting', async () => {
              await (kind === 'income'
                ? deleteIncome(id)
                : deleteInvestment(id));

              return `${TITLES[kind]} deleted`;
            }),
        },
      ],
    });

  return (
    <EntryForm
      title={
        entryId ? TITLES[kind] : billId ? 'Change it this time' : 'Add by hand'
      }
      fallback="/"
      top={
        <>
          {!entryId && !billId && (
            <Segments
              options={(['spending', 'income', 'investment'] as const)
                .filter(
                  (one) => one !== 'investment' || investing || one === kind,
                )
                .map((one) => ({ id: one, name: TITLES[one] }))}
              chosen={kind}
              onChoose={setKind}
            />
          )}
          {kind === 'investment' && !billId && (
            <Segments
              options={[
                { id: 'in', name: 'Put in' },
                { id: 'out', name: 'Taken out' },
              ]}
              chosen={isTakenOut ? 'out' : 'in'}
              onChoose={(way) => setIsTakenOut(way === 'out')}
            />
          )}
        </>
      }
      values={values}
      onChange={setValues}
      hasCategory={kind === 'spending'}
      {...FIELDS[kind]}
      busy={busy}
    >
      <Button
        text={`Save ${kind}`}
        disabled={!ready || !!busy}
        style={{ marginTop: 12 }}
        onPress={() => save()}
      />

      {entryId && (
        <Button text={`Delete ${kind}`} kind="outline" onPress={remove} />
      )}
    </EntryForm>
  );
}
