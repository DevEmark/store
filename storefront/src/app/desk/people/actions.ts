"use server";

import { revalidatePath, updateTag } from "next/cache";
import { record } from "@/lib/audit";
import {
  ROLES,
  ROLE_COPY,
  STAFF_TAG,
  can,
  listStaff,
  setStaffStatus,
  upsertStaff,
  validEmail,
  type Role,
} from "@/lib/ops";
import { getSession } from "@/lib/session";
import type { DeskResult } from "../actions";

/**
 * Adding and removing colleagues.
 *
 * Kept in its own file rather than folded into ../actions.ts because these are
 * the only writes that change who can perform the others. Every one of them
 * checks the `people` capability, not merely that the caller is staff — a
 * Server Action is a public POST endpoint, so a shop-floor account that never
 * sees this screen could still call it, and "the button wasn't rendered" is not
 * an access control.
 *
 * The two rules that keep the door from locking:
 *
 *   You cannot suspend or demote yourself. The last owner clicking the wrong
 *   row should not be the end of everyone's access, and there is never a good
 *   reason to remove your own key while standing inside.
 *
 *   You cannot remove the last owner. Someone has to be able to add the next
 *   person. `OPS_EMAILS` is the backstop underneath both, but a backstop that
 *   needs a Vercel login to use is not one an evening shift can reach.
 */

/** The signed-in user, if they may manage people. */
async function manager(): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  return (await can(session.email, "people")) ? session.email : null;
}

const DENIED: DeskResult = {
  ok: false,
  message: "Only an owner can add or remove people.",
};

function published(): void {
  updateTag(STAFF_TAG);
  revalidatePath("/desk/people");
}

function parseRole(raw: unknown): Role | null {
  const r = String(raw ?? "");
  return ROLES.includes(r as Role) ? (r as Role) : null;
}

/** Add a colleague, or change the name and role of one already listed. */
export async function saveStaff(_prev: DeskResult | null, form: FormData): Promise<DeskResult> {
  const actor = await manager();
  if (!actor) return DENIED;

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "");
  const role = parseRole(form.get("role"));
  const wasRole = String(form.get("wasRole") ?? "");

  if (!validEmail(email)) {
    return { ok: false, message: "That doesn't look like an email address.", field: email };
  }
  if (!role) return { ok: false, message: "Pick a role.", field: email };

  // Demoting yourself out of `people` leaves nobody able to undo it from this
  // screen, and the person doing it is by definition not trying to lose access.
  if (email === actor && role !== "owner") {
    return {
      ok: false,
      message: "You can't change your own role — ask another owner to do it.",
      field: email,
    };
  }

  if (wasRole && wasRole !== role && (await wouldStrandTheOwners(email, role))) {
    return {
      ok: false,
      message: "Someone has to stay an owner — make another person an owner first.",
      field: email,
    };
  }

  const res = await upsertStaff(email, name, role, actor);
  if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save.", field: email };

  await record({
    actor,
    action: wasRole ? "staff.role" : "staff.add",
    target: email,
    label: name.trim() || email,
    before: wasRole || null,
    after: role,
  });

  published();
  return {
    ok: true,
    message: wasRole
      ? `Now a ${ROLE_COPY[role].label.toLowerCase()}.`
      : `Added. ${name.trim() || email} can sign in with this email and open the desk.`,
    field: email,
  };
}

/** Suspend someone, or let them back in. */
export async function toggleStaff(_prev: DeskResult | null, form: FormData): Promise<DeskResult> {
  const actor = await manager();
  if (!actor) return DENIED;

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = String(form.get("status") ?? "") === "suspended" ? "suspended" : "active";

  if (email === actor) {
    return { ok: false, message: "You can't remove your own access.", field: email };
  }
  if (next === "suspended" && (await wouldStrandTheOwners(email, null))) {
    return {
      ok: false,
      message: "This is the only owner left — make someone else an owner first.",
      field: email,
    };
  }

  const res = await setStaffStatus(email, next);
  if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save.", field: email };

  await record({
    actor,
    action: "staff.status",
    target: email,
    label: email,
    before: next === "suspended" ? "active" : "suspended",
    after: next,
  });

  published();
  return {
    ok: true,
    message: next === "suspended" ? "Access removed." : "Access restored.",
    field: email,
  };
}

/**
 * Whether changing this person to `role` (or suspending them, when null) would
 * leave nobody who can manage people.
 *
 * Bootstrap owners count: if `OPS_EMAILS` still names somebody, the door is
 * never truly shut and the guard should not block an otherwise valid change.
 */
async function wouldStrandTheOwners(email: string, role: Role | null): Promise<boolean> {
  const staff = await listStaff();
  const owners = staff.filter(
    (s) => s.role === "owner" && s.status === "active" && s.email !== email
  );
  if (owners.length > 0) return false;
  return role !== "owner";
}
