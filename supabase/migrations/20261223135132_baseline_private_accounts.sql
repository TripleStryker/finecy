-- Tables the existing app expects, private to each user from the start.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  updated_at timestamptz default now()
);

create table public.invoices (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text,
  note text,
  date_time timestamptz,
  categories jsonb,
  original_data jsonb,
  picture_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_user_date_idx on public.invoices (user_id, date_time desc);

alter table public.profiles enable row level security;
alter table public.invoices enable row level security;

revoke all on public.profiles, public.invoices from anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Read own invoices" on public.invoices
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own invoices" on public.invoices
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own invoices" on public.invoices
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own invoices" on public.invoices
  for delete to authenticated using ((select auth.uid()) = user_id);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
revoke all on function private.create_profile() from public, anon, authenticated;
create trigger create_profile_after_signup after insert on auth.users
  for each row execute function private.create_profile();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger touch_profiles before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger touch_invoices before update on public.invoices
  for each row execute function private.touch_updated_at();

-- Receipt images live in a private bucket, under a folder named after the owner.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 10485760, array['image/webp', 'image/jpeg', 'image/png']);
create policy "Read own receipt images" on storage.objects
  for select to authenticated
  using (bucket_id = 'invoices' and (storage.foldername(name))[1] = (select auth.uid())::text);
