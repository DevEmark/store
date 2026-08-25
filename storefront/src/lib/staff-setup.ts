import { createHash, randomBytes } from "crypto";
import { dataApi, pg, rest, storageMode } from "./db";
import { isOps } from "./ops";

/**
 * Setting a staff password without an email round-trip. Server-only.
 * Schema in supabase/migrations/0011_staff_setup.sql.
 *
 * Why this exists. Staff sign-in used to have exactly one on-ramp: request a
 * six-digit code by email, then choose a password. That is fine for a shopper
 * and wrong for a colleague, for the reason E-MARK Pay already settled — a
 * counter cannot wait on rate-limited SMTP. It failed harder than that here:
 * Supabase sends a magic *link* unless `{{ .Token }}` is in the template, so
 * the email offered a link while the form asked for digits, and an owner with
 * no password on file had no way in at all.
 *
 * The shape is an ordinary password-reset token, restricted at every turn:
 *
 *   Only a hash is stored. The raw token exists in the URL and nowhere else, so
 *   this table leaking grants nobody anything.
 *
 *   Single use, short lived. Spent the moment it works.
 *
 *   Only for someone who already has access. A token is issued against a staff
 *   email, and redeeming it is re-checked against the staff list at the moment
 *   of use — so a token cannot outlive the access it was issued for, and cannot
 *   be used to *create* access. If someone is suspended between issue and
 *   redemption, their token dies with their access.
 *
 * It is deliberately not reachable from a form anywhere on the site. There is
 * no "email me a setup link" button, because that would be the mail path again
 * with extra steps. Tokens are minted deliberately — by a script or by whoever
 * is administering the deployment — and handed over out of band.
 */

const TTL_MS = 60 * 60 * 1000; // an hour: long enough to walk to a laptop

export interface SetupToken {
  token: string;
  email: string;
  expiresAt: string;
}

function hash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function norm(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

/** Dev fallback, mirroring the rest of the data layer. */
const memory = new Map<string, { email: string; expiresAt: number; used: boolean }>();

/**
 * Mint a token for a staff email. Returns the raw token exactly once — it is
 * not recoverable afterwards, by design.
 */
export async function createSetupToken(email: string): Promise<SetupToken | null> {
  const e = norm(email);
  // Never issue for someone who isn't already staff: this grants a password on
  // an existing account, and must never be a way to manufacture one.
  if (!(await isOps(e))) return null;

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS).toISOString();

  const db = await pg();
  if (db) {
    await db.query(
      `INSERT INTO staff_setup (token_hash, email, expires_at) VALUES ($1, $2, $3)`,
      [hash(token), e, expiresAt]
    );
    return { token, email: e, expiresAt };
  }

  if (dataApi()) {
    const res = await rest("staff_setup", {
      method: "POST",
      prefer: "return=minimal",
      body: JSON.stringify({ token_hash: hash(token), email: e, expires_at: expiresAt }),
    });
    if (!res.ok) throw new Error(`setup token write failed: ${res.status} ${await res.text()}`);
    return { token, email: e, expiresAt };
  }

  if (storageMode() === "memory") {
    memory.set(hash(token), { email: e, expiresAt: Date.now() + TTL_MS, used: false });
    return { token, email: e, expiresAt };
  }
  return null;
}

export type SetupCheck =
  | { ok: true; email: string }
  | { ok: false; reason: "unknown" | "expired" | "used" | "revoked" | "unavailable" };

interface Row {
  email: string;
  expires_at: string;
  used_at: string | null;
}

async function readToken(token: string): Promise<Row | null | undefined> {
  const h = hash(token);

  const db = await pg();
  if (db) {
    const { rows } = await db.query(
      `SELECT email, expires_at, used_at FROM staff_setup WHERE token_hash = $1`,
      [h]
    );
    return (rows[0] as unknown as Row) ?? null;
  }

  if (dataApi()) {
    const res = await rest(
      `staff_setup?token_hash=eq.${encodeURIComponent(h)}&select=email,expires_at,used_at&limit=1`
    );
    // undefined means "we could not tell", which the caller reports as
    // unavailable rather than as a bad token — a database blip must not read to
    // the user as "your link is wrong".
    if (!res.ok) return undefined;
    return ((await res.json()) as Row[])[0] ?? null;
  }

  if (storageMode() === "memory") {
    const rec = memory.get(h);
    return rec
      ? { email: rec.email, expires_at: new Date(rec.expiresAt).toISOString(), used_at: rec.used ? "x" : null }
      : null;
  }
  return undefined;
}

/** Whether this token may be redeemed right now, without spending it. */
export async function checkSetupToken(token: string): Promise<SetupCheck> {
  if (!token) return { ok: false, reason: "unknown" };

  let row: Row | null | undefined;
  try {
    row = await readToken(token);
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  if (row === undefined) return { ok: false, reason: "unavailable" };
  if (row === null) return { ok: false, reason: "unknown" };
  if (row.used_at) return { ok: false, reason: "used" };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" };
  // Re-checked at the moment of use, not only at issue: access removed in the
  // meantime must take the token with it.
  if (!(await isOps(row.email))) return { ok: false, reason: "revoked" };

  return { ok: true, email: row.email };
}

/** Spend the token. Call only after the password has been stored. */
export async function consumeSetupToken(token: string): Promise<void> {
  const h = hash(token);
  const now = new Date().toISOString();

  const db = await pg();
  if (db) {
    await db.query(`UPDATE staff_setup SET used_at = now() WHERE token_hash = $1`, [h]);
    return;
  }
  if (dataApi()) {
    await rest(`staff_setup?token_hash=eq.${encodeURIComponent(h)}`, {
      method: "PATCH",
      prefer: "return=minimal",
      body: JSON.stringify({ used_at: now }),
    });
    return;
  }
  const rec = memory.get(h);
  if (rec) memory.set(h, { ...rec, used: true });
}
