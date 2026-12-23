-- People can make their own categories, and the app remembers where they moved an item or a shop.
grant select on public.categories to service_role; -- the scanner offers a person their own categories

create unique index categories_own_name_idx on public.categories
  (user_id, coalesce(parent_id, ''), lower(name)) where user_id is not null and not archived;

-- Creates, renames or removes one of the person's own categories. Removing only hides it,
-- so spending that already uses it stays where it is.
create function public.save_category(
  p_id text, p_name text, p_parent_id text default null, p_archived boolean default false
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(p_name);
  v_parent text := p_parent_id;
  v_id text := p_id;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if v_name is null or char_length(v_name) not between 1 and 40 or v_name ~ '[[:cntrl:]]' then
    raise exception 'bad_name' using errcode = '22023';
  end if;

  -- One change at a time per person, so the limit and the name check hold.
  perform pg_advisory_xact_lock(hashtextextended('categories' || v_user::text, 0));

  if v_id is not null then
    select parent_id into v_parent from public.categories where id = v_id and user_id = v_user;
    if not found then
      raise exception 'category_not_allowed' using errcode = '42501';
    end if;
  elsif v_parent is not null and not exists (
    select 1 from public.categories where id = v_parent and parent_id is null and not archived
      and (user_id is null or user_id = v_user) and id not in ('deposits', 'adjustment')) then
    raise exception 'category_not_allowed' using errcode = '42501';
  end if;

  if not p_archived and exists (
    select 1 from public.categories where lower(name) = lower(v_name) and not archived
      and parent_id is not distinct from v_parent and id is distinct from v_id
      and (user_id is null or user_id = v_user)) then
    raise exception 'name_taken' using errcode = '22023';
  end if;

  if v_id is null then
    if (select count(*) from public.categories where user_id = v_user) >= 200 then
      raise exception 'too_many_categories' using errcode = '22023';
    end if;
    v_id := 'own_' || replace(gen_random_uuid()::text, '-', '');
    insert into public.categories (id, user_id, parent_id, name) values (v_id, v_user, v_parent, v_name);
  else
    update public.categories set name = v_name, archived = p_archived where id = v_id;
    if p_archived then
      update public.categories set archived = true where parent_id = v_id and user_id = v_user;
      delete from public.category_memory m using public.categories c
      where m.user_id = v_user and c.id = m.category_id and c.archived;
    end if;
  end if;

  return v_id;
end $$;
revoke all on function public.save_category(text, text, text, boolean) from public, anon;
grant execute on function public.save_category(text, text, text, boolean) to authenticated;

-- Where a person last moved an item (by its printed name) or everything from a place.
create table public.category_memory (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('item', 'place')),
  key text not null check (char_length(key) between 1 and 200),
  label text not null check (char_length(label) between 1 and 200),
  category_id text not null references public.categories (id),
  always boolean not null default false, -- true once the person agreed to stop being asked
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
create index category_memory_category_idx on public.category_memory (category_id);
alter table public.category_memory enable row level security;
revoke all on public.category_memory from anon, authenticated;
grant select on public.category_memory to authenticated;
create policy "Read own category memory" on public.category_memory
  for select to authenticated using (user_id = (select auth.uid()));

-- Takes a list of {kind, key, label, category_id, always}. A null category_id forgets that entry.
create function public.remember_categories(p_entries jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_entry jsonb;
begin
  if v_user is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) > 301 then
    raise exception 'bad_entries' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('categories' || v_user::text, 0));

  for v_entry in select * from jsonb_array_elements(p_entries) loop
    if v_entry ->> 'category_id' is null then
      delete from public.category_memory
      where user_id = v_user and kind = v_entry ->> 'kind' and key = v_entry ->> 'key';
      continue;
    end if;
    if not exists (select 1 from public.categories where id = v_entry ->> 'category_id'
      and not archived and (user_id is null or user_id = v_user)) then
      raise exception 'category_not_allowed' using errcode = '42501';
    end if;
    insert into public.category_memory (user_id, kind, key, label, category_id, always)
    values (v_user, v_entry ->> 'kind', v_entry ->> 'key', btrim(v_entry ->> 'label'),
      v_entry ->> 'category_id', coalesce((v_entry ->> 'always')::boolean, false))
    on conflict (user_id, kind, key) do update
      set label = excluded.label, category_id = excluded.category_id, always = excluded.always, updated_at = now();
  end loop;

  if (select count(*) from public.category_memory where user_id = v_user) > 5000 then
    raise exception 'too_many_entries' using errcode = '22023';
  end if;
end $$;
revoke all on function public.remember_categories(jsonb) from public, anon;
grant execute on function public.remember_categories(jsonb) to authenticated;
