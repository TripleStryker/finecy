-- A scan the person decided not to save: what was read from it is erased and its photo may be deleted.
-- The row stays, because the daily scan limits count it.
create function public.discard_scan(p_id uuid) returns text -- the photo to delete, or null if there is none
language plpgsql security definer set search_path = '' as $$
declare
  v_path text;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  update public.scans s set status = 'failed', extraction = null, error_code = 'discarded'
  where s.id = p_id and s.user_id = auth.uid()
    and not exists (select 1 from public.receipts r where r.scan_id = s.id)
  returning s.image_path into v_path;
  return v_path;
end $$;
revoke all on function public.discard_scan(uuid) from public, anon;
grant execute on function public.discard_scan(uuid) to authenticated;

create policy "Delete photos of own discarded scans" on storage.objects
  for delete to authenticated using (bucket_id = 'invoices' and exists (
    select 1 from public.scans s where s.image_path = objects.name
      and s.user_id = (select auth.uid()) and s.error_code = 'discarded'));
