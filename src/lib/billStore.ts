import type { Bill, Every } from './bills';
import { check } from './ledger';
import type { savePayload } from './receiptDraft';
import { placeKey } from './spending';
import { storage } from './storage';
import { supabase } from './supabase';

export async function loadBills(): Promise<Bill[]> {
  const { data, error } = await supabase
    .from('bills')
    .select(
      'id, name, amount_minor, category_id, every, starts_on, bill_marks(due_on, receipt_id, receipts(transactions(purchase_date, amount_minor)))',
    )
    .order('created_at');

  if (error) throw error;

  return data.map((bill) => ({
    ...bill,
    every: bill.every as Every,
    bill_marks: bill.bill_marks.map(({ receipts: receipt, ...mark }) => ({
      ...mark,
      payment: receipt && {
        date: receipt.transactions.purchase_date,
        amount: 0 - receipt.transactions.amount_minor,
      },
    })),
  }));
}

/** Adds an expected expense, or changes the one with that id. */
export async function saveBill(bill: Omit<Bill, 'bill_marks'>) {
  const { error } = await supabase.rpc('save_bill', {
    p_id: bill.id,
    p_name: bill.name,
    p_amount_minor: bill.amount_minor,
    p_category_id: bill.category_id,
    p_every: bill.every,
    p_starts_on: bill.starts_on,
  });

  check(error);
}

/** Stops expecting it. Spending already accepted stays. */
export async function deleteBill(id: string) {
  const { error } = await supabase.rpc('delete_bill', { p_id: id });

  check(error);
}

/** Saves the spending and marks that due date as done. */
export async function acceptBill(
  billId: string,
  due: string,
  payload: NonNullable<ReturnType<typeof savePayload>>,
) {
  const { error } = await supabase.rpc('accept_bill', {
    p_bill_id: billId,
    p_due_on: due,
    p_receipt: payload,
  });

  check(error);
}

/** Removes the spending of an accepted due date, which then waits for a decision again. */
export async function undoPayment(billId: string, due: string) {
  const { error } = await supabase.rpc('undo_bill_payment', {
    p_bill_id: billId,
    p_due_on: due,
  });

  check(error);
}

export async function skipBill(billId: string, due: string, skipped: boolean) {
  const { error } = await supabase.rpc('skip_bill', {
    p_bill_id: billId,
    p_due_on: due,
    p_skipped: skipped,
  });

  check(error);
}

const declinedKey = (userId: string) => `declinedBills:${userId}`;

/** Places the person does not want suggested, remembered on this phone. */
export const declinedBills = (userId: string) =>
  storage.getObject<{ keys: string[] }>(declinedKey(userId))?.keys ?? [];

export const declineBill = (userId: string, name: string) =>
  storage.set(declinedKey(userId), {
    keys: [...new Set([...declinedBills(userId), placeKey(name)])],
  });
