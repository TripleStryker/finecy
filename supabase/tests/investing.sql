-- Checks investing. Leaves nothing behind.
-- Run against a database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/investing.sql
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');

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
  plan uuid := '30000000-0000-4000-8000-000000000001';
  rent uuid := '30000000-0000-4000-8000-000000000002';
  one uuid := '20000000-0000-4000-8000-000000000001';
  two uuid := '20000000-0000-4000-8000-000000000002';
  income uuid := '20000000-0000-4000-8000-000000000003';
begin
  assert (select not investing and not weekly_amount from public.profiles), 'off until it is turned on';
  update public.profiles set investing = true;
  assert (select count(*) = 1 and bool_and(investing) from public.profiles);

  perform public.save_investment(one, ' Fund ', current_date, -5000);
  perform public.save_investment(one, 'Fund', current_date, -6000);
  assert (select count(*) = 1 and min(amount_minor) = -6000 and min(kind) = 'investment' and min(merchant) = 'Fund'
    from public.transactions), 'a repeated save counts once';
  perform public.save_investment(two, 'Fund', current_date, 2000);
  perform pg_temp.fails(format('select public.save_investment(%L, ''x'', current_date, 0)', two), 'amount_out_of_range');
  perform pg_temp.fails(format('select public.save_investment(%L, ''x'', current_date + 9, 1)', two), 'date_out_of_range');
  perform public.save_income(income, 'Salary', current_date, 100);
  perform pg_temp.fails(format('select public.save_investment(%L, ''x'', current_date, 1)', income), 'not_found');
  perform public.delete_investment(income);
  assert (select count(*) from public.transactions) = 3, 'only investments are removed this way';
  perform pg_temp.fails(format('select public.save_income(%L, ''x'', current_date, 1)', two), 'not_found');
  perform public.delete_investment(two);
  perform public.delete_investment(two);
  assert (select count(*) from public.transactions) = 2;

  perform public.save_investment_plan(plan, 'Fund', 5000, 'month', current_date);
  perform public.save_investment_plan(plan, 'Fund', 7000, 'month', current_date);
  assert (select count(*) = 1 and min(amount_minor) = 7000 and min(category_id) is null from public.bills);
  perform public.save_bill(rent, 'Rent', 50000, 'other', 'month', current_date);
  perform pg_temp.fails(format('select public.save_investment_plan(%L, ''x'', 1, ''week'', current_date)', rent), 'not_found');
  perform pg_temp.fails(format('select public.accept_investment(%L, current_date, %L, ''x'', current_date, -1)', rent, two), 'not_found');

  perform public.accept_investment(plan, current_date, two, 'Fund', current_date, -7000);
  perform public.accept_investment(plan, current_date, two, 'Fund', current_date, -7000);
  perform pg_temp.fails(format('select public.accept_investment(%L, current_date, %L, ''Fund'', current_date, -7000)', plan,
    '20000000-0000-4000-8000-000000000009'), 'already_done');
  assert (select count(*) from public.transactions) = 3, 'invested once';
  perform public.skip_bill(plan, current_date, false);
  assert (select count(*) from public.bill_marks) = 1, 'taking a skip back does not touch an accepted one';
  perform public.undo_bill_payment(plan, current_date);
  assert (select count(*) from public.transactions) = 2 and (select count(*) from public.bill_marks) = 0, 'undone';
  perform public.skip_bill(plan, current_date, true);
  perform public.skip_bill(plan, current_date, false);
  assert (select count(*) from public.bill_marks) = 0;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare
  plan uuid := '30000000-0000-4000-8000-000000000001';
  one uuid := '20000000-0000-4000-8000-000000000001';
begin
  update public.profiles set investing = false;
  perform pg_temp.fails(format('select public.save_investment(%L, ''x'', current_date, -1)', one), 'not_found');
  perform pg_temp.fails(format('select public.save_investment_plan(%L, ''x'', 1, ''week'', current_date)', plan), 'not_found');
  perform pg_temp.fails(format('select public.accept_investment(%L, current_date, %L, ''x'', current_date, -1)', plan,
    '20000000-0000-4000-8000-000000000008'), 'not_found');
  perform public.delete_investment(one);
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ begin
  assert (select bool_and(investing) from public.profiles), 'another person cannot turn it off';
  assert (select count(*) from public.transactions where kind = 'investment') = 1, 'or delete an investment';
end $$;

set local role anon;
do $$ begin
  perform pg_temp.fails('select public.save_investment(gen_random_uuid(), ''x'', current_date, -1)', 'permission denied');
  perform pg_temp.fails('select public.delete_investment(gen_random_uuid())', 'permission denied');
  perform pg_temp.fails('select public.save_investment_plan(gen_random_uuid(), ''x'', 1, ''week'', current_date)', 'permission denied');
  perform pg_temp.fails('select public.accept_investment(gen_random_uuid(), current_date, gen_random_uuid(), ''x'', current_date, -1)', 'permission denied');
end $$;
rollback;
select 'all investing checks passed' as result;
