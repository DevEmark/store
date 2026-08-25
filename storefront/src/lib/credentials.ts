import { dataApi, pg, rest } from "./db";
import { hashPassword, needsRehash, verifyPassword } from "./password";

/**
 * Where a customer's password hash lives. Server-only.
 * Schema in supabase/migrations/0007_customer_password.sql.
 *
 * Mirrors ./customer: Postgres when DATABASE_URL is set, otherwise the Supabase
 * Data API, otherwise process memory so local development works offline.
 *
 * It does NOT mirror ./customer in one respect. There, every failure degrades to
 * "you have nothing saved", because a shopper with a flaky database should still
 * be able to type an address and check out. Here a failure must read as "wrong
 * password": an unreachable database is not permission to let someone in.
 */

const mem = new Map<string, string>();

function norm(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

let bootstrapped: Promise<void> | null = null;
async function table() {
  const db = await pg();
  if (!db) return null;
  if (!bootstrapped) {
    bootstrapped = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS customer_credential (
          email         TEXT PRIMARY KEY,
          password_hash TEXT NOT NULL,
          created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
    })();
  }
  await bootstrapped;
  return db;
}

/** The stored hash, or null when this email has never set a password. */
async function readHash(email: string): Promise<string | null> {
  const e = norm(email);

  const db = await table();
  if (db) {
    const { rows } = await db.query(`SELECT password_hash FROM customer_credential WHERE email = $1`, [e]);
    const row = (rows as unknown as { password_hash: string }[])[0];
    return row?.password_hash ?? null;
  }

  if (dataApi()) {
    const res = await rest(
      `customer_credential?email=eq.${encodeURIComponent(e)}&select=password_hash&limit=1`
    );
    if (!res.ok) throw new Error(`credential read failed: ${res.status}`);
    const rows = (await res.json()) as { password_hash: string }[];
    return rows[0]?.password_hash ?? null;
  }

  return mem.get(e) ?? null;
}

async function writeHash(email: string, hash: string): Promise<void> {
  const e = norm(email);

  const db = await table();
  if (db) {
    await db.query(
      `INSERT INTO customer_credential (email, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()`,
      [e, hash]
    );
    return;
  }

  if (dataApi()) {
    const res = await rest("customer_credential?on_conflict=email", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=minimal",
      body: JSON.stringify({ email: e, password_hash: hash, updated_at: new Date().toISOString() }),
    });
    if (!res.ok) throw new Error(`credential write failed: ${res.status} ${await res.text()}`);
    return;
  }

  mem.set(e, hash);
}

/** Whether this email signs in with a password yet — drives which form they see. */
export async function hasPassword(email: string): Promise<boolean> {
  try {
    return (await readHash(email)) !== null;
  } catch (err) {
    console.error("[emark] password lookup failed:", err);
    // Unknown, so offer the code — the path that always works.
    return false;
  }
}

/**
 * Sets or replaces the password. Callers must have proved the inbox first
 * (a verified code) or hold a session for this email; nothing here checks that.
 */
export async function setPassword(email: string, password: string): Promise<void> {
  await writeHash(email, await hashPassword(password));
}

/**
 * Checks a password. Throws only if the store is unreachable, so the route can
 * tell "wrong password" apart from "we couldn't check" and say so honestly.
 */
export async function checkPassword(email: string, password: string): Promise<boolean> {
  const stored = await readHash(email);
  if (!stored) return false;

  const ok = await verifyPassword(password, stored);

  // A correct password is the only safe moment to re-hash: it is the one time
  // the plaintext is in hand and known to be right. Never let it cost a login.
  if (ok && needsRehash(stored)) {
    setPassword(email, password).catch((err) => console.error("[emark] rehash failed:", err));
  }

  return ok;
}
