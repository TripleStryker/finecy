import type { Tables } from '@/lib/types/supabase.database';

export default function getInvoiceDate(invoice: Tables<'invoices'>) {
  return new Date(invoice.date_time || invoice.created_at).toLocaleDateString(
    'en-GB',
  );
}
