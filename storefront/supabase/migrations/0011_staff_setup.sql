-- One-time links for setting a staff password without email.
--
-- Staff sign-in must not depend on mail delivery. E-MARK Pay already learned
-- this — a counter cannot wait on rate-limited SMTP — and the storefront hit
-- the same wall from the other side: the Supabase magic-link template was
-- sending a link where the app asked for a code, and with no password on file
-- there was no way in at all.
--
-- This is the ordinary password-reset shape, restricted hard:
--   * the raw token is never stored, only its SHA-256, so a leak of this table
--     grants nothing
--   * single use — `used_at` is set the moment it is spent
--   * short lived
--   * only ever issued for an address that already has access, so the token
--     grants a password on an account, never the account itself
--
-- See src/lib/staff-setup.ts.
create table if not exists public.staff_setup (
  token_hash text primary key,
  email      text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

create index if not exists staff_setup_email_idx on public.staff_setup (email, expires_at desc);

alter table public.staff_setup enable row level security;

comment on table public.staff_setup is
  'Single-use, hashed, expiring tokens that let a staff member choose a password without an email round-trip.';
