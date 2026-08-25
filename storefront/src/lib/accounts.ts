import type { Tier } from "./pricing";
import { dataApi, pg, rest } from "./db";

/**
 * Trade account resolution (spec C4). Server-only.
 *
 * Answers one question at sign-in: does this person actually buy on trade
 * terms? Verifying an email proves someone reads that inbox — it proves
 * nothing about whether E-MARK agreed to sell them at business rates. So the
 * price list comes from an `account` record, and only from an `account`
 * record.
 *
 * Every failure path returns retail. If the database is unreachable we would
 * rather a genuine trade buyer briefly sees retail and calls the desk than
 * have the store quote business rates it cannot substantiate.
 */

export interface AccountResolution {
  tier: Tier;
  account?: { id: string; name: string };
  /** Why trade was withheld — drives what the shopper is told. */
  withheld?: "no-account" | "pending" | "suspended" | "list-not-approved" | "unavailable";
}

const RETAIL: AccountResolution = { tier: "retail", withheld: "no-account" };

function domainOf(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 0 ? "" : email.slice(at); // keeps the '@' so it matches the stored form
}

interface Row {
  id: string;
  name: string;
  status: string;
  approved: boolean;
}

async function lookupPostgres(email: string, domain: string): Promise<Row[] | null> {
  const db = await pg();
  if (!db) return null;
  const { rows } = await db.query(
    `SELECT a.id, a.name, a.status, pl.approved
       FROM account_email ae
       JOIN account    a  ON a.id = ae.account
       JOIN price_list pl ON pl.id = a.price_list
      WHERE ae.email = $1 OR ae.email = $2
      LIMIT 1`,
    [email, domain]
  );
  return rows as unknown as Row[];
}

async function lookupDataApi(email: string, domain: string): Promise<Row[] | null> {
  if (!dataApi()) return null;
  const q =
    `account_email?select=account(id,name,status,price_list(approved))` +
    `&or=(email.eq.${encodeURIComponent(email)},email.eq.${encodeURIComponent(domain)})&limit=1`;
  const res = await rest(q);
  if (!res.ok) throw new Error(`account lookup failed: ${res.status} ${await res.text()}`);
  const rows = (await res.json()) as {
    account: { id: string; name: string; status: string; price_list: { approved: boolean } | null } | null;
  }[];
  return rows.flatMap((r) =>
    r.account
      ? [
          {
            id: r.account.id,
            name: r.account.name,
            status: r.account.status,
            approved: r.account.price_list?.approved ?? false,
          },
        ]
      : []
  );
}

export async function resolveAccount(email: string): Promise<AccountResolution> {
  const addr = email.trim().toLowerCase();
  if (!addr.includes("@")) return RETAIL;

  let rows: Row[] | null;
  try {
    rows = (await lookupPostgres(addr, domainOf(addr))) ?? (await lookupDataApi(addr, domainOf(addr)));
  } catch (e) {
    console.error("[emark] trade account lookup failed, defaulting to retail:", e);
    return { tier: "retail", withheld: "unavailable" };
  }
  if (rows === null) return { tier: "retail", withheld: "unavailable" };

  const row = rows[0];
  if (!row) return RETAIL;

  const account = { id: row.id, name: row.name };
  if (row.status === "suspended") return { tier: "retail", account, withheld: "suspended" };
  if (row.status !== "active") return { tier: "retail", account, withheld: "pending" };
  // The account is entitled to the list; the list itself must still be signed
  // off, or we would quote the placeholder rates the catalog was seeded with.
  if (!row.approved) return { tier: "retail", account, withheld: "list-not-approved" };

  return { tier: "trade", account };
}

/** What to tell a signed-in shopper who is not seeing trade prices. */
export function withheldMessage(withheld: AccountResolution["withheld"]): string | null {
  switch (withheld) {
    case "pending":
      return "Your trade account is being approved — you're seeing retail prices until it's active.";
    case "suspended":
      return "This trade account is on hold. Contact the trade desk to reactivate it.";
    case "list-not-approved":
      return "Trade rates are being finalised — you're seeing retail prices. Request a best price for a firm quote.";
    case "no-account":
      // Reaches shoppers with no trade account, so it avoids "trade" — to them
      // that word means trade-in.
      return "You're signed in on retail pricing. Ask us to open a business account for business rates.";
    case "unavailable":
      return "We couldn't confirm your trade pricing just now — showing retail. Try again shortly.";
    default:
      return null;
  }
}
