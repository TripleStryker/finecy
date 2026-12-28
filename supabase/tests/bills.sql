-- Checks expected expenses. Leaves nothing behind.
-- Run against a database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/bills.sql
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
create function pg_temp.rent(id text) returns jsonb language sql as $$
  select jsonb_build_object('id', id, 'version', 0, 'merchant', 'Rent', 'purchase_date', current_date,
    'currency', 'EUR', 'total_minor', 50000, 'items', jsonb_build_array(
      jsonb_build_object('title', 'Rent', 'amount_minor', 50000, 'category_id', 'other')))
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare
  rent uuid := '30000000-0000-4000-8000-000000000001';
  paid text := '10000000-0000-4000-8000-000000000001';
begin
  perform public.save_bill(rent, ' Rent ', 45000, 'other', 'month', current_date);
  perform public.save_bill(rent, 'Rent', 50000, 'other', 'month', current_date);
  assert (select count(*) = 1 and min(amount_minor) = 50000 and min(name) = 'Rent' from public.bills);
  perform pg_temp.fails(format('select public.save_bill(%L, ''x'', 1, ''other'', ''day'', current_date)', rent), 'missing_field');
  perform pg_temp.fails(format('select public.save_bill(%L, ''x'', 0, ''other'', ''week'', current_date)', rent), 'amount_out_of_range');
  perform pg_temp.fails(format('select public.save_bill(%L, ''x'', 1, ''deposits'', ''week'', current_date)', rent), 'category_not_allowed');
  perform pg_temp.fails(format('select public.save_bill(%L, ''x'', 1, ''other'', ''week'', current_date - 500)', rent), 'date_out_of_range');

  perform public.accept_bill(rent, current_date, pg_temp.rent(paid));
  perform public.accept_bill(rent, current_date, pg_temp.rent(paid));
  assert (select count(*) from public.transactions) = 1, 'a repeated tap is paid once';
  perform pg_temp.fails(format('select public.accept_bill(%L, current_date, pg_temp.rent(%L))', rent,
    '10000000-0000-4000-8000-000000000002'), 'already_done');
  assert (select count(*) from public.transactions) = 1, 'a second acceptance leaves no spending behind';
  perform public.skip_bill(rent, current_date, false);
  perform public.skip_bill(rent, current_date, true);
  assert (select receipt_id is not null from public.bill_marks), 'skipping does not touch an accepted one';

  perform public.save_receipt(pg_temp.rent('10000000-0000-4000-8000-000000000009'));
  perform public.accept_bill(rent, current_date + 60, pg_temp.rent('10000000-0000-4000-8000-000000000004'));
  perform public.undo_bill_payment(rent, current_date + 60);
  perform public.undo_bill_payment(rent, current_date + 60); -- a repeated tap does nothing
  assert (select count(*) = 2 and bool_and(id::text not like '%4') from public.receipts)
    and (select count(*) from public.transactions) = 2, 'only that payment is removed';
  assert (select count(*) from public.bill_marks) = 1, 'its due date waits again';

  perform public.skip_bill(rent, current_date + 30, true);
  perform public.skip_bill(rent, current_date + 30, true);
  perform public.undo_bill_payment(rent, current_date + 30);
  assert (select count(*) from public.bill_marks) = 2;
  perform public.skip_bill(rent, current_date + 30, false);
  assert (select count(*) from public.bill_marks) = 1;
  perform pg_temp.fails('insert into public.bill_marks (bill_id, due_on) select id, ''2026-01-01'' from public.bills', 'permission denied');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare rent uuid := '30000000-0000-4000-8000-000000000001'; begin
  assert (select count(*) from public.bills) = 0 and (select count(*) from public.bill_marks) = 0, 'another person sees nothing';
  perform pg_temp.fails(format('select public.save_bill(%L, ''x'', 1, ''other'', ''week'', current_date)', rent), 'not_found');
  perform pg_temp.fails(format('select public.skip_bill(%L, current_date, true)', rent), 'not_found');
  perform pg_temp.fails(format('select public.accept_bill(%L, current_date, pg_temp.rent(%L))', rent,
    '10000000-0000-4000-8000-000000000003'), 'not_found');
  perform pg_temp.fails(format('select public.undo_bill_payment(%L, current_date)', rent), 'not_found');
  perform public.delete_bill(rent);
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from public.bills) = 1, 'another person cannot delete it';
  perform public.delete_bill('30000000-0000-4000-8000-000000000001');
  assert (select count(*) from public.bills) = 0 and (select count(*) from public.bill_marks) = 0;
  assert (select count(*) from public.receipts) = 2, 'accepted spending stays';
  perform public.save_bill('30000000-0000-4000-8000-000000000002', 'Sport', 1500, 'leisure', 'week', current_date);
end $$;

set local role anon;
do $$ begin
  perform pg_temp.fails('select public.save_bill(gen_random_uuid(), ''x'', 1, ''other'', ''week'', current_date)', 'permission denied');
  perform pg_temp.fails('select public.accept_bill(gen_random_uuid(), current_date, ''{}'')', 'permission denied');
  perform pg_temp.fails('select public.skip_bill(gen_random_uuid(), current_date, true)', 'permission denied');
  perform pg_temp.fails('select public.undo_bill_payment(gen_random_uuid(), current_date)', 'permission denied');
  perform pg_temp.fails('select public.delete_bill(gen_random_uuid())', 'permission denied');
end $$;
reset role;
delete from auth.users where email = 'a@example.test';
do $$ begin
  assert not exists (select 1 from public.bills where user_id = '00000000-0000-4000-8000-00000000000a'), 'they go with the account';
end $$;
rollback;
select 'all bill checks passed' as result;
