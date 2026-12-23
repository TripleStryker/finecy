import { budgetsIn } from './budgets';
import { messageFor } from './receipts';
import { supabase } from './supabase';

const PAGE = 1000; // the most rows one request returns

/** Turns a refusal from the database into a message for the person. */
export const check = (error: { message: string } | null) => {
  if (error) {
    throw new Error(
      messageFor(error.message, 'Check your connection and try again.'),
    );
  }
};

/** All spending, refunds and income from the first month up to, but not including, the last one. */
export async function loadEntries(fromMonth: string, untilMonth: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select(
      'id, kind, currency, purchase_date, merchant, amount_minor, receipts(id), transaction_allocations(category_id, amount_minor)',
    )
    .gte('purchase_date', `${fromMonth}-01`)
    .lt('purchase_date', `${untilMonth}-01`)
    .order('purchase_date', { ascending: false });

  if (error) throw error;

  return data;
}

export async function loadBudgets(month: string) {
  const { data, error } = await supabase
    .from('budgets')
    .select('category_id, from_month, amount_minor')
    .lte('from_month', `${month}-01`)
    .order('from_month', { ascending: false });

  if (error) throw error;

  return budgetsIn(data, month);
}

/** Sets a budget from this month on. A null category is all spending; a null amount ends the budget. */
export async function saveBudget(
  categoryId: string | null,
  month: string,
  amount: number | null,
) {
  const { error } = await supabase.rpc('save_budget', {
    p_category_id: categoryId,
    p_month: `${month}-01`,
    p_amount_minor: amount,
  });

  check(error);
}

/** Income or an investment, to change it. */
export async function loadEntry(id: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('kind, merchant, purchase_date, amount_minor')
    .eq('id', id)
    .in('kind', ['income', 'investment'])
    .single();

  if (error) throw error;

  return data;
}

export async function saveIncome(income: {
  id: string;
  source: string;
  date: string;
  amount: number;
}) {
  const { error } = await supabase.rpc('save_income', {
    p_id: income.id,
    p_source: income.source,
    p_date: income.date,
    p_amount_minor: income.amount,
  });

  check(error);
}

export async function deleteIncome(id: string) {
  const { error } = await supabase.rpc('delete_income', { p_id: id });

  check(error);
}

export type Investment = {
  id: string;
  name: string;
  date: string;
  /** Positive when money was put in, negative when it was taken out. */
  amount: number;
};

/** Every investment, newest first. */
export async function listInvestments(): Promise<Investment[]> {
  const investments: Investment[] = [];

  for (;;) {
    const { data, error } = await supabase
      .from('transactions')
      .select('id, merchant, purchase_date, amount_minor')
      .eq('kind', 'investment')
      .order('purchase_date', { ascending: false })
      .order('id')
      .range(investments.length, investments.length + PAGE - 1);

    if (error) throw error;

    investments.push(
      ...data.map((entry) => ({
        id: entry.id,
        name: entry.merchant,
        date: entry.purchase_date,
        amount: 0 - entry.amount_minor,
      })),
    );

    if (data.length < PAGE) return investments;
  }
}

export async function saveInvestment(investment: Investment) {
  const { error } = await supabase.rpc('save_investment', {
    p_id: investment.id,
    p_name: investment.name,
    p_date: investment.date,
    p_amount_minor: 0 - investment.amount,
  });

  check(error);
}

export async function deleteInvestment(id: string) {
  const { error } = await supabase.rpc('delete_investment', { p_id: id });

  check(error);
}
