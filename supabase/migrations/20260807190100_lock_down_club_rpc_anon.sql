-- Supabase's default privileges grant `anon` a direct EXECUTE grant on new
-- functions in `public` (separate from the PUBLIC pseudo-role), so
-- `revoke all ... from public` in the previous migration didn't actually
-- strip anon's access. These functions insert club_members rows keyed off
-- auth.uid(), which is null for anon — so anon could only ever hit the
-- "Not authenticated" exception — but revoke explicitly anyway so the grant
-- table matches intent and the security advisor is accurate.

revoke execute on function public.create_club(text) from anon;
revoke execute on function public.join_club(text) from anon;
revoke execute on function public.regenerate_invite_code(uuid) from anon;
