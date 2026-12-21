-- Coffee Connoisseur — one-time post-onboarding welcome screen
--
-- The new /welcome route is a first-run walkthrough (app concept, how to
-- log an entry, the bean colour ramp, Coffee Clubs) — content meant to be
-- seen exactly once, not on every login. profiles.welcomed_at tracks that,
-- null until dismissed, mirroring how the existing onboarding/profile gate
-- already uses "does a profiles row exist" the same way. Server-enforced in
-- middleware rather than a client-side flag: this is a PWA people add to
-- their home screen, sometimes on more than one device, and a localStorage
-- flag would just show the screen again on each new install.
--
-- No RLS change needed — profiles_update_own already permits a user to
-- update any column on their own row; this adds a column, not a new access
-- pattern.

alter table public.profiles
  add column welcomed_at timestamptz;
