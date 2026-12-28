-- Users can change only the categories of their own invoices
grant update (categories) on public.invoices to authenticated;

create policy "Users can update their own invoices."
  on public.invoices for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
