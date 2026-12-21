-- Coffee Connoisseur — only the person who added a cafe can rename or move it
--
-- Apply this AFTER the app that goes with it is deployed. Older builds rename
-- the cafe on every save, and would fail to log a coffee at one added by
-- somebody else.

drop policy if exists "cafes_update_authenticated" on public.cafes;
create policy "cafes_update_creator"
  on public.cafes for update
  to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()) and is_demo = (select public.is_guest()));
