import { toCalendarDate } from '../helpers/dates';
import { monthOf, shiftMonth } from './monthSummary';
import { priceHistory, type PricedPurchase, type PriceHistory } from './prices';
import { supabase } from './supabase';

const MONTHS_BACK = 12;
const PAGE = 1000; // the most rows one request returns
const KEEP_FOR = 10 * 60 * 1000;

let kept: {
  userId: string;
  at: number;
  history: Promise<PriceHistory>;
} | null = null;

async function load() {
  const from = `${shiftMonth(monthOf(toCalendarDate(new Date())), -MONTHS_BACK)}-01`;
  const purchases: PricedPurchase[] = [];

  for (;;) {
    const { data, error } = await supabase
      .from('transactions')
      .select(
        'kind, currency, purchase_date, merchant, receipts!inner(id, receipt_items(title, original_title, quantity, unit, unit_price, discount_minor, amount_minor, category_id, omitted))',
      )
      .gte('purchase_date', from)
      .order('purchase_date')
      .order('id')
      .range(purchases.length, purchases.length + PAGE - 1);

    if (error) throw error;

    purchases.push(...data);

    if (data.length < PAGE) return priceHistory(purchases);
  }
}

/** Prices from the last year. They are kept for a while, because reading every item takes longer. */
export function loadPrices(userId: string) {
  if (!kept || kept.userId !== userId || Date.now() - kept.at > KEEP_FOR) {
    const history = load();

    kept = { userId, at: Date.now(), history };
    history.catch(forgetPrices);
  }

  return kept.history;
}

/** Reads the prices again next time, after a receipt was saved. */
export function forgetPrices() {
  kept = null;
}
