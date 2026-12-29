import type { Tables } from '@/lib/types/supabase.database';
import type Invoice from '@/types/Invoice';

export default function getInvoiceTotal(invoice: Tables<'invoices'>) {
  return (invoice.original_data as Invoice | null)?.total || 0;
}
