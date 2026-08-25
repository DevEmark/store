import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { recordOutcome, type TradeInOutcome } from "@/lib/tradein-store";
import { forgetHistory, historyCoverage } from "@/lib/tradein-history";
import { isOps, opsConfigured } from "@/lib/ops";
import { getSession } from "@/lib/session";
import type { Grade } from "@/lib/tradein";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The desk writing back what it did with an enquiry.
 *
 * This endpoint is the whole reason trade-in can ever quote. The intake grades
 * a device and hands it to a person; that person offers a figure and either
 * completes the trade or doesn't. Unless the completed figure comes back here,
 * there is no history, and "we'll use estimates once we have data" stays a
 * plan forever. See src/lib/tradein-history.ts.
 *
 * Auth: shared secret in `Authorization: Bearer <TRADEIN_DESK_SECRET>`. Disabled
 * without it — an unauthenticated write here would let anyone poison the figures
 * the storefront eventually quotes from.
 */

const GRADES: Grade[] = ["flawless", "good", "worn", "broken"];

/** Machine caller: shared secret. Used by scripts and by anything off-site. */
function bearerOk(req: Request): boolean {
  const secret = process.env.TRADEIN_DESK_SECRET;
  if (!secret) return false;
  const presented = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  // hash both sides so timingSafeEqual never sees mismatched lengths
  const a = createHash("sha256").update(presented).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/**
 * Two credentials, one write path. A person on the desk signs in and uses
 * /trade-desk; a script sends the bearer secret. Both land here so there is a
 * single place where an outcome can be recorded and audited.
 */
async function authorised(req: Request): Promise<boolean> {
  if (bearerOk(req)) return true;
  const session = await getSession();
  return isOps(session?.email);
}

/** Kwacha figure, or undefined. Rejects nonsense rather than coercing it to 0. */
function money(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return undefined;
  return Math.round(n * 100) / 100;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.TRADEIN_DESK_SECRET && !(await opsConfigured())) {
    return NextResponse.json(
      {
        error:
          "Outcome recording isn't configured — set OPS_EMAILS so the desk can sign in, or TRADEIN_DESK_SECRET for scripted access.",
      },
      { status: 503 }
    );
  }
  if (!(await authorised(req))) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Distinguish "didn't send a figure" from "sent one we won't accept" — a desk
  // that fat-fingers an extra zero should be told the figure was rejected, not
  // that they sent nothing.
  const sent = (v: unknown) => v !== undefined && v !== null && v !== "";
  const offered = money(body.offered);
  const settled = money(body.settled);
  if ((sent(body.offered) && offered === undefined) || (sent(body.settled) && settled === undefined)) {
    return NextResponse.json(
      { error: "That figure doesn't look right — send a kwacha amount between 0 and 10,000,000." },
      { status: 400 }
    );
  }
  const rawGrade = typeof body.grade_on_inspection === "string" ? body.grade_on_inspection : "";
  const gradeOnInspection = GRADES.includes(rawGrade as Grade) ? (rawGrade as Grade) : undefined;

  const rawStatus = typeof body.status === "string" ? body.status.trim().slice(0, 40) : "";
  // Settling a figure closes the enquiry whether or not a status was sent; an
  // outcome recorded as still "new" would be counted as open work forever.
  const status = rawStatus || (settled !== undefined ? "completed" : "offered");

  if (offered === undefined && settled === undefined && !gradeOnInspection && !rawStatus) {
    return NextResponse.json(
      { error: "Nothing to record — send offered, settled, grade_on_inspection or status." },
      { status: 400 }
    );
  }

  const outcome: TradeInOutcome = { offered, settled, gradeOnInspection, status };
  const ok = await recordOutcome(id, outcome);
  if (!ok) {
    return NextResponse.json({ error: `No trade-in enquiry ${id}` }, { status: 404 });
  }

  // A newly settled trade changes what history knows, so drop the cache and
  // report where that leaves us — the desk can see the evidence accumulating.
  if (settled !== undefined) forgetHistory();
  const coverage = await historyCoverage();

  return NextResponse.json({
    ok: true,
    id,
    recorded: { offered, settled, gradeOnInspection, status },
    history: { settled: coverage.settled, quotableCombos: coverage.quotableCombos },
  });
}
