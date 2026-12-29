import formatMonth from '@/helpers/formatMonth';

// The period is a month (YYYY-MM) or a whole year (YYYY)
export default function formatPeriod(period: string) {
  return period.length === 4 ? period : formatMonth(period);
}
