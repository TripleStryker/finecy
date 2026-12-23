import { FunctionsHttpError } from '@supabase/supabase-js';
import type { Extraction } from '../../supabase/functions/scan-receipt/extraction';
import { formatAmount } from './money';
import { newItem, type ReceiptDraft, type savePayload } from './receiptDraft';
import { storage } from './storage';
import { supabase } from './supabase';

const MESSAGES: Record<string, string> = {
  unreadable:
    'No receipt could be read. Try a sharper photo or enter it by hand.',
  bad_image: 'This photo could not be opened. Please choose another one.',
  image_too_large: 'This photo is too large. Please choose another one.',
  processing: 'This receipt is still being read. Try again in a moment.',
  daily_limit:
    'You have reached today’s scan limit. You can still enter receipts by hand.',
  too_many_attempts: 'This photo failed too many times. Please take a new one.',
  reader_not_configured: 'Receipt scanning is not switched on yet.',
  reader_unavailable: 'The receipt reader is not answering. Please try again.',
  not_signed_in: 'Please sign out and log in again.',
  version_conflict:
    'This receipt was changed somewhere else. Open it again to see the latest version.',
  total_mismatch: 'The items do not add up to the total.',
  date_out_of_range: 'Check the purchase date.',
};

const messageFor = (code: string, fallback: string) =>
  Object.entries(MESSAGES).find(([known]) => code.includes(known))?.[1] ??
  fallback;

/** An id that lets the server recognise a repeated request. It is not a secret. */
export const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);

    return (char === 'x' ? value : (value % 4) + 8).toString(16);
  });

const draftKey = (userId: string) => `receiptDraft:${userId}`;

export const loadLocalDraft = (userId: string) =>
  storage.getObject<ReceiptDraft>(draftKey(userId));

export const keepLocalDraft = (userId: string, draft: ReceiptDraft) =>
  storage.set(draftKey(userId), draft);

export const dropLocalDraft = (userId: string) =>
  storage.delete(draftKey(userId));

export async function scanReceipt(scanId: string, image: string) {
  const { data, error } = await supabase.functions.invoke<{
    extraction: Extraction;
    already_saved: boolean;
  }>('scan-receipt', { body: { scan_id: scanId, image } });

  if (data) return data;

  const code =
    error instanceof FunctionsHttpError
      ? String((await error.context.json().catch(() => null))?.error)
      : '';

  throw new Error(
    messageFor(code, 'Check your internet connection and try again.'),
  );
}

export async function saveReceipt(
  payload: NonNullable<ReturnType<typeof savePayload>>,
) {
  const { error } = await supabase.rpc('save_receipt', { p_receipt: payload });

  if (error) {
    throw new Error(
      messageFor(
        error.message,
        'It was not saved. Check your connection and tap Save again.',
      ),
    );
  }
}

export async function listReceipts() {
  const { data, error } = await supabase
    .from('receipts')
    .select(
      'id, transactions!inner(merchant, purchase_date, amount_minor, currency)',
    )
    .order('transactions(purchase_date)', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw error;

  return data;
}

/** Everything bought from the first month up to, but not including, the last one. */
export async function loadPurchases(fromMonth: string, untilMonth: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select(
      'kind, currency, purchase_date, merchant, receipts(id, receipt_items(title, amount_minor, category_id, omitted))',
    )
    .gte('purchase_date', `${fromMonth}-01`)
    .lt('purchase_date', `${untilMonth}-01`);

  if (error) throw error;

  return data;
}

export async function loadReceipt(id: string): Promise<ReceiptDraft> {
  const { data, error } = await supabase
    .from('receipts')
    .select('id, version, scan_id, transactions!inner(*), receipt_items(*)')
    .eq('id', id)
    .order('position', { referencedTable: 'receipt_items' })
    .single();

  if (error) throw error;

  const { transactions: entry, receipt_items: items } = data;
  const show = (minor: number) => formatAmount(minor, entry.currency);
  const text = (value: number | null) =>
    value === null ? null : String(value);

  return {
    id,
    version: data.version,
    scanId: data.scan_id,
    merchant: entry.merchant,
    date: entry.purchase_date,
    time: entry.purchase_time?.slice(0, 5) ?? null,
    currency: entry.currency,
    total: show(0 - entry.amount_minor),
    note: entry.note ?? '',
    items: items.map((item) =>
      newItem(String(item.position), {
        title: item.title,
        originalTitle: item.original_title,
        quantity: text(item.quantity),
        unit: item.unit,
        unitPrice: text(item.unit_price),
        discount:
          item.discount_minor === null ? null : show(item.discount_minor),
        amount: show(item.amount_minor),
        categoryId: item.category_id,
        omitted: item.omitted,
      }),
    ),
  };
}

/** A link to the private photo that stops working after an hour. */
export async function receiptPhotoUrl(scanId: string) {
  const { data: scan } = await supabase
    .from('scans')
    .select('image_path')
    .eq('id', scanId)
    .single();

  if (!scan) return null;

  const { data } = await supabase.storage
    .from('invoices')
    .createSignedUrl(scan.image_path, 3600);

  return data?.signedUrl ?? null;
}
