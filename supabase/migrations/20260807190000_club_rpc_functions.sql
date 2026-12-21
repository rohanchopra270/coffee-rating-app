-- Coffee Connoisseur — club creation / invite-code joining
--
-- `clubs` is member-only readable (see 20260807163900_schema_and_rls.sql),
-- which means a non-member can never plain-SELECT a club by invite_code to
-- join it, and a plain client-side INSERT into clubs can't also atomically
-- insert the creator's own club_members owner row. Both need a privileged
-- path — hence these SECURITY DEFINER functions. Each does its own
-- authorization from auth.uid() internally, since SECURITY DEFINER bypasses
-- RLS entirely.

create or replace function public.create_club(p_name text)
returns public.clubs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club public.clubs;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'Club name is required';
  end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    begin
      insert into public.clubs (name, created_by, invite_code)
      values (trim(p_name), auth.uid(), v_code)
      returning * into v_club;
      exit;
    exception when unique_violation then
      -- invite_code collision, try again with a fresh code
    end;
  end loop;

  insert into public.club_members (club_id, user_id, role)
  values (v_club.id, auth.uid(), 'owner');

  return v_club;
end;
$$;

revoke all on function public.create_club(text) from public;
grant execute on function public.create_club(text) to authenticated;

create or replace function public.join_club(p_invite_code text)
returns public.clubs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club public.clubs;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_club
  from public.clubs
  where invite_code = upper(trim(p_invite_code));

  if not found then
    raise exception 'Invalid invite code';
  end if;

  insert into public.club_members (club_id, user_id, role)
  values (v_club.id, auth.uid(), 'member')
  on conflict (club_id, user_id) do nothing;

  return v_club;
end;
$$;

revoke all on function public.join_club(text) from public;
grant execute on function public.join_club(text) to authenticated;

create or replace function public.regenerate_invite_code(p_club_id uuid)
returns public.clubs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club public.clubs;
  v_code text;
begin
  if not exists (
    select 1 from public.club_members
    where club_id = p_club_id and user_id = auth.uid() and role = 'owner'
  ) then
    raise exception 'Only the club owner can regenerate the invite code';
  end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    begin
      update public.clubs set invite_code = v_code where id = p_club_id
      returning * into v_club;
      exit;
    exception when unique_violation then
    end;
  end loop;

  return v_club;
end;
$$;

revoke all on function public.regenerate_invite_code(uuid) from public;
grant execute on function public.regenerate_invite_code(uuid) to authenticated;
