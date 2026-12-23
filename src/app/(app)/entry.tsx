import Button from '@/components/Button';
import EntryForm, { emptyEntry } from '@/components/EntryForm';
import Segments from '@/components/Segments';
import { toCalendarDate } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { acceptBill, loadBills } from '@/lib/billStore';
import { deleteIncome, loadIncome, saveIncome } from '@/lib/ledger';
import { formatAmount, parseAmount } from '@/lib/money';
import { savePayload, simpleDraft } from '@/lib/receiptDraft';
import { isProbablySaved, newId, saveReceipt } from '@/lib/receipts';
import { useDialog } from '@/providers/DialogProvider';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Toast } from 'toastify-react-native';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Adds spending or income without a receipt, or changes the income with the given id.
 * With `bill` and `due`, it accepts that expected expense once, after the person changed it.
 */
export default function EntryPage() {
  const ask = useDialog();
  const {
    id: incomeId,
    date: startDate,
    bill: billId,
    due,
  } = useLocalSearchParams<{
    id?: string;
    date?: string;
    bill?: string;
    due?: string;
  }>();

  // The same id is used for every try, so a repeated save never counts the money twice.
  const [id] = useState(() => incomeId ?? newId());
  const [isIncome, setIsIncome] = useState(!!incomeId);
  const [values, setValues] = useState(() => emptyEntry(startDate));
  const { busy, setBusy, run } = useWork(
    goBack,
    incomeId || billId ? 'Opening' : '',
  );

  useEffect(() => {
    const load = async () => {
      if (incomeId) {
        const income = await loadIncome(incomeId);

        return {
          name: income.merchant,
          amountText: formatAmount(income.amount_minor),
          date: income.purchase_date,
          categoryId: '',
        };
      }

      const bill = (await loadBills()).find((one) => one.id === billId);
      const today = toCalendarDate(new Date());

      if (!bill || !due)
        throw new Error('This expense is not expected any more');

      return {
        name: bill.name,
        amountText: formatAmount(bill.amount_minor),
        date: due < today ? due : today,
        categoryId: bill.category_id,
      };
    };

    if (!incomeId && !billId) return;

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
  }, [incomeId, billId, due, setBusy]);

  const { name, amountText, date, categoryId } = values;
  const amount = parseAmount(amountText);
  const ready =
    !!name.trim() && !!amount && amount > 0 && (isIncome || !!categoryId);

  const save = (evenIfSaved = false) =>
    run('Saving', async () => {
      if (!ready || !amount) return null;

      if (isIncome) {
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
      title: 'Delete this income?',
      message: 'This cannot be undone.',
      actions: [
        { text: 'Keep it' },
        {
          text: 'Delete',
          onPress: () =>
            run('Deleting', async () => {
              await deleteIncome(id);

              return 'Income deleted';
            }),
        },
      ],
    });

  return (
    <EntryForm
      title={
        incomeId ? 'Income' : billId ? 'Change it this time' : 'Add by hand'
      }
      fallback="/"
      top={
        !incomeId &&
        !billId && (
          <Segments
            options={[
              { id: 'spending', name: 'Spending' },
              { id: 'income', name: 'Income' },
            ]}
            chosen={isIncome ? 'income' : 'spending'}
            onChoose={(kind) => setIsIncome(kind === 'income')}
          />
        )
      }
      values={values}
      onChange={setValues}
      hasCategory={!isIncome}
      {...(isIncome && {
        nameLabel: 'Where it came from',
        namePlaceholder: 'For example Salary',
      })}
      busy={busy}
    >
      <Button
        text={isIncome ? 'Save income' : 'Save spending'}
        disabled={!ready || !!busy}
        style={{ marginTop: 12 }}
        onPress={() => save()}
      />

      {incomeId && (
        <Button text="Delete income" kind="outline" onPress={remove} />
      )}
    </EntryForm>
  );
}
