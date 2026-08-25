-- Customer passwords.
--
-- Sign-in used to be a one-time code every time. It is now email + password,
-- with the code kept for the two moments a password cannot cover: setting one
-- for the first time, and replacing one that has been forgotten.
--
-- Setting a password is gated on a verified code precisely because accounts
-- predate this table. Without that gate, anyone who knew a customer's email
-- could choose a password for it and inherit their address book and order
-- history. The code is what proves the inbox; the password is what saves them
-- from proving it again tomorrow.
--
-- The hash is scrypt (see src/lib/password.ts) stored as one self-describing
-- string, so the cost parameters can be raised later without a migration.

CREATE TABLE IF NOT EXISTS customer_credential (
  email         TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- No policies are granted: this table is only ever read by the server with the
-- service credentials, and there is no shape of request from a browser that
-- should reach a password hash.
ALTER TABLE customer_credential ENABLE ROW LEVEL SECURITY;
