-- Monthly budgets, and money coming in that has no receipt.

-- A budget holds from its month until a later row replaces it, so changing one leaves earlier
-- months as they were. A null category is the budget for everything; a null amount ends it.
create table public.budgets (
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id text references public.categories (id),
  from_month date not null check (extract(day from from_month) = 1),
  amount_minor bigint check (amount_minor between 1 and 100000000000), -- euro cents
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, category_id, from_month)
);
create index budgets_category_idx on public.budgets (category_id);
alter table public.budgets enable row level security;
revoke all on public.budgets from anon, authenticated;
grant select on public.budgets to authenticated;
create policy "Read own budgets" on public.budgets
  for select to authenticated using (user_id = (select auth.uid()));

create function public.save_budget(p_category_id text, p_month date, p_amount_minor bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  -- The phone decides which month it is; a day either side covers every time zone.
  if p_month is null or p_month not in (
    date_trunc('month', current_date - 1)::date, date_trunc('month', current_date + 1)::date) then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;
  if p_amount_minor not between 1 and 100000000000 then
    raise exception 'amount_out_of_range' using errcode = '22023';
  end if;
  if p_category_id is not null and not exists (
    select 1 from public.categories where id = p_category_id and (user_id is null or user_id = v_user)
      and (not archived or p_amount_minor is null) and id not in ('deposits', 'adjustment')) then
    raise exception 'category_not_allowed' using errcode = '42501';
  end if;

  insert into public.budgets (user_id, category_id, from_month, amount_minor)
  values (v_user, p_category_id, p_month, p_amount_minor)
  on conflict (user_id, category_id, from_month) do update
    set amount_minor = excluded.amount_minor, updated_at = now();
end $$;
revoke all on function public.save_budget(text, date, bigint) from public, anon;
grant execute on function public.save_budget(text, date, bigint) to authenticated;

-- Adds income in euros, or changes the income with that id. The app chooses the id,
-- so a repeated save never counts the money twice.
create function public.save_income(p_id uuid, p_source text, p_date date, p_amount_minor bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_source text := btrim(p_source);
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if p_id is null or p_date is null or p_amount_minor is null or coalesce(v_source, '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  if p_date < date '2000-01-01' or p_date > current_date + 1 then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;
  if p_amount_minor not between 1 and 100000000000 then
    raise exception 'amount_out_of_range' using errcode = '22023';
  end if;

  insert into public.transactions (id, user_id, kind, amount_minor, currency, purchase_date, merchant)
  values (p_id, v_user, 'income', p_amount_minor, 'EUR', p_date, v_source)
  on conflict (id) do update
    set amount_minor = excluded.amount_minor, purchase_date = excluded.purchase_date, merchant = excluded.merchant
    where transactions.user_id = v_user and transactions.kind = 'income';
  if not found then
    raise exception 'not_found' using errcode = '42501';
  end if;
end $$;
revoke all on function public.save_income(uuid, text, date, bigint) from public, anon;
grant execute on function public.save_income(uuid, text, date, bigint) to authenticated;

-- Removing income that is already gone is not an error, so a repeated tap is safe.
create function public.delete_income(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  delete from public.transactions where id = p_id and user_id = auth.uid() and kind = 'income';
end $$;
revoke all on function public.delete_income(uuid) from public, anon;
grant execute on function public.delete_income(uuid) to authenticated;
