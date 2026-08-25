/**
 * The role vocabulary: what the roles are, what each one may do, and how to
 * describe them to a person.
 *
 * Split out of ./ops for one hard reason. `ops.ts` reaches the database, so it
 * imports ./db, which imports `pg` — and the People screen is a client
 * component that needs `ROLES` and `ROLE_COPY` to render its dropdown. Importing
 * them from ./ops pulled the entire Postgres driver into the browser bundle,
 * which fails the build on `net`, `tls`, `dns` and `fs`.
 *
 * TypeScript will not catch that: `import type` is erased, but `ROLES` is a real
 * array at runtime and drags its whole module graph with it. So the rule is the
 * same one at the top of ./catalog — this module must stay free of server-only
 * imports, and it has no imports at all, which is the easiest way to keep it
 * true.
 */

export type Role = "owner" | "manager" | "staff";

export const ROLES: Role[] = ["owner", "manager", "staff"];

/**
 * What each role can do. Named for the act, not the screen, so moving a control
 * between tabs doesn't silently move who can use it.
 *
 *   people  — add, suspend and re-role colleagues
 *   website — rewrite the storefront's copy
 *   pricing — change prices, stock and whether a product is listed
 *   desk    — open the internal tools at all: the till, the trade queue, Today
 */
export type Capability = "people" | "website" | "pricing" | "desk";

export const CAPABILITIES: Capability[] = ["desk", "website", "pricing", "people"];

const GRANTS: Record<Role, Capability[]> = {
  owner: ["people", "website", "pricing", "desk"],
  manager: ["website", "pricing", "desk"],
  // Deliberately not "pricing". The person at the counter needs to sell what is
  // on the shelf; letting them also decide what it costs is how a shop loses
  // money quietly. They can still see Today, run the till and work the trade
  // queue, which is the whole of the job.
  staff: ["desk"],
};

export const ROLE_COPY: Record<Role, { label: string; blurb: string }> = {
  owner: {
    label: "Owner",
    blurb: "Everything, including adding and removing people.",
  },
  manager: {
    label: "Manager",
    blurb: "Website copy, prices, stock and orders. Can't manage people.",
  },
  staff: {
    label: "Shop floor",
    blurb: "The till, trade-ins and the Today view. Can't change prices or the website.",
  },
};

export function roleCan(role: Role, capability: Capability): boolean {
  return GRANTS[role].includes(capability);
}

/** One person with access. Shape only — the reads and writes live in ./ops. */
export interface Staff {
  email: string;
  name: string;
  role: Role;
  status: "active" | "suspended";
  addedBy: string;
  addedAt: string;
  /**
   * True when this person's access comes from `OPS_EMAILS` rather than a row.
   * The People screen shows it, because "you cannot remove this one from here"
   * needs a reason attached to it.
   */
  fromEnv?: boolean;
}

export function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
