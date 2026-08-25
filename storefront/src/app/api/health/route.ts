import { NextResponse } from "next/server";
import { catalogSource, tradePricingLive } from "@/lib/catalog-db";
import { pingStore } from "@/lib/store";
import { valuesApproved } from "@/lib/tradein";
import { historyCoverage } from "@/lib/tradein-history";
import { opsConfigured } from "@/lib/ops";
import { signinCodesConfigured } from "@/lib/signin-code";
import { checkSchema } from "@/lib/schema-check";

export const dynamic = "force-dynamic";

/**
 * Launch readiness, not just liveness. Each blocker names the thing that is
 * missing, so "are we ready?" is answered by a URL rather than by memory.
 *
 * `ready` false does not mean the storefront is down — it means something a
 * customer depends on is not wired up yet.
 */
export async function GET() {
  const [store, catalog, trade, schema] = await Promise.all([
    pingStore(),
    catalogSource(),
    tradePricingLive(),
    checkSchema(),
  ]);

  const env = {
    sessionSecret: Boolean(process.env.SESSION_SECRET),
    database: store.mode !== "memory",
    email: Boolean(process.env.RESEND_API_KEY),
    mailFrom: Boolean(process.env.MAIL_FROM),
    opsInbox: Boolean(process.env.OPS_EMAIL),
    assistant: Boolean(process.env.ANTHROPIC_API_KEY),
    /** Sign-in codes come from Supabase Auth — no second email service needed. */
    signinCodes: signinCodesConfigured(),
  };

  const blockers: string[] = [];
  if (!env.sessionSecret) blockers.push("SESSION_SECRET unset — sessions cannot be signed.");
  if (!env.database) blockers.push("No database configured — orders would live in memory only.");
  if (!store.ok) blockers.push(`Order store unreachable: ${store.error ?? "unknown error"}.`);
  if (catalog.seeded)
    blockers.push("Catalog is falling back to the bundled seed — ops price changes will not show.");
  // A migration that exists in the repo is not a migration that has run. This
  // one is first among the data blockers because it is the cheapest to fix and
  // the most expensive to miss: `customer_credential` was absent for a day and
  // the only symptom anyone saw was that sign-in "didn't work".
  for (const m of schema.missing)
    blockers.push(
      `Table "${m.table}" is missing — run the migration in supabase/migrations. Without it: ${m.breaks}.`
    );
  // Nobody can sign in if nothing can send a code. Supabase Auth is the way this
  // happens now; Resend only still counts because the fallback path uses it.
  if (!env.signinCodes && !env.email)
    blockers.push("Nothing can send sign-in codes — configure Supabase Auth (SUPABASE_URL + a key) so customers can sign in.");
  if (env.email && !env.mailFrom)
    blockers.push("MAIL_FROM unset — Resend is configured but has no verified sender to send from.");

  // Not blockers: the store sells fine without these, but they are worth seeing.
  const warnings: string[] = [];
  // Supabase Auth sends sign-in codes and nothing else — it has no API for
  // arbitrary mail. So order and quote alerts still need their own sender. Not a
  // blocker: the order is safely in the database either way, and /trade-desk
  // shows it. It does mean nobody gets told without opening the desk.
  if (!env.email || !env.opsInbox)
    warnings.push(
      "No order alerts — a sale or quote lands in the database but nobody is emailed. Watch /trade-desk, or set RESEND_API_KEY, MAIL_FROM and OPS_EMAIL."
    );
  if (!trade.approved)
    warnings.push(
      "Trade price list is not approved — every shopper sees retail. Load the real rates, then approve the list."
    );
  if (trade.approved && trade.accounts === 0)
    warnings.push("Trade pricing is approved but no trade accounts exist yet, so nobody can use it.");
  if (!env.assistant) warnings.push("ANTHROPIC_API_KEY unset — the shopping assistant is hidden.");

  // Same shape of gate as the trade price list, and reported the same way, so
  // "why does trade-in not show a figure?" is answered here rather than by
  // reading the source.
  //
  // `history` is how far the learning loop has got: trade-in is meant to start
  // by handing off to a person and earn the right to quote from completed
  // trades. Without this, "have we got enough data yet?" is unanswerable.
  const coverage = await historyCoverage();
  const tradeIn = {
    valuesApproved: valuesApproved(),
    outcomeRecording: (await opsConfigured()) || Boolean(process.env.TRADEIN_DESK_SECRET),
    desk: { allowlist: (await opsConfigured()), scriptSecret: Boolean(process.env.TRADEIN_DESK_SECRET) },
    history: {
      settledTrades: coverage.settled,
      quotableCombos: coverage.quotableCombos,
      ready: coverage.ready.slice(0, 20),
    },
  };
  if (!tradeIn.outcomeRecording)
    warnings.push(
      "No way to record trade-in outcomes — set OPS_EMAILS so the desk can sign in to /trade-desk (or TRADEIN_DESK_SECRET for scripts). Until then nothing is learned from completed trades and trade-in can never quote."
    );
  else if (coverage.settled === 0)
    warnings.push(
      "No completed trade-ins recorded yet. Estimates derive from settled figures, so until the desk posts outcomes there is nothing to quote from."
    );
  if (!tradeIn.valuesApproved && coverage.quotableCombos > 0)
    warnings.push(
      `Trade-in history now covers ${coverage.quotableCombos} model/grade combination(s) with enough consistent evidence to quote, but TRADEIN_VALUES_APPROVED is not set. Review what the history says, then switch it on.`
    );
  else if (!tradeIn.valuesApproved)
    warnings.push(
      "Trade-in quotes no figure — no model/grade has enough completed trades behind it yet. This is expected early on; the flow still takes enquiries."
    );

  const ready = blockers.length === 0;
  return NextResponse.json(
    { ready, blockers, warnings, store, schema, catalog, trade, tradeIn, env },
    { status: ready ? 200 : 503 }
  );
}
