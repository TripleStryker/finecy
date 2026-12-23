-- Checks that only an unsaved scan can be discarded, by its owner. Leaves nothing behind.
-- Run against a local database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/discard.sql
-- Supabase itself refuses to delete photos with SQL, so this one can't run online.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.scans (id, user_id, status, image_path, image_hash, extraction) values
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'ready',
    '00000000-0000-4000-8000-00000000000a/1.jpg', 'h1', '{"x":1}'),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'ready',
    '00000000-0000-4000-8000-00000000000a/2.jpg', 'h2', '{"x":2}');
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant select, delete on storage.objects to authenticated;
insert into storage.objects (bucket_id, name) select 'invoices', image_path from public.scans;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ begin
  assert public.discard_scan('20000000-0000-4000-8000-000000000001') is null, 'another person cannot discard it';
  delete from storage.objects;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from storage.objects) = 2, 'another person cannot delete my photos';
  perform public.save_receipt(jsonb_build_object('id', '20000000-0000-4000-8000-000000000002', 'version', 0,
    'scan_id', '20000000-0000-4000-8000-000000000002', 'merchant', 'Shop', 'purchase_date', current_date,
    'currency', 'EUR', 'total_minor', 100, 'items', jsonb_build_array(
      jsonb_build_object('title', 'Bread', 'amount_minor', 100, 'category_id', 'bread'))));
  assert public.discard_scan('20000000-0000-4000-8000-000000000002') is null, 'a saved receipt keeps its scan';
  delete from storage.objects;
  assert (select count(*) from storage.objects) = 2, 'photos stay until their scan is discarded';
  assert public.discard_scan('20000000-0000-4000-8000-000000000001') = '00000000-0000-4000-8000-00000000000a/1.jpg';
  assert public.discard_scan('20000000-0000-4000-8000-000000000001') is not null, 'a repeat is safe';
  delete from storage.objects;
  assert (select string_agg(name, ',') from storage.objects) = '00000000-0000-4000-8000-00000000000a/2.jpg';
  assert (select extraction is null and status = 'failed' from public.scans where error_code = 'discarded');
  assert (select extraction is not null from public.scans where error_code is null);
end $$;

set local role anon;
do $$ begin
  perform public.discard_scan(gen_random_uuid());
  raise exception 'callable without signing in' using errcode = 'P0099';
exception when insufficient_privilege then null; end $$;
reset role;
rollback;
select 'all discard checks passed' as result;
