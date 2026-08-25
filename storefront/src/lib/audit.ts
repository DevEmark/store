import { dataApi, pg, rest, storageMode } from "./db";

/**
 * Who changed what, on the internal desk. Append-only; schema in
 * supabase/migrations/0009_desk.sql.
 *
 * This is not compliance theatre. /desk hands the homepage headline and the
 * retail price list to people who are not shipping code and not reading a diff,
 * and the two questions that follow the first bad edit are "what did it say
 * before?" and "who did it?". Recording `before` makes a revert a copy-paste
 * instead of a git excavation.
 *
 * A failed audit write never fails the change it describes — losing the record
 * of a price update is bad, refusing to update the price because the log is
 * down is worse. It is logged loudly to the server console instead.
 */

export type OpsAction =
  | "copy.update"
  | "copy.reset"
  | "price.update"
  | "stock.update"
  | "product.status"
  | "staff.add"
  | "staff.role"
  | "staff.status";

export interface OpsEvent {
  id?: number;
  at: string;
  actor: string;
  action: OpsAction;
  /** the copy key, SKU or product slug that was written */
  target: string;
  /** human-readable name of the target, so the log reads without a lookup */
  label: string;
  before?: string | null;
  after?: string | null;
}

const memory: OpsEvent[] = [];

export async function record(e: Omit<OpsEvent, "at" | "id">): Promise<void> {
  const row: OpsEvent = { ...e, at: new Date().toISOString() };

  const db = await pg();
  if (db) {
    try {
      await db.query(
        `INSERT INTO ops_event (actor, action, target, label, before, after)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.actor, row.action, row.target, row.label, row.before ?? null, row.after ?? null]
      );
      return;
    } catch (err) {
      console.error("[emark] audit write failed:", err);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("ops_event", {
        method: "POST",
        prefer: "return=minimal",
        body: JSON.stringify({
          actor: row.actor,
          action: row.action,
          target: row.target,
          label: row.label,
          before: row.before ?? null,
          after: row.after ?? null,
        }),
      });
      if (res.ok) return;
      console.error(`[emark] Data API rejected audit event: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API unreachable for audit write:", err);
    }
  }

  memory.unshift(row);
  memory.length = Math.min(memory.length, 200);
  if (storageMode() === "memory") {
    console.log(`[emark] ops: ${row.actor} ${row.action} ${row.target}`);
  }
}

export async function recentEvents(limit = 80): Promise<OpsEvent[]> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT id, at, actor, action, target, label, before, after
           FROM ops_event ORDER BY at DESC, id DESC LIMIT $1`,
        [limit]
      );
      return rows as unknown as OpsEvent[];
    } catch (e) {
      console.error("[emark] audit read failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        `ops_event?select=id,at,actor,action,target,label,before,after&order=at.desc,id.desc&limit=${limit}`
      );
      if (res.ok) return (await res.json()) as OpsEvent[];
      console.error(`[emark] Data API audit read failed: ${res.status}`);
    } catch (e) {
      console.error("[emark] Data API audit read failed:", e);
    }
  }

  return memory.slice(0, limit);
}
