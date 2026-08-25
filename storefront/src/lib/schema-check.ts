import { dataApi, pg, rest, storageMode } from "./db";

/**
 * Does the database actually have the tables this code expects? Server-only.
 *
 * This exists because of a real outage. Migration 0007 created
 * `customer_credential`, was committed, reviewed and deployed — and never
 * applied to the live project. The app's own error handling was correct
 * throughout: `checkPassword` threw rather than returning false, and the route
 * turned that into an honest 503. But nothing anywhere said *why*, so for a day
 * the only symptom was "we couldn't check that just now" on every sign-in, and
 * the store looked healthy from the outside.
 *
 * A migration that exists in the repo is not a migration that has run. This
 * checks the difference, and /api/health reports it as a blocker — so the next
 * time a table is missing, the answer takes one request instead of a day.
 *
 * Cheap by construction: `select=<pk>&limit=0` returns no rows and no data,
 * only whether the relation resolves.
 */

/** Every table the storefront reads or writes, and what breaks without it. */
const REQUIRED: [table: string, column: string, breaks: string][] = [
  ["orders", "id", "checkout — orders and quotes cannot be saved"],
  ["product", "slug", "the catalog falls back to the bundled seed"],
  ["product_variant", "sku", "prices and stock"],
  ["price_list_item", "variant", "every product shows K0"],
  ["inventory", "variant", "stock levels"],
  ["account", "id", "business accounts and trade pricing"],
  ["customer_credential", "email", "password sign-in — nobody can log in"],
  ["customer_address", "id", "saved delivery addresses"],
  ["saved_item", "email", "the saved list"],
  ["tradein_enquiry", "id", "trade-in intake and the trade desk"],
  ["staff", "email", "the staff list — only OPS_EMAILS can reach the desk"],
  ["site_copy", "key", "editing website copy from the desk"],
  ["ops_event", "id", "the desk's activity log"],
];

export interface SchemaStatus {
  ok: boolean;
  /** Tables the code needs that the database does not have. */
  missing: { table: string; breaks: string }[];
  /** Set when the check itself could not run, e.g. nothing is connected. */
  skipped?: string;
}

async function existsPg(table: string, column: string): Promise<boolean | null> {
  const db = await pg();
  if (!db) return null;
  try {
    await db.query(`SELECT ${column} FROM ${table} LIMIT 0`);
    return true;
  } catch {
    return false;
  }
}

async function existsRest(table: string, column: string): Promise<boolean | null> {
  if (!dataApi()) return null;
  try {
    const res = await rest(`${table}?select=${column}&limit=0`);
    // 404 is PostgREST's "no such relation in the schema cache" — the exact
    // shape of a migration that never ran.
    if (res.status === 404) return false;
    return res.ok;
  } catch {
    return null;
  }
}

export async function checkSchema(): Promise<SchemaStatus> {
  if (storageMode() === "memory") {
    return { ok: true, missing: [], skipped: "No database configured — running on in-process fallbacks." };
  }

  const results = await Promise.all(
    REQUIRED.map(async ([table, column, breaks]) => {
      const present = (await existsPg(table, column)) ?? (await existsRest(table, column));
      // null means the probe itself failed (network, not schema). Don't report a
      // missing table on the strength of a timeout — a false alarm here would
      // send someone re-running migrations against a database that is fine.
      return present === false ? { table, breaks } : null;
    })
  );

  const missing = results.filter((r) => r !== null);
  return { ok: missing.length === 0, missing };
}
