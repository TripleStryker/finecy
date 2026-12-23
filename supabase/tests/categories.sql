-- Checks own categories and remembered corrections. Leaves nothing behind.
-- Run against a database that has all migrations: psql -v ON_ERROR_STOP=1 -f supabase/tests/categories.sql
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
do $$ declare pets text; treats text; begin
  pets := public.save_category(null, ' Pets ');
  treats := public.save_category(null, 'Treats', pets);
  insert into ids values ('pets', pets), ('treats', treats);
  assert (select name from public.categories where id = pets) = 'Pets';
  perform public.save_category(null, 'Kohuke', 'food');
  perform pg_temp.fails('select public.save_category(null, ''pets'')', 'name_taken');
  perform pg_temp.fails('select public.save_category(null, ''GROCERIES'')', 'name_taken');
  perform pg_temp.fails('select public.save_category(null, ''  '')', 'bad_name');
  perform pg_temp.fails(format('select public.save_category(null, %L)', E'a\nb'), 'bad_name');
  perform pg_temp.fails(format('select public.save_category(null, ''Third'', %L)', treats), 'category_not_allowed');
  perform pg_temp.fails('select public.save_category(null, ''x'', ''deposits'')', 'category_not_allowed');
  perform pg_temp.fails('select public.save_category(''food'', ''Mine now'')', 'category_not_allowed');
  assert public.save_category(pets, 'Dog') = pets;

  perform public.remember_categories(jsonb_build_array(
    jsonb_build_object('kind', 'item', 'key', 'bone', 'label', 'Bone', 'category_id', treats),
    jsonb_build_object('kind', 'place', 'key', 'kebaboom', 'label', 'Kebaboom', 'category_id', 'food_delivery')));
  perform public.remember_categories('[{"kind":"place","key":"kebaboom","label":"Kebaboom","category_id":"food_delivery","always":true}]');
  assert (select always from public.category_memory where key = 'kebaboom');
  assert (select count(*) from public.category_memory) = 2, 'a repeat replaces the entry';
  perform pg_temp.fails('select public.remember_categories(''[{"kind":"other","key":"x","label":"x","category_id":"food"}]'')', 'check constraint');
  perform pg_temp.fails('insert into public.category_memory (user_id, kind, key, label, category_id) values (auth.uid(), ''item'', ''x'', ''x'', ''food'')', 'permission denied');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ declare pets text := (select id from ids where name = 'pets'); begin
  assert (select count(*) from public.categories where user_id is not null) = 0
    and (select count(*) from public.category_memory) = 0, 'another person sees nothing';
  perform pg_temp.fails(format('select public.save_category(%L, ''Stolen'')', pets), 'category_not_allowed');
  perform pg_temp.fails(format('select public.save_category(null, ''Sub'', %L)', pets), 'category_not_allowed');
  perform pg_temp.fails(format('select public.remember_categories(''[{"kind":"item","key":"x","label":"x","category_id":"%s"}]'')', pets), 'category_not_allowed');
  perform public.remember_categories('[{"kind":"place","key":"kebaboom","category_id":null}]');
  perform public.save_category(null, 'Pets');
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$ declare pets text := (select id from ids where name = 'pets'); begin
  assert (select count(*) from public.category_memory) = 2, 'another person cannot make me forget';
  perform public.save_category(pets, 'Dog', null, true);
  assert (select count(*) from public.categories where archived) = 2, 'its subcategory is hidden too';
  assert (select count(*) from public.category_memory) = 1, 'memory of a removed category is forgotten';
  perform public.save_category(null, 'Dog');
  perform public.remember_categories('[{"kind":"place","key":"kebaboom","category_id":null}]');
  assert (select count(*) from public.category_memory) = 0;
end $$;

set local role anon;
do $$ begin
  perform pg_temp.fails('select public.save_category(null, ''x'')', 'permission denied');
  perform pg_temp.fails('select public.remember_categories(''[]'')', 'permission denied');
end $$;
reset role;
rollback;
select 'all category checks passed' as result;
