-- Takes back one accepted payment: its spending is removed, and the due date waits for a decision again.
create function public.undo_bill_payment(p_bill_id uuid, p_due_on date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.bills where id = p_bill_id and user_id = auth.uid()) then
    raise exception 'not_found' using errcode = '42501';
  end if;

  -- The receipt and the mark go with it.
  delete from public.transactions t
  using public.receipts r, public.bill_marks m
  where m.bill_id = p_bill_id and m.due_on = p_due_on and r.id = m.receipt_id
    and t.id = r.transaction_id and t.user_id = auth.uid();
end $$;
revoke all on function public.undo_bill_payment(uuid, date) from public, anon;
grant execute on function public.undo_bill_payment(uuid, date) to authenticated;
