import { cache } from "react";
import { dataApi, pg, rest, storageMode } from "./db";
import { ROLES, roleCan, validEmail, type Capability, type Role, type Staff } from "./roles";

/**
 * Who at E-MARK may see and change internal records, and what each of them is
 * allowed to touch. Server-only.
 *
 * This was an environment allowlist and nothing else. The reasoning was sound —
 * the set of people was tiny, and an env var is reviewed on deploy where a
 * database row is not — but it made onboarding a colleague an engineering task,
 * which is the wrong price for the most routine thing an employer does. The
 * list now lives in the `staff` table (migration 0010) and is managed from
 * /desk/people.
 *
 * `OPS_EMAILS` did not go away, and must not: it is the bootstrap. Anyone on it
 * is an owner whether or not the table has heard of them, which guarantees that
 * no sequence of clicks in the browser — and no database that has lost its
 * staff rows — can lock everybody out of the tools. It is the key under the mat,
 * and it is checked before the database is even consulted.
 *
 * Every check here fails closed. An unreachable database means "not staff", not
 * "everyone is staff": the failure mode of an outage must never be open doors.
 */

/* ---------- roles ---------- */

/**
 * The role vocabulary lives in ./roles, which imports nothing — a client
 * component cannot import a value from this file without pulling `pg` into the
 * browser bundle. Re-exported here so server callers have one import to reach
 * for; client components must import from ./roles directly.
 */
export {
  ROLES,
  ROLE_COPY,
  CAPABILITIES,
  roleCan,
  validEmail,
  type Role,
  type Capability,
  type Staff,
} from "./roles";

/* ---------- the bootstrap allowlist ---------- */

/** Emails from `OPS_EMAILS`, comma-separated. Always owners. */
function bootstrap(): string[] {
  const raw = process.env.OPS_EMAILS || process.env.OPS_EMAIL || "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isBootstrapOwner(email: string | undefined | null): boolean {
  if (!email) return false;
  return bootstrap().includes(email.trim().toLowerCase());
}

/* ---------- the staff table ---------- */

/** Cache tag on the staff read, expired the moment the People screen writes. */
export const STAFF_TAG = "staff";

/** Dev / no-database fallback, so local work doesn't need Supabase. */
const memory = new Map<string, Staff>();

function norm(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

function rowToStaff(r: Record<string, unknown>): Staff {
  return {
    email: String(r.email),
    name: String(r.name ?? ""),
    role: (ROLES.includes(r.role as Role) ? r.role : "staff") as Role,
    status: r.status === "suspended" ? "suspended" : "active",
    addedBy: String(r.added_by ?? ""),
    addedAt: String(r.added_at ?? ""),
  };
}

async function readStaff(): Promise<Staff[] | null> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT email, name, role, status, added_by, added_at FROM staff ORDER BY added_at`
      );
      return rows.map(rowToStaff);
    } catch (e) {
      console.error("[emark] staff read failed:", e);
      return null;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("staff?select=email,name,role,status,added_by,added_at&order=added_at", {
        // Short, because this list is the door: a suspension should take effect
        // in seconds, not at the leisure of a catalog-length TTL.
        revalidate: 30,
        tags: [STAFF_TAG],
      });
      if (!res.ok) {
        console.error(`[emark] staff read failed: ${res.status}`);
        return null;
      }
      return ((await res.json()) as Record<string, unknown>[]).map(rowToStaff);
    } catch (e) {
      console.error("[emark] staff read failed:", e);
      return null;
    }
  }

  return [...memory.values()];
}

/**
 * Everyone with access, bootstrap owners included.
 *
 * `cache` dedupes within a render — the desk layout asks, then the page asks
 * again.
 */
export const listStaff = cache(async (): Promise<Staff[]> => {
  const rows = (await readStaff()) ?? [];
  const byEmail = new Map(rows.map((s) => [s.email, s]));

  // The env list wins over whatever the table says. A row that demotes or
  // suspends a bootstrap owner must not be able to take the key out from under
  // the mat — that is the one guarantee this whole file rests on.
  for (const email of bootstrap()) {
    const existing = byEmail.get(email);
    byEmail.set(email, {
      email,
      name: existing?.name ?? "",
      role: "owner",
      status: "active",
      addedBy: existing?.addedBy || "OPS_EMAILS",
      addedAt: existing?.addedAt ?? "",
      fromEnv: true,
    });
  }

  return [...byEmail.values()].sort(
    (a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.email.localeCompare(b.email)
  );
});

/** This person's staff record, or null if they have no access. */
export async function staffMember(email: string | undefined | null): Promise<Staff | null> {
  if (!email) return null;
  const e = norm(email);

  // Checked without a database round-trip first: an outage must not lock out
  // the person whose job it is to fix the outage.
  if (isBootstrapOwner(e)) {
    const known = (await listStaff()).find((s) => s.email === e);
    return (
      known ?? {
        email: e,
        name: "",
        role: "owner",
        status: "active",
        addedBy: "OPS_EMAILS",
        addedAt: "",
        fromEnv: true,
      }
    );
  }

  const found = (await listStaff()).find((s) => s.email === e);
  return found && found.status === "active" ? found : null;
}

/** Whether this email may use the internal tools at all. */
export async function isOps(email: string | undefined | null): Promise<boolean> {
  return (await staffMember(email)) !== null;
}

/** Whether this email may perform a specific act. Fails closed. */
export async function can(
  email: string | undefined | null,
  capability: Capability
): Promise<boolean> {
  const member = await staffMember(email);
  return member ? roleCan(member.role, capability) : false;
}

/**
 * Whether anyone can get in. False means the tools are shut to everybody, which
 * the screens report as a setup problem rather than as a refusal.
 */
export async function opsConfigured(): Promise<boolean> {
  if (bootstrap().length > 0) return true;
  return (await listStaff()).length > 0;
}

/* ---------- writing ---------- */

export interface StaffWrite {
  ok: boolean;
  error?: string;
}

const REJECTED: StaffWrite = {
  ok: false,
  error: "The database didn't accept that — nothing was saved.",
};

const NO_DB: StaffWrite = {
  ok: false,
  error: "No database is connected, so there is nowhere to save this.",
};

/** Add a colleague, or update the name and role of one already listed. */
export async function upsertStaff(
  email: string,
  name: string,
  role: Role,
  addedBy: string
): Promise<StaffWrite> {
  const e = norm(email);
  if (!validEmail(e)) return { ok: false, error: "That doesn't look like an email address." };
  if (!ROLES.includes(role)) return { ok: false, error: "Unknown role." };
  const n = name.trim().slice(0, 80);

  const db = await pg();
  if (db) {
    try {
      await db.query(
        `INSERT INTO staff (email, name, role, added_by)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE
           SET name = EXCLUDED.name, role = EXCLUDED.role, status = 'active', updated_at = now()`,
        [e, n, role, addedBy]
      );
      return { ok: true };
    } catch (err) {
      console.error("[emark] staff write failed:", err);
      return REJECTED;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("staff?on_conflict=email", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({
          email: e,
          name: n,
          role,
          status: "active",
          added_by: addedBy,
          updated_at: new Date().toISOString(),
        }),
      });
      if (res.ok) return { ok: true };
      console.error(`[emark] staff write rejected: ${res.status} ${await res.text()}`);
      return REJECTED;
    } catch (err) {
      console.error("[emark] staff write failed:", err);
      return REJECTED;
    }
  }

  if (storageMode() === "memory") {
    memory.set(e, {
      email: e,
      name: n,
      role,
      status: "active",
      addedBy,
      addedAt: new Date().toISOString(),
    });
    return { ok: true };
  }
  return NO_DB;
}

/**
 * Suspend or restore someone.
 *
 * Never a delete. A person who has left should stop being able to sign in
 * without their name vanishing from the record of every price they changed —
 * the activity log stores an email, not a foreign key.
 */
export async function setStaffStatus(
  email: string,
  status: "active" | "suspended"
): Promise<StaffWrite> {
  const e = norm(email);
  if (isBootstrapOwner(e)) {
    return {
      ok: false,
      error: "This person is set in OPS_EMAILS, so their access can only be changed there.",
    };
  }

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `UPDATE staff SET status = $2, updated_at = now() WHERE email = $1 RETURNING email`,
        [e, status]
      );
      return rows.length ? { ok: true } : { ok: false, error: "That person isn't on the list." };
    } catch (err) {
      console.error("[emark] staff status write failed:", err);
      return REJECTED;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(`staff?email=eq.${encodeURIComponent(e)}`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
      });
      if (res.ok) return { ok: true };
      console.error(`[emark] staff status rejected: ${res.status}`);
      return REJECTED;
    } catch (err) {
      console.error("[emark] staff status write failed:", err);
      return REJECTED;
    }
  }

  if (storageMode() === "memory") {
    const rec = memory.get(e);
    if (!rec) return { ok: false, error: "That person isn't on the list." };
    memory.set(e, { ...rec, status });
    return { ok: true };
  }
  return NO_DB;
}
