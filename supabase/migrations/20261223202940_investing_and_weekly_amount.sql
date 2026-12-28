-- Investing, an option that is off until the person turns it on. Money put into investments is not
-- spending, but it is no longer available. Only what goes in or out is recorded, never a market value.
alter table public.profiles add column investing boolean not null default false;

-- Shows what is safe to spend this week. Also off until it is turned on.
alter table public.profiles add column weekly_amount boolean not null default false;

-- Signed like the rest of the ledger: money put in is negative, money taken out is positive.
alter table public.transactions
  drop constraint transactions_kind_check,
  drop constraint transactions_check,
  add constraint transactions_kind_check check (kind in ('expense', 'refund', 'income', 'investment')),
  add constraint transactions_check check (
    (kind = 'expense' and amount_minor <= 0) or (kind in ('refund', 'income') and amount_minor >= 0)
    or (kind = 'investment' and amount_minor <> 0));

create function public.save_investment(p_id uuid, p_name text, p_date date, p_amount_minor bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(p_name);
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if p_id is null or p_date is null or p_amount_minor is null or coalesce(v_name, '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  if p_date < date '2000-01-01' or p_date > current_date + 1 then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;
  if p_amount_minor = 0 or abs(p_amount_minor) > 100000000000 then
    raise exception 'amount_out_of_range' using errcode = '22023';
  end if;

  insert into public.transactions (id, user_id, kind, amount_minor, currency, purchase_date, merchant)
  values (p_id, v_user, 'investment', p_amount_minor, 'EUR', p_date, v_name)
  on conflict (id) do update
    set amount_minor = excluded.amount_minor, purchase_date = excluded.purchase_date, merchant = excluded.merchant
    where transactions.user_id = v_user and transactions.kind = 'investment';
  if not found then
    raise exception 'not_found' using errcode = '42501';
  end if;
end $$;
revoke all on function public.save_investment(uuid, text, date, bigint) from public, anon;
grant execute on function public.save_investment(uuid, text, date, bigint) to authenticated;

-- Removing one that is already gone is not an error, so a repeated tap is safe.
create function public.delete_investment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  delete from public.transactions where id = p_id and user_id = auth.uid() and kind = 'investment';
end $$;
revoke all on function public.delete_investment(uuid) from public, anon;
grant execute on function public.delete_investment(uuid) to authenticated;

-- An investment that comes back is a bill without a category.
alter table public.bills alter column category_id drop not null;

-- Its accepted due dates have a ledger entry but no receipt. A date with neither was skipped.
alter table public.bill_marks
  add column transaction_id uuid references public.transactions (id) on delete cascade;
create index bill_marks_transaction_idx on public.bill_marks (transaction_id);

create function public.save_investment_plan(
  p_id uuid, p_name text, p_amount_minor bigint, p_every text, p_starts_on date
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.bills where id = p_id and category_id is not null) then
    raise exception 'not_found' using errcode = '42501';
  end if;
  -- The same checks as for an expense. The category is only borrowed for them.
  perform public.save_bill(p_id, p_name, p_amount_minor, 'other', p_every, p_starts_on);
  update public.bills set category_id = null where id = p_id and user_id = auth.uid();
end $$;
revoke all on function public.save_investment_plan(uuid, text, bigint, text, date) from public, anon;
grant execute on function public.save_investment_plan(uuid, text, bigint, text, date) to authenticated;

-- Saves the investment and marks the due date as done, together or not at all.
create function public.accept_investment(
  p_bill_id uuid, p_due_on date, p_id uuid, p_name text, p_date date, p_amount_minor bigint
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.bills
    where id = p_bill_id and user_id = auth.uid() and category_id is null) then
    raise exception 'not_found' using errcode = '42501';
  end if;

  perform public.save_investment(p_id, p_name, p_date, p_amount_minor);

  insert into public.bill_marks (bill_id, due_on, transaction_id) values (p_bill_id, p_due_on, p_id)
  on conflict (bill_id, due_on) do nothing;
  if not found and not exists (select 1 from public.bill_marks
    where bill_id = p_bill_id and due_on = p_due_on and transaction_id = p_id) then
    raise exception 'already_done' using errcode = '22023';
  end if;
end $$;
revoke all on function public.accept_investment(uuid, date, uuid, text, date, bigint) from public, anon;
grant execute on function public.accept_investment(uuid, date, uuid, text, date, bigint) to authenticated;

-- Taking a skip back must not touch an accepted investment, which has no receipt either.
create or replace function public.skip_bill(p_bill_id uuid, p_due_on date, p_skipped boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.bills where id = p_bill_id and user_id = auth.uid()) then
    raise exception 'not_found' using errcode = '42501';
  end if;
  if p_skipped then
    insert into public.bill_marks (bill_id, due_on) values (p_bill_id, p_due_on)
    on conflict (bill_id, due_on) do nothing;
  else
    delete from public.bill_marks where bill_id = p_bill_id and due_on = p_due_on
      and receipt_id is null and transaction_id is null;
  end if;
end $$;

create or replace function public.undo_bill_payment(p_bill_id uuid, p_due_on date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.bills where id = p_bill_id and user_id = auth.uid()) then
    raise exception 'not_found' using errcode = '42501';
  end if;

  -- The receipt, if there is one, and the mark go with it.
  delete from public.transactions t
  using public.bill_marks m
  left join public.receipts r on r.id = m.receipt_id
  where m.bill_id = p_bill_id and m.due_on = p_due_on
    and t.id = coalesce(r.transaction_id, m.transaction_id) and t.user_id = auth.uid();
end $$;
