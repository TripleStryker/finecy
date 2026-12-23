-- Expenses that come back, such as rent every month. Nothing counts as spent until the person accepts it.
create table public.bills (
  id uuid primary key, -- chosen by the app, so a repeated save never adds it twice
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  amount_minor bigint not null check (amount_minor between 1 and 100000000000), -- euro cents
  category_id text not null references public.categories (id),
  every text not null check (every in ('week', 'month', 'year')),
  starts_on date not null, -- the first due date; the later ones are worked out in the app
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bills_user_idx on public.bills (user_id);
create index bills_category_idx on public.bills (category_id);

-- What the person decided for one due date. Without a receipt, it was skipped.
create table public.bill_marks (
  bill_id uuid not null references public.bills (id) on delete cascade,
  due_on date not null,
  receipt_id uuid references public.receipts (id) on delete cascade,
  primary key (bill_id, due_on)
);
create index bill_marks_receipt_idx on public.bill_marks (receipt_id);

alter table public.bills enable row level security;
alter table public.bill_marks enable row level security;
revoke all on public.bills, public.bill_marks from anon, authenticated;
grant select on public.bills, public.bill_marks to authenticated;
create policy "Read own bills" on public.bills
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own bill marks" on public.bill_marks
  for select to authenticated using (exists (
    select 1 from public.bills b where b.id = bill_id and b.user_id = (select auth.uid())));

create trigger touch_bills before update on public.bills
  for each row execute function private.touch_updated_at();

create function public.save_bill(
  p_id uuid, p_name text, p_amount_minor bigint, p_category_id text, p_every text, p_starts_on date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(p_name);
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if p_id is null or p_amount_minor is null or p_starts_on is null or coalesce(v_name, '') = ''
     or p_every is null or p_every not in ('week', 'month', 'year') then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  if p_amount_minor not between 1 and 100000000000 then
    raise exception 'amount_out_of_range' using errcode = '22023';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id
    and (user_id is null or user_id = v_user) and id not in ('deposits', 'adjustment')) then
    raise exception 'category_not_allowed' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('bills' || v_user::text, 0));

  -- A start that was fine when it was chosen stays fine.
  if p_starts_on not between current_date - 366 and current_date + 731 and not exists (
    select 1 from public.bills where id = p_id and user_id = v_user and starts_on = p_starts_on) then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;

  insert into public.bills (id, user_id, name, amount_minor, category_id, every, starts_on)
  values (p_id, v_user, v_name, p_amount_minor, p_category_id, p_every, p_starts_on)
  on conflict (id) do update
    set name = excluded.name, amount_minor = excluded.amount_minor, category_id = excluded.category_id,
      every = excluded.every, starts_on = excluded.starts_on
    where bills.user_id = v_user;
  if not found then
    raise exception 'not_found' using errcode = '42501';
  end if;
  if (select count(*) from public.bills where user_id = v_user) > 200 then
    raise exception 'too_many_bills' using errcode = '22023';
  end if;
end $$;
revoke all on function public.save_bill(uuid, text, bigint, text, text, date) from public, anon;
grant execute on function public.save_bill(uuid, text, bigint, text, text, date) to authenticated;

-- Stops expecting it. Spending that was already accepted stays.
create function public.delete_bill(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  delete from public.bills where id = p_id and user_id = auth.uid();
end $$;
revoke all on function public.delete_bill(uuid) from public, anon;
grant execute on function public.delete_bill(uuid) to authenticated;

-- Saves the spending and marks the due date as done, together or not at all.
create function public.accept_bill(p_bill_id uuid, p_due_on date, p_receipt jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.bills where id = p_bill_id and user_id = auth.uid()) then
    raise exception 'not_found' using errcode = '42501';
  end if;

  perform public.save_receipt(p_receipt);

  insert into public.bill_marks (bill_id, due_on, receipt_id)
  values (p_bill_id, p_due_on, (p_receipt ->> 'id')::uuid)
  on conflict (bill_id, due_on) do nothing;
  -- Accepted twice, for example on two phones: undo this one, so it is not paid twice.
  if not found and not exists (select 1 from public.bill_marks where bill_id = p_bill_id
    and due_on = p_due_on and receipt_id = (p_receipt ->> 'id')::uuid) then
    raise exception 'already_done' using errcode = '22023';
  end if;
end $$;
revoke all on function public.accept_bill(uuid, date, jsonb) from public, anon;
grant execute on function public.accept_bill(uuid, date, jsonb) to authenticated;

-- Skips one due date, or takes the skip back.
create function public.skip_bill(p_bill_id uuid, p_due_on date, p_skipped boolean) returns void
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
    delete from public.bill_marks where bill_id = p_bill_id and due_on = p_due_on and receipt_id is null;
  end if;
end $$;
revoke all on function public.skip_bill(uuid, date, boolean) from public, anon;
grant execute on function public.skip_bill(uuid, date, boolean) to authenticated;
