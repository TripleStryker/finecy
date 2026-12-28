-- Users can delete their own invoices
grant delete on public.invoices to authenticated;

create policy "Users can delete their own invoices."
  on public.invoices for delete to authenticated
  using ((select auth.uid()) = user_id);
