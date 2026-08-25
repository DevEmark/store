-- Who works here.
--
-- Access to the internal tools was an environment variable, `OPS_EMAILS`. That
-- was the right call when the only internal screen was the trade desk and the
-- only user was the person who deployed the site: an env var is reviewed on
-- deploy, and a bad database row could not quietly grant anyone access.
--
-- It stops being the right call the moment a shop wants to onboard a colleague.
-- Adding a person meant editing a Vercel environment variable and redeploying
-- the storefront — which is to say it meant an engineer, for the most ordinary
-- administrative act a business performs. The gate was protecting a price list
-- by making it impossible to hire.
--
-- So the list moves here, and gains the two things an env var could never have:
--
--   Roles. `OPS_EMAILS` was one flat tier — anyone who could open the till could
--   also rewrite the homepage and change every price. A person on the shop floor
--   needs the counter and the trade queue and nothing else.
--
--   A record. Who added whom, and when. `added_by` is the column that makes the
--   answer to "why does this person have access?" something other than a shrug.
--
-- `OPS_EMAILS` still works and still means owner. It is the bootstrap: the first
-- person has to get in somehow, and an empty table must never mean an unopenable
-- door. See src/lib/ops.ts — the env list is unioned with this table, never
-- replaced by it, so no sequence of clicks in the browser can lock everyone out.

create table if not exists public.staff (
  -- lower-cased on write; this is what a session cookie is matched against
  email      text primary key,
  -- what to call them on screen. Optional: an email is enough to grant access,
  -- and demanding a display name would make adding a colleague a form instead
  -- of a single field.
  name       text not null default '',
  role       text not null default 'staff'
             check (role in ('owner', 'manager', 'staff')),
  -- 'suspended' rather than deleting the row: someone who has left should stop
  -- being able to sign in without their name disappearing from the audit trail
  -- of every price they ever changed
  status     text not null default 'active'
             check (status in ('active', 'suspended')),
  added_by   text not null default '',
  added_at   timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_status_idx on public.staff (status, email);

alter table public.staff enable row level security;

comment on table public.staff is
  'Who may use the internal tools. Unioned with the OPS_EMAILS env allowlist, which always resolves to owner so the table can never lock everyone out.';
comment on column public.staff.role is
  'owner: everything, including managing people. manager: website copy, prices, stock, orders. staff: the till, trade-ins and the Today view only.';
