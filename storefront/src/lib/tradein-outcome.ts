import { isGrade, type Grade } from "./tradein";
import { recordOutcome, type TradeInOutcome } from "./tradein-store";
import { forgetHistory, historyCoverage } from "./tradein-history";

/**
 * Validating and recording what the desk did with an enquiry.
 *
 * Extracted from the API route so the desk page (src/app/desk) and the route
 * (src/app/api/trade-in/[id]/outcome) cannot drift: a figure typed into the
 * desk form and one POSTed by a script must be accepted, rejected and stored on
 * exactly the same terms. Two copies of "is this a sane kwacha amount?" would
 * eventually disagree, and the disagreement would land in the history that
 * trade-in learns to quote from.
 */

/**
 * The statuses this app writes. `status` is deliberately not a CHECK constraint
 * in Postgres (ops writes it from outside too), so this list is a vocabulary,
 * not a guarantee about what is already in the column.
 */
export const OUTCOME_STATUSES = ["new", "offered", "completed", "declined"] as const;
export type OutcomeStatus = (typeof OUTCOME_STATUSES)[number];

export const STATUS_LABEL: Record<string, string> = {
  new: "Not looked at yet",
  offered: "Figure quoted, waiting on the customer",
  completed: "Traded in",
  declined: "Customer said no",
};

export type ParseResult = { ok: true; outcome: TradeInOutcome } | { ok: false; error: string };

/** Kwacha figure, or undefined. Rejects nonsense rather than coercing it to 0. */
function money(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "string" ? Number(v.replace(/[,\s]/g, "")) : Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return undefined;
  return Math.round(n * 100) / 100;
}

const sent = (v: unknown) => v !== undefined && v !== null && v !== "";

/**
 * Read an outcome out of an untrusted object — a JSON body or a submitted form.
 *
 * Distinguishes "didn't send a figure" from "sent one we won't accept": a desk
 * that fat-fingers an extra zero must be told the figure was rejected, not that
 * they sent nothing.
 */
export function parseOutcome(body: Record<string, unknown>): ParseResult {
  const offered = money(body.offered);
  const settled = money(body.settled);
  if ((sent(body.offered) && offered === undefined) || (sent(body.settled) && settled === undefined)) {
    return {
      ok: false,
      error: "That figure doesn't look right — send a kwacha amount between 0 and 10,000,000.",
    };
  }

  const rawInspection = body.grade_on_inspection ?? body.gradeOnInspection;
  const gradeOnInspection: Grade | undefined = isGrade(rawInspection) ? rawInspection : undefined;
  if (sent(rawInspection) && !gradeOnInspection) {
    return { ok: false, error: `Grade on inspection must be one of: ${OUTCOME_STATUSES.length ? "flawless, good, worn, broken" : ""}.` };
  }

  const rawStatus = typeof body.status === "string" ? body.status.trim().slice(0, 40) : "";
  // Settling a figure closes the enquiry whether or not a status was sent; an
  // outcome recorded as still "new" would be counted as open work forever.
  const status = rawStatus || (settled !== undefined ? "completed" : "offered");

  if (offered === undefined && settled === undefined && !gradeOnInspection && !rawStatus) {
    return {
      ok: false,
      error: "Nothing to record — send offered, settled, grade_on_inspection or status.",
    };
  }

  return { ok: true, outcome: { offered, settled, gradeOnInspection, status } };
}

export interface AppliedOutcome {
  /** False when the id matched no enquiry. */
  found: boolean;
  /** Completed trades on record afterwards. */
  settledTrades: number;
  /** model+grade pairs with enough consistent evidence to quote. */
  quotableCombos: number;
}

/**
 * Record it, and report where that leaves the history — the desk and the API
 * both show the evidence accumulating, which is the only visible reward for
 * closing an enquiry out properly.
 */
export async function applyOutcome(id: string, outcome: TradeInOutcome): Promise<AppliedOutcome> {
  const found = await recordOutcome(id, outcome);
  // A newly settled trade changes what history knows.
  if (found && outcome.settled !== undefined) forgetHistory();
  const coverage = await historyCoverage();
  return { found, settledTrades: coverage.settled, quotableCombos: coverage.quotableCombos };
}
