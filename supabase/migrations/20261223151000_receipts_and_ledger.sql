-- Replaces the prototype's single JSON table with receipts, items and one ledger entry per receipt.
do $$ begin
  if exists (select 1 from public.invoices) then
    raise exception 'public.invoices has rows; migrate them before dropping it';
  end if;
end $$;
drop table public.invoices;

create table public.categories (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade, -- null for built-in categories
  parent_id text references public.categories (id),
  name text not null check (char_length(name) between 1 and 60),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index categories_user_idx on public.categories (user_id);
create index categories_parent_idx on public.categories (parent_id);
insert into public.categories (id, name) values
  ('food', 'Food'), ('transport', 'Transport'), ('health', 'Health'),
  ('shopping', 'Shopping'), ('leisure', 'Leisure'), ('other', 'Other'),
  ('deposits', 'Deposits'), ('adjustment', 'Adjustment');

create table public.scans (
  id uuid primary key, -- chosen by the app, so a retry never starts a second scan
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  image_path text not null,
  image_hash text not null,
  attempts integer not null default 1,
  model text,
  extraction jsonb,
  usage jsonb,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index scans_user_updated_idx on public.scans (user_id, updated_at desc);
create index scans_user_hash_idx on public.scans (user_id, image_hash);
create index scans_updated_idx on public.scans (updated_at);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'refund', 'income')),
  amount_minor bigint not null, -- signed: expenses are negative, refunds and income positive
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  purchase_date date not null,
  purchase_time time,
  merchant text not null check (char_length(merchant) between 1 and 200),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'expense' and amount_minor <= 0) or (kind <> 'expense' and amount_minor >= 0))
);
create index transactions_user_date_idx on public.transactions (user_id, purchase_date desc);

create table public.transaction_allocations (
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  category_id text not null references public.categories (id),
  amount_minor bigint not null,
  primary key (transaction_id, category_id)
);
create index allocations_category_idx on public.transaction_allocations (category_id);

create table public.receipts (
  id uuid primary key, -- chosen by the app, so a repeated save never creates a second expense
  user_id uuid not null references auth.users (id) on delete cascade,
  transaction_id uuid not null unique references public.transactions (id) on delete cascade,
  scan_id uuid unique references public.scans (id) on delete set null,
  version integer not null default 1,
  payload_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index receipts_user_idx on public.receipts (user_id);

create table public.receipt_items (
  receipt_id uuid not null references public.receipts (id) on delete cascade,
  position integer not null,
  title text not null check (char_length(title) between 1 and 200),
  original_title text check (char_length(original_title) <= 200),
  quantity numeric(12, 4),
  unit text check (char_length(unit) <= 20),
  unit_price numeric(14, 4),
  discount_minor bigint,
  amount_minor bigint not null, -- as printed: goods positive, returns negative
  category_id text not null references public.categories (id),
  omitted boolean not null default false,
  primary key (receipt_id, position)
);
create index receipt_items_category_idx on public.receipt_items (category_id);

alter table public.categories enable row level security;
alter table public.scans enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_allocations enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_items enable row level security;

-- The app may only read these tables. Every change goes through the functions below.
revoke all on public.categories, public.scans, public.transactions,
  public.transaction_allocations, public.receipts, public.receipt_items from anon, authenticated;
grant select on public.categories, public.scans, public.transactions,
  public.transaction_allocations, public.receipts, public.receipt_items to authenticated;
grant select, insert, update on public.scans to service_role;
grant select on public.receipts to service_role;

create policy "Read built-in and own categories" on public.categories
  for select to authenticated using (user_id is null or user_id = (select auth.uid()));
create policy "Read own scans" on public.scans
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own transactions" on public.transactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own allocations" on public.transaction_allocations
  for select to authenticated using (exists (
    select 1 from public.transactions t where t.id = transaction_id and t.user_id = (select auth.uid())));
create policy "Read own receipts" on public.receipts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own receipt items" on public.receipt_items
  for select to authenticated using (exists (
    select 1 from public.receipts r where r.id = receipt_id and r.user_id = (select auth.uid())));

-- Saves a corrected receipt, its items and its single ledger entry together, or not at all.
create function public.save_receipt(p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := (p_receipt ->> 'id')::uuid;
  v_version integer := (p_receipt ->> 'version')::integer;
  v_scan uuid := (p_receipt ->> 'scan_id')::uuid;
  v_total bigint := (p_receipt ->> 'total_minor')::bigint;
  v_date date := (p_receipt ->> 'purchase_date')::date;
  v_time time := (p_receipt ->> 'purchase_time')::time;
  v_currency text := p_receipt ->> 'currency';
  v_merchant text := btrim(p_receipt ->> 'merchant');
  v_note text := nullif(btrim(p_receipt ->> 'note'), '');
  v_items jsonb := p_receipt -> 'items';
  v_hash text := md5((p_receipt - 'version')::text);
  v_kind text;
  v_sum numeric;
  v_kept integer;
  v_transaction uuid;
  v_current public.receipts;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if v_id is null or v_version is null or v_total is null or v_date is null
     or v_currency is null or coalesce(v_merchant, '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  if v_date < date '2000-01-01' or v_date > current_date + 1 then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;
  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) not between 1 and 300 then
    raise exception 'bad_items' using errcode = '22023';
  end if;

  -- One save at a time for this receipt.
  perform pg_advisory_xact_lock(hashtextextended(v_id::text, 0));

  select * into v_current from public.receipts where id = v_id;
  if found then
    if v_current.user_id <> v_user then
      raise exception 'not_found' using errcode = '42501';
    end if;
    if v_current.payload_hash = v_hash then
      return jsonb_build_object('id', v_id, 'version', v_current.version); -- the same save, repeated
    end if;
    if v_current.version <> v_version then
      raise exception 'version_conflict' using errcode = '40001';
    end if;
  elsif v_version <> 0 then
    raise exception 'not_found' using errcode = '42501';
  end if;

  if v_scan is not null and not exists (
    select 1 from public.scans s where s.id = v_scan and s.user_id = v_user) then
    raise exception 'scan_not_found' using errcode = '42501';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_items) i
    where not exists (select 1 from public.categories c
      where c.id = i ->> 'category_id' and (c.user_id is null or c.user_id = v_user))) then
    raise exception 'category_not_allowed' using errcode = '42501';
  end if;

  select coalesce(sum((i ->> 'amount_minor')::bigint), 0), count(*) into v_sum, v_kept
  from jsonb_array_elements(v_items) i
  where not coalesce((i ->> 'omitted')::boolean, false);
  if v_kept = 0 then
    raise exception 'bad_items' using errcode = '22023';
  end if;
  if v_sum <> v_total then
    raise exception 'total_mismatch' using errcode = '22023';
  end if;
  if abs(v_total) > 100000000000 then
    raise exception 'amount_out_of_range' using errcode = '22023';
  end if;

  v_kind := case when v_total < 0 then 'refund' else 'expense' end;

  if v_current.id is null then
    insert into public.transactions
      (user_id, kind, amount_minor, currency, purchase_date, purchase_time, merchant, note)
    values (v_user, v_kind, -v_total, v_currency, v_date, v_time, v_merchant, v_note)
    returning id into v_transaction;
    insert into public.receipts (id, user_id, transaction_id, scan_id, payload_hash)
    values (v_id, v_user, v_transaction, v_scan, v_hash);
    v_version := 1;
  else
    v_transaction := v_current.transaction_id;
    v_version := v_current.version + 1;
    update public.transactions set kind = v_kind, amount_minor = -v_total, currency = v_currency,
      purchase_date = v_date, purchase_time = v_time, merchant = v_merchant, note = v_note
    where id = v_transaction;
    update public.receipts set version = v_version, payload_hash = v_hash where id = v_id;
    delete from public.receipt_items where receipt_id = v_id;
    delete from public.transaction_allocations where transaction_id = v_transaction;
  end if;

  insert into public.receipt_items (receipt_id, position, title, original_title, quantity, unit,
    unit_price, discount_minor, amount_minor, category_id, omitted)
  select v_id, n, btrim(i ->> 'title'), i ->> 'original_title', (i ->> 'quantity')::numeric, i ->> 'unit',
    (i ->> 'unit_price')::numeric, (i ->> 'discount_minor')::bigint, (i ->> 'amount_minor')::bigint,
    i ->> 'category_id', coalesce((i ->> 'omitted')::boolean, false)
  from jsonb_array_elements(v_items) with ordinality as e (i, n);

  insert into public.transaction_allocations (transaction_id, category_id, amount_minor)
  select v_transaction, category_id, -sum(amount_minor)
  from public.receipt_items where receipt_id = v_id and not omitted
  group by category_id;

  return jsonb_build_object('id', v_id, 'version', v_version);
end $$;
revoke all on function public.save_receipt(jsonb) from public, anon;
grant execute on function public.save_receipt(jsonb) to authenticated;

-- Called only by the scanner, before any paid request. Decides whether a scan may start.
create function public.begin_scan(
  p_user uuid, p_id uuid, p_hash text, p_path text, p_user_daily integer, p_total_daily integer
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_scan public.scans;
  v_since timestamptz := date_trunc('day', now(), 'UTC');
begin
  perform pg_advisory_xact_lock(hashtextextended('finecy-scan-quota', 0));

  select * into v_scan from public.scans where id = p_id;
  if found then
    if v_scan.user_id <> p_user or v_scan.image_hash <> p_hash then
      return jsonb_build_object('state', 'conflict');
    end if;
    if v_scan.status = 'ready' then
      return jsonb_build_object('state', 'ready', 'extraction', v_scan.extraction);
    end if;
    if v_scan.status = 'processing' and v_scan.updated_at > now() - interval '3 minutes' then
      return jsonb_build_object('state', 'processing');
    end if;
    if v_scan.attempts >= 5 then
      return jsonb_build_object('state', 'too_many_attempts');
    end if;
  end if;

  if (select coalesce(sum(attempts), 0) from public.scans
      where user_id = p_user and updated_at >= v_since) >= p_user_daily
     or (select coalesce(sum(attempts), 0) from public.scans
      where updated_at >= v_since) >= p_total_daily then
    return jsonb_build_object('state', 'daily_limit');
  end if;

  if v_scan.id is null then
    insert into public.scans (id, user_id, image_hash, image_path) values (p_id, p_user, p_hash, p_path);
  else
    update public.scans set status = 'processing', attempts = attempts + 1, error_code = null where id = p_id;
  end if;

  return jsonb_build_object('state', 'started', 'already_saved', exists (
    select 1 from public.scans s join public.receipts r on r.scan_id = s.id
    where s.user_id = p_user and s.image_hash = p_hash));
end $$;
revoke all on function public.begin_scan(uuid, uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.begin_scan(uuid, uuid, text, text, integer, integer) to service_role;

create trigger touch_scans before update on public.scans
  for each row execute function private.touch_updated_at();
create trigger touch_transactions before update on public.transactions
  for each row execute function private.touch_updated_at();
create trigger touch_receipts before update on public.receipts
  for each row execute function private.touch_updated_at();
