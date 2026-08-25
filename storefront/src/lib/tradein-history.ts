import { valuesApproved, type Grade } from "./tradein";
import { settledTrades, type SettledTrade } from "./tradein-store";

/**
 * Estimates derived from trades E-MARK has actually completed.
 *
 * ── Why not a rate table ────────────────────────────────────────────────
 *
 * The plan for trade-in is: grade the device and hand it to a person now, and
 * start quoting later. The obvious way to do "later" is for somebody to sit
 * down and author a price list, which is how BASE_VALUES in ./tradein.ts was
 * shaped — and it has sat empty since, because authoring one from nothing is a
 * guess wearing a table's clothes.
 *
 * This is the other way round. Every completed trade is written back with what
 * it settled at (see recordOutcome). Once enough of them exist for a given
 * model and grade, that *is* the rate — observed, not invented, and it moves on
 * its own as the second-hand market moves.
 *
 * ── The two locks ───────────────────────────────────────────────────────
 *
 * A figure is only shown when BOTH hold:
 *   1. There is enough evidence for this exact model and grade (MIN_SAMPLES),
 *      and the evidence is not self-contradictory (MAX_SPREAD).
 *   2. TRADEIN_VALUES_APPROVED=true — somebody at E-MARK has looked at what
 *      the history says and agreed it may be shown to customers.
 *
 * The first lock stops a confident-sounding number being computed from two
 * trades. The second stops the first lock being the only thing between a
 * customer and a figure nobody reviewed.
 */

/** Completed trades needed for one model+grade before it can be quoted at all. */
const MIN_SAMPLES = 5;

/**
 * Reject when the spread is this wide or worse (highest ÷ lowest). Trades that
 * disagree by more than this are not measuring the same thing — usually storage
 * tiers or undisclosed damage — and averaging them produces a figure that is
 * wrong for every actual device.
 */
const MAX_SPREAD = 2.5;

/** How long the history is held before re-reading. Outcomes trickle in slowly. */
const CACHE_MS = 5 * 60 * 1000;

export interface HistoryEstimate {
  low: number;
  high: number;
  /** Completed trades this came from — worth showing ops, never the customer. */
  samples: number;
}

export type HistoryVerdict =
  | { quotable: true; estimate: HistoryEstimate }
  | { quotable: false; reason: "not-approved" | "too-few" | "too-inconsistent"; samples: number };

let cache: { at: number; trades: SettledTrade[] } | null = null;

async function history(): Promise<SettledTrade[]> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) return cache.trades;
  const trades = await settledTrades();
  cache = { at: now, trades };
  return trades;
}

/** Drop the cache — call after writing an outcome so ops sees it immediately. */
export function forgetHistory(): void {
  cache = null;
}

/** Linear-interpolated percentile over a sorted ascending array. */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/**
 * Two devices of the same model and grade can still differ by storage tier, so
 * prefer trades that match storage too — but fall back to the model as a whole
 * rather than refusing to quote, because storage was not recorded before the
 * photo-led intake existed.
 */
function relevant(trades: SettledTrade[], model: string, grade: Grade, storage?: string) {
  const m = model.trim().toLowerCase();
  const sameModelGrade = trades.filter(
    (t) => t.model.trim().toLowerCase() === m && t.grade === grade
  );
  if (!storage) return sameModelGrade;
  const s = storage.trim().toLowerCase();
  const exact = sameModelGrade.filter((t) => t.storage?.trim().toLowerCase() === s);
  return exact.length >= MIN_SAMPLES ? exact : sameModelGrade;
}

/**
 * What history says this device is worth, or why it can't say.
 *
 * The band runs from the 25th percentile to the median of what comparable
 * devices actually settled at — deliberately the lower half. A shopper quoted
 * the top of the observed range and then offered the middle has been let down;
 * quoted the lower half and offered the middle, they have not. The final figure
 * is still set on inspection either way.
 */
export async function estimateFromHistory(
  model: string,
  grade: Grade,
  storage?: string
): Promise<HistoryVerdict> {
  // A device that won't power on or is still locked never gets a remote figure,
  // whatever the history says — it has to be looked at.
  if (grade === "broken") return { quotable: false, reason: "too-few", samples: 0 };

  const matches = relevant(await history(), model, grade, storage);
  const samples = matches.length;

  if (samples < MIN_SAMPLES) return { quotable: false, reason: "too-few", samples };

  const figures = matches.map((t) => t.settled).sort((a, b) => a - b);
  if (figures[figures.length - 1] / figures[0] >= MAX_SPREAD) {
    return { quotable: false, reason: "too-inconsistent", samples };
  }

  // Approval is checked last so ops can see, via /api/health, that the evidence
  // is ready and only the sign-off is outstanding.
  if (!valuesApproved()) return { quotable: false, reason: "not-approved", samples };

  return {
    quotable: true,
    estimate: {
      low: Math.round(percentile(figures, 0.25)),
      high: Math.round(percentile(figures, 0.5)),
      samples,
    },
  };
}

export interface HistoryCoverage {
  /** Completed trades on record. */
  settled: number;
  /** model+grade pairs with enough consistent evidence to quote. */
  quotableCombos: number;
  /**
   * The pairs themselves, most evidence first, each with the band it would
   * quote. For ops, not for customers: approving the gate means agreeing to
   * show these numbers, which is impossible to do without seeing them.
   */
  ready: { model: string; grade: Grade; samples: number; low: number; high: number }[];
}

/**
 * How close the history is to being able to quote. Surfaced on /api/health so
 * "when can we start showing figures?" is answered by a URL rather than by
 * somebody's recollection of how many trades have gone through.
 */
export async function historyCoverage(): Promise<HistoryCoverage> {
  const trades = await history();
  const buckets = new Map<string, number[]>();

  for (const t of trades) {
    const key = `${t.model.trim().toLowerCase()}|${t.grade}`;
    const list = buckets.get(key);
    if (list) list.push(t.settled);
    else buckets.set(key, [t.settled]);
  }

  const ready: HistoryCoverage["ready"] = [];
  for (const [key, figures] of buckets) {
    if (figures.length < MIN_SAMPLES) continue;
    const sorted = [...figures].sort((a, b) => a - b);
    if (sorted[sorted.length - 1] / sorted[0] >= MAX_SPREAD) continue;
    const [model, grade] = key.split("|");
    ready.push({
      model,
      grade: grade as Grade,
      samples: figures.length,
      // The same band estimateFromHistory would produce, so what ops reviews is
      // exactly what a customer would be shown.
      low: Math.round(percentile(sorted, 0.25)),
      high: Math.round(percentile(sorted, 0.5)),
    });
  }
  ready.sort((a, b) => b.samples - a.samples);

  return { settled: trades.length, quotableCombos: ready.length, ready };
}
