import { formatDayShort } from '@/helpers/dates';
import { formatMoney } from '@/lib/money';
import type { PriceChange, SeenPrice } from '@/lib/prices';

/** "€3.99 per kg", or only the amount for a price per piece. */
export const formatPrice = ({ price, currency, unit }: SeenPrice) =>
  `${formatMoney(price, currency)}${unit ? ` per ${unit}` : ''}`;

/** "€0.30 more than on 12 December", for a line on a receipt. */
export function describeChange({ before, now }: PriceChange) {
  const difference = now.price - before.price;
  const amount = formatMoney(Math.abs(difference), now.currency);

  return `${amount} ${difference > 0 ? 'more' : 'less'}${now.unit ? ` per ${now.unit}` : ''} than on ${formatDayShort(before.date)}`;
}
