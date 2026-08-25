import { randomBytes } from "crypto";
import { dataApi, pg, rest } from "./db";
import { asCosmetic, isGrade, type Condition, type Grade } from "./tradein";

/**
 * Trade-in enquiry persistence. Server-only. Schema in
 * supabase/migrations/0004_consumer.sql, extended by 0005_tradein_outcomes.sql.
 *
 * Mirrors ./store: Postgres, else the Data API, else process memory. An
 * enquiry that only ever existed in an ops email is an enquiry that gets lost
 * the first time mail delivery hiccups, which is why this is a table and not
 * just a `notifyOps` call.
 *
 * This table is also the training set. Trade-in quotes nothing today and is
 * meant to start quoting once there is something real to quote from — which
 * means every completed trade has to be written back here with what it settled
 * at. See ./tradein-history.ts.
 */

export interface TradeInEnquiry {
  id: string;
  email: string;
  name: string;
  phone: string;
  /** Legacy device family, from the pre-photo form. */
  family: string;
  /** Legacy age band, from the pre-photo form. */
  ageBand: string;
  /** Exact model as read off the device, e.g. "iPhone 16 Pro". */
  model?: string;
  storage?: string;
  batteryHealth?: number;
  serial?: string;
  /**
   * Emmanuel's sheet, 2026-08-17. A yes on `purchasedFromEmark` means the desk
   * can pull up its own sale rather than assess from scratch; `wantsModel` is
   * what the customer is trading *towards*, which is the half of the
   * conversation the website never used to capture.
   */
  purchasedFromEmark?: boolean;
  wantsModel?: string;
  wantsStorage?: string;
  /** True when the specs came off a screenshot rather than being typed. */
  specsVerified?: boolean;
  photoCount?: number;
  /** What the assistant saw in the photos. */
  observations?: string;
  /** Where the photos contradicted what the shopper said. */
  disputed?: string;
  grade: Grade;
  condition: Condition;
  notes?: string;
  status: string;
  createdAt: string;
  /** Filled in later by the desk — see TradeInOutcome and recordOutcome. */
  offered?: number;
  settled?: number;
  gradeOnInspection?: Grade;
}

/** What the desk did with an enquiry, written back after the device is seen. */
export interface TradeInOutcome {
  /** Quoted to the customer, in kwacha. */
  offered?: number;
  /** What the completed trade was valued at. Only this teaches the estimate. */
  settled?: number;
  /** Grade once a human had it in hand — may disagree with the remote grade. */
  gradeOnInspection?: Grade;
  status: string;
}

export function makeEnquiryId(): string {
  return "TI-" + randomBytes(3).toString("hex").toUpperCase();
}

let bootstrapped: Promise<void> | null = null;
async function table() {
  const db = await pg();
  if (!db) return null;
  if (!bootstrapped) {
    bootstrapped = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS tradein_enquiry (
          id         TEXT PRIMARY KEY,
          email      TEXT NOT NULL,
          name       TEXT NOT NULL,
          phone      TEXT NOT NULL,
          family     TEXT NOT NULL,
          age_band   TEXT NOT NULL,
          grade      TEXT NOT NULL,
          condition  JSONB NOT NULL,
          notes      TEXT,
          status     TEXT NOT NULL DEFAULT 'new',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      // Mirrors 0005. Kept as ADD COLUMN IF NOT EXISTS rather than folded into
      // the CREATE above, so a database created by 0004 is brought forward too.
      await db.query(`
        ALTER TABLE tradein_enquiry
          ADD COLUMN IF NOT EXISTS model               TEXT,
          ADD COLUMN IF NOT EXISTS storage             TEXT,
          ADD COLUMN IF NOT EXISTS battery_health      INTEGER,
          ADD COLUMN IF NOT EXISTS serial              TEXT,
          ADD COLUMN IF NOT EXISTS photo_count         INTEGER NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS specs_verified      BOOLEAN NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS observations        TEXT,
          ADD COLUMN IF NOT EXISTS disputed            TEXT,
          ADD COLUMN IF NOT EXISTS offered             NUMERIC(12,2),
          ADD COLUMN IF NOT EXISTS settled             NUMERIC(12,2),
          ADD COLUMN IF NOT EXISTS grade_on_inspection TEXT,
          ADD COLUMN IF NOT EXISTS closed_at           TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS purchased_from_emark BOOLEAN,
          ADD COLUMN IF NOT EXISTS wants_model         TEXT,
          ADD COLUMN IF NOT EXISTS wants_storage       TEXT`);
      await db.query(
        `CREATE INDEX IF NOT EXISTS tradein_enquiry_email_idx ON tradein_enquiry (email, created_at DESC)`
      );
      await db.query(
        `CREATE INDEX IF NOT EXISTS tradein_enquiry_history_idx
           ON tradein_enquiry (model, grade) WHERE settled IS NOT NULL`
      );
    })().catch((e) => {
      console.error("[emark] trade-in bootstrap failed:", e);
      bootstrapped = null;
    });
  }
  await bootstrapped;
  return db;
}

const memory = new Map<string, TradeInEnquiry>();

export async function saveEnquiry(e: TradeInEnquiry): Promise<void> {
  const db = await table();
  if (db) {
    try {
      await db.query(
        `INSERT INTO tradein_enquiry
           (id, email, name, phone, family, age_band, grade, condition, notes, status,
            model, storage, battery_health, serial, specs_verified, photo_count,
            observations, disputed, purchased_from_emark, wants_model, wants_storage)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
         ON CONFLICT (id) DO NOTHING`,
        [
          e.id,
          e.email,
          e.name,
          e.phone,
          e.family,
          e.ageBand,
          e.grade,
          JSON.stringify(e.condition),
          e.notes ?? null,
          e.status,
          e.model ?? null,
          e.storage ?? null,
          e.batteryHealth ?? null,
          e.serial ?? null,
          e.specsVerified ?? false,
          e.photoCount ?? 0,
          e.observations ?? null,
          e.disputed ?? null,
          e.purchasedFromEmark ?? null,
          e.wantsModel ?? null,
          e.wantsStorage ?? null,
        ]
      );
      return;
    } catch (err) {
      // Same rule as an order: never lose the customer's enquiry to a database
      // hiccup — hold it in memory and let the ops notification carry it.
      console.error(`[emark] failed to persist ${e.id}:`, err);
    }
  }

  if (dataApi()) {
    // The 0004 columns, which every deployment has.
    const legacy = {
      id: e.id,
      email: e.email,
      name: e.name,
      phone: e.phone,
      family: e.family,
      age_band: e.ageBand,
      grade: e.grade,
      condition: e.condition,
      notes: e.notes ?? null,
      status: e.status,
    };
    // Added by 0005. The pg path ALTERs these into place itself; the Data API
    // has no bootstrap, so a database still on 0004 will reject them.
    const extended = {
      ...legacy,
      model: e.model ?? null,
      storage: e.storage ?? null,
      battery_health: e.batteryHealth ?? null,
      serial: e.serial ?? null,
      specs_verified: e.specsVerified ?? false,
      photo_count: e.photoCount ?? 0,
      observations: e.observations ?? null,
      disputed: e.disputed ?? null,
      purchased_from_emark: e.purchasedFromEmark ?? null,
      wants_model: e.wantsModel ?? null,
      wants_storage: e.wantsStorage ?? null,
    };

    const post = (payload: unknown) =>
      rest("tradein_enquiry?on_conflict=id", {
        method: "POST",
        prefer: "resolution=ignore-duplicates,return=minimal",
        body: JSON.stringify(payload),
      });

    try {
      let res = await post(extended);
      if (res.ok) return;

      const detail = await res.text();
      // PGRST204 is "no such column": the migration hasn't been applied. Store
      // what the old schema can hold rather than losing the enquiry — a lost
      // customer enquiry is a worse outcome than a missing battery figure.
      if (detail.includes("PGRST204")) {
        console.error(
          `[emark] tradein_enquiry is missing the 0005 columns — apply supabase/migrations/0005_tradein_outcomes.sql. Saving ${e.id} without the photo-intake fields; it will not feed history-derived estimates.`
        );
        res = await post(legacy);
        if (res.ok) return;
        console.error(`[emark] Data API rejected ${e.id} on retry: ${res.status} ${await res.text()}`);
      } else {
        console.error(`[emark] Data API rejected ${e.id}: ${res.status} ${detail}`);
      }
    } catch (err) {
      console.error(`[emark] Data API unreachable for ${e.id}:`, err);
    }
  }

  memory.set(e.id, e);
}

/* ---------- reading the queue ---------- */

/**
 * Statuses that mean "nobody owes this customer anything any more". Everything
 * else — including a status ops invents by hand — counts as open work, because
 * an enquiry silently dropping out of the queue is how a customer gets
 * forgotten.
 */
const CLOSED_STATUSES = new Set(["completed", "declined", "cancelled", "closed"]);

export function isOpen(e: Pick<TradeInEnquiry, "status">): boolean {
  return !CLOSED_STATUSES.has(e.status.trim().toLowerCase());
}

/** Columns the desk reads. Kept in one place so both paths ask for the same. */
const ENQUIRY_COLUMNS =
  "id, email, name, phone, family, age_band, model, storage, battery_health, serial, " +
  "specs_verified, photo_count, observations, disputed, grade, condition, notes, status, " +
  "created_at, offered, settled, grade_on_inspection, purchased_from_emark, wants_model, " +
  "wants_storage";

function enquiryFromRow(r: Record<string, unknown>): TradeInEnquiry | null {
  const id = typeof r.id === "string" ? r.id : "";
  if (!id) return null;

  const str = (v: unknown): string | undefined =>
    typeof v === "string" && v.trim() ? v.trim() : undefined;
  const num = (v: unknown): number | undefined => {
    // Postgres NUMERIC arrives as a string over both drivers.
    if (v === null || v === undefined || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  let condition: Condition = {
    powersOn: false,
    screenIntact: false,
    unlocked: false,
    cosmetic: "good",
  };
  const raw = typeof r.condition === "string" ? safeJson(r.condition) : r.condition;
  if (raw && typeof raw === "object") {
    const c = raw as Partial<Condition>;
    condition = {
      powersOn: c.powersOn === true,
      screenIntact: c.screenIntact === true,
      unlocked: c.unlocked === true,
      // Rows written before 2026-08-17 carry clean / marked / damaged.
      cosmetic: asCosmetic(c.cosmetic),
    };
  }

  const created = r.created_at instanceof Date ? r.created_at : new Date(String(r.created_at ?? ""));

  return {
    id,
    email: str(r.email) ?? "",
    name: str(r.name) ?? "",
    phone: str(r.phone) ?? "",
    family: str(r.family) ?? "",
    ageBand: str(r.age_band) ?? "",
    model: str(r.model),
    storage: str(r.storage),
    batteryHealth: num(r.battery_health),
    serial: str(r.serial),
    specsVerified: r.specs_verified === true,
    photoCount: num(r.photo_count) ?? 0,
    observations: str(r.observations),
    disputed: str(r.disputed),
    purchasedFromEmark:
      typeof r.purchased_from_emark === "boolean" ? r.purchased_from_emark : undefined,
    wantsModel: str(r.wants_model),
    wantsStorage: str(r.wants_storage),
    // A row whose grade predates the current set still has to be displayable,
    // so it lands in the band that means "a person has to look at it".
    grade: isGrade(r.grade) ? r.grade : "broken",
    condition,
    notes: str(r.notes),
    status: str(r.status) ?? "new",
    createdAt: Number.isNaN(created.getTime()) ? new Date(0).toISOString() : created.toISOString(),
    offered: num(r.offered),
    settled: num(r.settled),
    gradeOnInspection: isGrade(r.grade_on_inspection) ? r.grade_on_inspection : undefined,
  };
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

/**
 * The most recent enquiries, newest first — what the desk works from.
 *
 * Returns closed ones too, deliberately: the desk needs to see what the last
 * few trades settled at to price the next one consistently, and hiding them
 * would send someone back to their email to find out.
 *
 * Reads degrade to an empty list rather than throwing. A desk that shows
 * "nothing here" when the database is unreachable is bad; a desk that shows a
 * stack trace is worse, and the enquiry is still in the ops inbox either way.
 */
export async function recentEnquiries(limit = 200): Promise<TradeInEnquiry[]> {
  const n = Math.min(Math.max(Math.floor(limit), 1), 500);

  const db = await table();
  if (db) {
    try {
      const res = await db.query(
        `SELECT ${ENQUIRY_COLUMNS} FROM tradein_enquiry ORDER BY created_at DESC LIMIT $1`,
        [n]
      );
      return res.rows.map(enquiryFromRow).filter((e): e is TradeInEnquiry => e !== null);
    } catch (err) {
      console.error("[emark] failed to read the trade-in queue:", err);
      return [];
    }
  }

  if (dataApi()) {
    try {
      const select = ENQUIRY_COLUMNS.replace(/\s+/g, "");
      const res = await rest(
        `tradein_enquiry?select=${select}&order=created_at.desc&limit=${n}`
      );
      if (!res.ok) {
        console.error(`[emark] Data API rejected the queue read: ${res.status} ${await res.text()}`);
        return [];
      }
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows.map(enquiryFromRow).filter((e): e is TradeInEnquiry => e !== null);
    } catch (err) {
      console.error("[emark] Data API unreachable for the queue:", err);
      return [];
    }
  }

  return [...memory.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n);
}

/**
 * Write back what the desk did. This is the step that makes estimates possible
 * later: an enquiry with no outcome teaches nothing, so a desk that never closes
 * one out keeps trade-in permanently unable to quote.
 *
 * Returns false when the enquiry could not be found or updated, so the caller
 * can say so rather than silently reporting success.
 */
export async function recordOutcome(id: string, o: TradeInOutcome): Promise<boolean> {
  const closing = typeof o.settled === "number";

  const db = await table();
  if (db) {
    try {
      const res = await db.query(
        `UPDATE tradein_enquiry
            SET offered             = COALESCE($2, offered),
                settled             = COALESCE($3, settled),
                grade_on_inspection = COALESCE($4, grade_on_inspection),
                status              = $5,
                closed_at           = CASE WHEN $6 THEN now() ELSE closed_at END
          WHERE id = $1
        RETURNING id`,
        [id, o.offered ?? null, o.settled ?? null, o.gradeOnInspection ?? null, o.status, closing]
      );
      // The pool wrapper exposes rows only, so RETURNING is how "did that match
      // anything?" gets answered — an unknown id must 404, not report success.
      return res.rows.length > 0;
    } catch (err) {
      console.error(`[emark] failed to record outcome for ${id}:`, err);
      return false;
    }
  }

  if (dataApi()) {
    try {
      const patch: Record<string, unknown> = { status: o.status };
      if (typeof o.offered === "number") patch.offered = o.offered;
      if (typeof o.settled === "number") patch.settled = o.settled;
      if (o.gradeOnInspection) patch.grade_on_inspection = o.gradeOnInspection;
      if (closing) patch.closed_at = new Date().toISOString();

      const res = await rest(`tradein_enquiry?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        prefer: "return=representation",
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        // An id that matches nothing returns 200 with an empty array, not a 404.
        const rows = (await res.json().catch(() => [])) as unknown[];
        if (Array.isArray(rows) && rows.length > 0) return true;
      } else {
        const detail = await res.text();
        console.error(`[emark] Data API rejected outcome for ${id}: ${res.status} ${detail}`);
        if (detail.includes("PGRST204")) {
          console.error(
            "[emark] outcome columns are missing — apply supabase/migrations/0005_tradein_outcomes.sql before the desk can record settled figures."
          );
        }
      }
      // Fall through: saveEnquiry may have parked this one in memory when the
      // Data API rejected it, so a miss here is not proof it doesn't exist.
    } catch (err) {
      console.error(`[emark] Data API unreachable for outcome ${id}:`, err);
    }
  }

  const held = memory.get(id);
  if (!held) return false;
  // Keep the figures even here. Memory is dev-only and lost on restart, but
  // dropping them would make the learning loop untestable without a database
  // and would quietly disagree with what the API just reported back.
  memory.set(id, {
    ...held,
    status: o.status,
    offered: o.offered ?? held.offered,
    settled: o.settled ?? held.settled,
    gradeOnInspection: o.gradeOnInspection ?? held.gradeOnInspection,
  });
  return true;
}

/**
 * The desk's queue: recent enquiries, newest first, with whatever outcome has
 * been recorded so far. Read-only — the desk changes things through
 * recordOutcome so there is one place where an outcome can be written.
 */
export async function listEnquiries(limit = 60): Promise<TradeInEnquiry[]> {
  const n = Math.min(Math.max(1, Math.floor(limit)), 200);

  // One row-mapper for every read. The subtle reason this matters: `Number(null)`
  // is 0 and 0 is finite, so a hand-rolled coercion turns an unsettled enquiry
  // into one settled at K0 — it then reads as a completed trade and drops out of
  // the desk's open queue. enquiryFromRow treats SQL NULL as absent.
  const db = await table();
  if (db) {
    try {
      const res = await db.query(
        `SELECT ${ENQUIRY_COLUMNS} FROM tradein_enquiry ORDER BY created_at DESC LIMIT ${n}`
      );
      return res.rows
        .map(enquiryFromRow)
        .filter((e): e is TradeInEnquiry => e !== null);
    } catch (err) {
      console.error("[emark] failed to list trade-in enquiries:", err);
      return [];
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        `tradein_enquiry?select=${encodeURIComponent(ENQUIRY_COLUMNS)}&order=created_at.desc&limit=${n}`
      );
      if (!res.ok) return [];
      return ((await res.json()) as Record<string, unknown>[])
        .map(enquiryFromRow)
        .filter((e): e is TradeInEnquiry => e !== null);
    } catch (err) {
      console.error("[emark] Data API unreachable listing enquiries:", err);
      return [];
    }
  }

  return [...memory.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, n);
}

/** One completed trade, reduced to what an estimate can be derived from. */
export interface SettledTrade {
  model: string;
  storage?: string;
  grade: Grade;
  settled: number;
}

/**
 * Every trade that actually completed at a known figure. Deliberately returns
 * raw rows rather than an average: what counts as enough evidence, and how to
 * turn it into a range, belongs in ./tradein-history.ts where it can be read.
 */
export async function settledTrades(): Promise<SettledTrade[]> {
  const row = (r: Record<string, unknown>): SettledTrade | null => {
    const model = typeof r.model === "string" ? r.model.trim() : "";
    const settled = Number(r.settled);
    // Prefer the grade a human assigned with the device in hand; the remote
    // grade is a guess from photographs and is the thing being calibrated.
    const g = (r.grade_on_inspection ?? r.grade) as Grade;
    if (!model || !Number.isFinite(settled) || settled <= 0 || !g) return null;
    return {
      model,
      storage: typeof r.storage === "string" && r.storage ? r.storage : undefined,
      grade: g,
      settled,
    };
  };

  const db = await table();
  if (db) {
    try {
      const res = await db.query(
        `SELECT model, storage, grade, grade_on_inspection, settled
           FROM tradein_enquiry
          WHERE settled IS NOT NULL AND model IS NOT NULL`
      );
      return res.rows.map(row).filter((t): t is SettledTrade => t !== null);
    } catch (err) {
      console.error("[emark] failed to read settled trades:", err);
      return [];
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        "tradein_enquiry?settled=not.is.null&model=not.is.null&select=model,storage,grade,grade_on_inspection,settled"
      );
      if (!res.ok) return [];
      const rows = (await res.json()) as Record<string, unknown>[];
      return rows.map(row).filter((t): t is SettledTrade => t !== null);
    } catch (err) {
      console.error("[emark] Data API unreachable for settled trades:", err);
      return [];
    }
  }

  // No database configured: whatever this process has seen. Enough to exercise
  // the loop in dev, and honestly empty after a restart.
  return [...memory.values()]
    .map((e): SettledTrade | null =>
      e.model && typeof e.settled === "number" && e.settled > 0
        ? {
            model: e.model,
            storage: e.storage,
            grade: e.gradeOnInspection ?? e.grade,
            settled: e.settled,
          }
        : null
    )
    .filter((t): t is SettledTrade => t !== null);
}
