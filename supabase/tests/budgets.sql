-- Checks monthly budgets and income. Leaves nothing behind.
-- Run against a database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/budgets.sql
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');
create temp table ids (name text, id text) on commit drop;
grant all on ids to authenticated;

create function pg_temp.fails(call text, expected text) returns void language plpgsql as $$
begin
  execute call;
  raise exception 'should have failed with %: %', expected, call using errcode = 'P0099';
exception when sqlstate 'P0099' then raise;
  when others then if sqlerrm not like '%' || expected || '%' then raise; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare
  this_month date := date_trunc('month', current_date);
  income uuid := '10000000-0000-4000-8000-000000000001';
  spending uuid := '10000000-0000-4000-8000-000000000002';
  pets text;
begin
  perform public.save_budget(null, this_month, 50000);
  perform public.save_budget(null, this_month, 60000);
  assert (select amount_minor from public.budgets) = 60000, 'the budget for everything is replaced, not doubled';
  pets := public.save_category(null, 'Pets');
  insert into ids values ('pets', pets);
  perform public.save_budget(pets, this_month, 1000);
  perform public.save_budget('sweets', this_month, 1000);
  perform public.save_budget('sweets', this_month, null);
  assert (select count(*) from public.budgets) = 3;
  assert (select amount_minor is null from public.budgets where category_id = 'sweets');
  perform public.save_category(pets, 'Pets', null, true);
  perform pg_temp.fails(format('select public.save_budget(%L, %L, 1)', pets, this_month), 'category_not_allowed');
  perform public.save_budget(pets, this_month, null);
  perform pg_temp.fails(format('select public.save_budget(null, %L, 0)', this_month), 'amount_out_of_range');
  perform pg_temp.fails(format('select public.save_budget(null, %L, 1)', this_month - interval '2 months'), 'date_out_of_range');
  perform pg_temp.fails(format('select public.save_budget(null, %L, 1)', this_month + 14), 'date_out_of_range');
  perform pg_temp.fails(format('select public.save_budget(''deposits'', %L, 1)', this_month), 'category_not_allowed');
  perform pg_temp.fails('insert into public.budgets (user_id, from_month, amount_minor) values (auth.uid(), ''2026-01-01'', 1)', 'permission denied');

  perform public.save_income(income, ' Salary ', current_date, 150000);
  perform public.save_income(income, 'Salary', current_date, 160000);
  assert (select count(*) from public.transactions) = 1, 'a repeated save changes the same income';
  assert (select merchant = 'Salary' and amount_minor = 160000 and kind = 'income' from public.transactions);
  perform pg_temp.fails(format('select public.save_income(%L, ''x'', current_date, -5)', income), 'amount_out_of_range');
  perform pg_temp.fails(format('select public.save_income(%L, '' '', current_date, 5)', income), 'missing_field');
  perform pg_temp.fails(format('select public.save_income(%L, ''x'', current_date + 5, 5)', income), 'date_out_of_range');

  -- Spending typed by hand is a receipt with one item.
  perform public.save_receipt(jsonb_build_object('id', spending, 'version', 0, 'merchant', 'Rent',
    'purchase_date', current_date, 'currency', 'EUR', 'total_minor', 40000, 'items', jsonb_build_array(
      jsonb_build_object('title', 'Rent', 'amount_minor', 40000, 'category_id', 'other'))));
  insert into ids select 'spending', transaction_id::text from public.receipts where id = spending;
  perform pg_temp.fails(format('select public.save_income(%L, ''x'', current_date, 5)',
    (select id from ids where name = 'spending')), 'not_found');
  perform public.delete_income((select id::uuid from ids where name = 'spending'));
  assert (select count(*) from public.transactions) = 2, 'spending is never removed as income';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare
  income uuid := '10000000-0000-4000-8000-000000000001';
begin
  assert (select count(*) from public.budgets) = 0 and (select count(*) from public.transactions) = 0,
    'another person sees nothing';
  perform pg_temp.fails(format('select public.save_income(%L, ''x'', current_date, 5)', income), 'not_found');
  perform pg_temp.fails(format('select public.save_budget(%L, date_trunc(''month'', current_date)::date, 1)',
    (select id from ids where name = 'pets')), 'category_not_allowed');
  perform public.delete_income(income);
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare
  income uuid := '10000000-0000-4000-8000-000000000001';
begin
  assert (select amount_minor from public.transactions where id = income) = 160000, 'another person cannot change or remove it';
  perform public.delete_income(income);
  perform public.delete_income(income);
  assert (select count(*) from public.transactions) = 1;
end $$;

set local role anon;
do $$ begin
  perform pg_temp.fails('select public.save_budget(null, current_date, 1)', 'permission denied');
  perform pg_temp.fails('select public.save_income(gen_random_uuid(), ''x'', current_date, 1)', 'permission denied');
  perform pg_temp.fails('select public.delete_income(gen_random_uuid())', 'permission denied');
end $$;
reset role;
delete from auth.users where email = 'a@example.test';
do $$ begin
  assert not exists (
    select 1 from public.budgets where user_id = '00000000-0000-4000-8000-00000000000a'), 'budgets go with the account';
end $$;
rollback;
select 'all budget checks passed' as result;
