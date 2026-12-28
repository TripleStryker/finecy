-- Checks saving, repeat saves, ownership and scan limits. Leaves nothing behind.
-- Run against a database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/receipts.sql
begin;
create temp table base (p jsonb) on commit drop;
grant all on base to authenticated;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.categories (id, user_id, name) values ('b-private', '00000000-0000-4000-8000-00000000000b', 'B only');
insert into base values ('{"id":"10000000-0000-4000-8000-000000000001","version":0,"merchant":"Test shop","currency":"EUR",
  "purchase_date":"2026-12-01","total_minor":2500,"items":[
  {"title":"Food","amount_minor":700,"category_id":"food","quantity":"0.456","unit":"kg"},
  {"title":"Cleaning","amount_minor":1800,"category_id":"shopping"},
  {"title":"Removed","amount_minor":999,"category_id":"other","omitted":true}]}');

create function pg_temp.fails(call jsonb, expected text) returns void language plpgsql as $$
begin
  perform public.save_receipt(call);
  raise exception 'should have failed with %', expected using errcode = 'P0099';
exception when sqlstate 'P0099' then raise;
  when others then if sqlerrm not like '%' || expected || '%' then raise; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare b jsonb := (select p from base); r jsonb; begin
  r := public.save_receipt(b);
  assert r ->> 'version' = '1';
  r := public.save_receipt(b); -- a second tap on Save
  assert r ->> 'version' = '1';
  assert (select count(*) from public.transactions) = 1, 'one expense';
  assert (select amount_minor from public.transactions) = -2500, 'expense is negative';
  assert (select sum(amount_minor) from public.transaction_allocations) = -2500, 'split adds up';
  assert (select count(*) from public.transaction_allocations) = 2, 'removed line is not counted';
  assert (select count(*) from public.receipt_items) = 3, 'removed line is kept as evidence';

  -- Correct food to 8.00 and the total to 26.00: the same expense changes.
  r := public.save_receipt(jsonb_set(jsonb_set(jsonb_set(b, '{items,0,amount_minor}', '800'), '{total_minor}', '2600'), '{version}', '1'));
  assert r ->> 'version' = '2';
  assert (select count(*) from public.transactions) = 1 and (select amount_minor from public.transactions) = -2600;
  perform pg_temp.fails(b, 'version_conflict'); -- an older screen must not overwrite it

  b := jsonb_set(b, '{id}', '"10000000-0000-4000-8000-000000000002"');
  perform pg_temp.fails(jsonb_set(b, '{total_minor}', '2510'), 'total_mismatch');
  perform pg_temp.fails(jsonb_set(b, '{items,0,category_id}', '"b-private"'), 'category_not_allowed');
  perform pg_temp.fails(b - 'purchase_date', 'missing_field');
  perform pg_temp.fails(b - 'currency', 'missing_field');
  perform pg_temp.fails(jsonb_set(b, '{purchase_date}', '"2099-01-01"'), 'date_out_of_range');
  perform pg_temp.fails(jsonb_set(b, '{items,1,title}', '""'), 'check constraint'); -- fails last, so everything rolls back
  assert (select count(*) from public.receipts) = 1, 'failed saves leave nothing';

  -- Bottles returned for cash: a refund, not income.
  perform public.save_receipt('{"id":"10000000-0000-4000-8000-000000000003","version":0,"merchant":"Test shop","currency":"EUR",
    "purchase_date":"2026-12-02","total_minor":-50,"items":[{"title":"Bottles","amount_minor":-50,"category_id":"deposits"}]}');
  assert (select kind from public.transactions where amount_minor = 50) = 'refund';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare b jsonb := (select p from base); begin
  assert (select count(*) from public.receipts) = 0 and (select count(*) from public.transactions) = 0
    and (select count(*) from public.receipt_items) = 0 and (select count(*) from public.transaction_allocations) = 0,
    'another user sees nothing';
  perform pg_temp.fails(jsonb_set(b, '{version}', '2'), 'not_found');
  begin
    insert into public.transactions (user_id, kind, amount_minor, currency, purchase_date, merchant)
    values ('00000000-0000-4000-8000-00000000000b', 'expense', -1, 'EUR', '2026-12-01', 'x');
    raise exception 'direct write allowed' using errcode = 'P0099';
  exception when insufficient_privilege then null; end;
  begin
    perform public.begin_scan('00000000-0000-4000-8000-00000000000b', gen_random_uuid(), 'h', 'p', 9, 9);
    raise exception 'scan quota callable by users' using errcode = 'P0099';
  exception when insufficient_privilege then null; end;
end $$;

set local role service_role;
do $$ declare
  a uuid := '00000000-0000-4000-8000-00000000000a'; b uuid := '00000000-0000-4000-8000-00000000000b';
  s uuid := '20000000-0000-4000-8000-000000000001';
begin
  assert public.begin_scan(a, s, 'h1', 'p', 2, 3) ->> 'state' = 'started';
  assert public.begin_scan(a, s, 'h1', 'p', 2, 3) ->> 'state' = 'processing';
  assert public.begin_scan(a, s, 'h2', 'p', 2, 3) ->> 'state' = 'conflict', 'same id, other photo';
  assert public.begin_scan(b, s, 'h1', 'p', 2, 3) ->> 'state' = 'conflict', 'same id, other user';
  update public.scans set status = 'failed' where id = s;
  assert public.begin_scan(a, s, 'h1', 'p', 2, 3) ->> 'state' = 'started', 'retry after failure';
  assert public.begin_scan(a, gen_random_uuid(), 'h3', 'p', 2, 3) ->> 'state' = 'daily_limit', 'user limit';
  assert public.begin_scan(b, gen_random_uuid(), 'h4', 'p', 2, 3) ->> 'state' = 'started';
  assert public.begin_scan(b, gen_random_uuid(), 'h5', 'p', 2, 3) ->> 'state' = 'daily_limit', 'limit for everyone';
  update public.scans set status = 'ready', extraction = '{"x":1}' where id = s;
  assert public.begin_scan(a, s, 'h1', 'p', 2, 3) -> 'extraction' = '{"x":1}', 'finished scan is not paid for twice';
end $$;
reset role;
do $$ declare
  a uuid := '00000000-0000-4000-8000-00000000000a';
  bad record;
begin
  insert into public.categories (id, user_id, parent_id, name) values ('a-candy', a, 'food', 'Candy');
  for bad in select * from (values ('third level', 'sweets'), ('another person', 'b-private'), ('itself', 'x')) v (why, parent) loop
    begin
      insert into public.categories (id, user_id, parent_id, name) values ('x', a, bad.parent, 'x');
      raise exception 'allowed: %', bad.why using errcode = 'P0099';
    exception when sqlstate '22023' then null; end;
  end loop;
  begin
    update public.categories set parent_id = 'other' where id = 'food';
    raise exception 'moved a category that has subcategories' using errcode = 'P0099';
  exception when sqlstate '22023' then null; end;
end $$;
rollback;
select 'all receipt checks passed' as result;
