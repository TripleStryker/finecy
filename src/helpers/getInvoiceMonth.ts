import type { Tables } from '@/lib/types/supabase.database';

// Returns the month in the format YYYY-MM
export default function getInvoiceMonth(invoice: Tables<'invoices'>) {
  const date = new Date(invoice.date_time || invoice.created_at);

  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${year}-${month}`;
}
