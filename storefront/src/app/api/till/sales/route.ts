import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isOps } from "@/lib/ops";
import { closeOut, salesToday } from "@/lib/books";

/**
 * Today's takings, for the till's Transactions and Day views.
 *
 * Gated like everything else on the counter: turnover, tender split and what
 * each customer paid are the most commercially sensitive numbers the business
 * has, and once Books has a second tenant this route is the seam where one
 * merchant could read another's day.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!(await isOps(session.email))) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  try {
    const sales = await salesToday();
    return NextResponse.json({ sales, day: closeOut(sales) });
  } catch (e) {
    console.error("[emark] till: could not read today's sales:", e);
    return NextResponse.json({ error: "Couldn't read today's sales" }, { status: 503 });
  }
}
