import { randomBytes } from "crypto";
import { dataApi, pg, rest } from "./db";

/**
 * Enquiries from the two non-retail lines — enterprise software and Books.
 * Server-only. Schema in supabase/migrations/0004_consumer.sql.
 *
 * Same posture as ./store and ./tradein-store: Postgres, else the Data API,
 * else process memory. A lead that exists only in an ops email is a lead lost
 * the first time mail delivery fails, and these are the most expensive leads
 * the company gets.
 */

/**
 * "donate" joined the two sales lines on 2026-08-18, with the digital inclusion
 * copy. It is not a lead — it is someone offering the programme money, which
 * this site cannot yet take: there is no payment rail in the repo and no
 * account details have been supplied to publish. So the Donate Now button opens
 * a conversation instead of a checkout, and the day a rail exists this kind
 * stops being the destination and becomes the fallback for the people who would
 * rather talk to someone first.
 */
export type EnquiryKind = "enterprise" | "books" | "donate";

export interface Enquiry {
  id: string;
  kind: EnquiryKind;
  name: string;
  organisation?: string;
  email: string;
  phone: string;
  message?: string;
  status: string;
  createdAt: string;
}

export function makeEnquiryId(kind: EnquiryKind): string {
  const prefix = kind === "books" ? "BK" : kind === "donate" ? "DN" : "EN";
  return `${prefix}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

let bootstrapped: Promise<void> | null = null;
async function table() {
  const db = await pg();
  if (!db) return null;
  if (!bootstrapped) {
    bootstrapped = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS enquiry (
          id           TEXT PRIMARY KEY,
          kind         TEXT NOT NULL,
          name         TEXT NOT NULL,
          organisation TEXT,
          email        TEXT NOT NULL,
          phone        TEXT NOT NULL,
          message      TEXT,
          status       TEXT NOT NULL DEFAULT 'new',
          created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      await db.query(`CREATE INDEX IF NOT EXISTS enquiry_kind_idx ON enquiry (kind, created_at DESC)`);
    })().catch((e) => {
      console.error("[emark] enquiry bootstrap failed:", e);
      bootstrapped = null;
    });
  }
  await bootstrapped;
  return db;
}

const memory = new Map<string, Enquiry>();

export async function saveEnquiry(e: Enquiry): Promise<void> {
  const db = await table();
  if (db) {
    try {
      await db.query(
        `INSERT INTO enquiry (id, kind, name, organisation, email, phone, message, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
        [e.id, e.kind, e.name, e.organisation ?? null, e.email, e.phone, e.message ?? null, e.status]
      );
      return;
    } catch (err) {
      console.error(`[emark] failed to persist ${e.id}:`, err);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("enquiry?on_conflict=id", {
        method: "POST",
        prefer: "resolution=ignore-duplicates,return=minimal",
        body: JSON.stringify({
          id: e.id,
          kind: e.kind,
          name: e.name,
          organisation: e.organisation ?? null,
          email: e.email,
          phone: e.phone,
          message: e.message ?? null,
          status: e.status,
        }),
      });
      if (res.ok) return;
      console.error(`[emark] Data API rejected ${e.id}: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error(`[emark] Data API unreachable for ${e.id}:`, err);
    }
  }

  memory.set(e.id, e);
}
