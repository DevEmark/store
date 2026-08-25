#!/usr/bin/env node
/**
 * Mint a one-time link for a colleague to set their E-MARK staff password.
 *
 *   node --env-file=.env.local scripts/staff-link.mjs someone@emarkzm.com
 *
 * Hand the printed URL over in person, on WhatsApp, however you like. It works
 * once, expires in an hour, and only ever works for someone already on the
 * staff list — so it grants a password on an account, never the account.
 *
 * This exists because staff sign-in must not depend on email. Supabase's
 * magic-link template sends a link where the app asks for a code, and even once
 * that is fixed the built-in sender is rate limited — neither is something a
 * shop floor should be blocked by. Same conclusion E-MARK Pay reached.
 *
 * Speaks to the database directly rather than through the app so it works when
 * nobody can sign in, which is exactly when it is needed.
 */
import { createHash, randomBytes } from "node:crypto";

const email = (process.argv[2] ?? "").trim().toLowerCase();
const site = process.env.SITE_URL || "https://emarkzm.com";
const TTL_MS = 60 * 60 * 1000;

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: node --env-file=.env.local scripts/staff-link.mjs <email>");
  process.exit(1);
}

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
};

const rest = (path, init = {}) => fetch(`${url}/rest/v1/${path}`, { headers, ...init });

// Only for someone who already has access. The env allowlist counts, because a
// first owner has a row in neither table and still has to be able to get in.
const bootstrap = (process.env.OPS_EMAILS || process.env.OPS_EMAIL || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

let allowed = bootstrap.includes(email);
if (!allowed) {
  const res = await rest(`staff?email=eq.${encodeURIComponent(email)}&select=status&limit=1`);
  if (!res.ok) {
    console.error(`Couldn't read the staff list: ${res.status} ${await res.text()}`);
    process.exit(1);
  }
  allowed = (await res.json())[0]?.status === "active";
}

if (!allowed) {
  console.error(
    `${email} isn't on the staff list, so there's no account to set a password for.\n` +
      `Add them from /desk/people first, or put them in OPS_EMAILS.`
  );
  process.exit(1);
}

const token = randomBytes(32).toString("base64url");
const expiresAt = new Date(Date.now() + TTL_MS);

const res = await rest("staff_setup", {
  method: "POST",
  headers: { ...headers, Prefer: "return=minimal" },
  body: JSON.stringify({
    token_hash: createHash("sha256").update(token).digest("hex"),
    email,
    expires_at: expiresAt.toISOString(),
  }),
});

if (!res.ok) {
  console.error(`Couldn't save the token: ${res.status} ${await res.text()}`);
  process.exit(1);
}

console.log(`\nOne-time link for ${email} — expires ${expiresAt.toLocaleTimeString()}:\n`);
console.log(`${site}/staff-setup?t=${token}\n`);
