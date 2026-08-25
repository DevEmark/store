/**
 * Trade-in.
 *
 * A shopper brings an old device and puts its value towards a new one. Note
 * this has nothing to do with *trade pricing* (business rates) — the two share
 * a word and confuse everybody; see supabase/TRADE-PRICING.md.
 *
 * ── Why there are no prices in here ──────────────────────────────────────
 *
 * What a used iPhone 13 is worth in Lusaka is a real commercial figure. It
 * depends on what E-MARK can resell it for, what the refurb costs, and what
 * the desk is willing to carry — and nobody at E-MARK has supplied those
 * numbers. So this module ships the *mechanism* (families, condition grading,
 * a deterministic estimate) with the figures switched off, exactly as the
 * trade price list did: quoting an invented number is worse than quoting none,
 * because a shopper who is told "K4,500" and offered K2,000 in store has been
 * lied to and will say so.
 *
 * Switching it on is a deliberate two-step, same as trade pricing:
 *   1. Replace BASE_VALUES with rates E-MARK has actually agreed.
 *   2. Set TRADEIN_VALUES_APPROVED=true in the environment.
 *
 * Until then the flow still works and is still worth having: it captures the
 * device and its condition, and routes a real enquiry to the desk, instead of
 * the static page that told people to walk into a shop.
 */

export type Grade = "flawless" | "good" | "worn" | "broken";

/** Every grade, in descending order of value. The only accepted set anywhere. */
export const GRADES: Grade[] = ["flawless", "good", "worn", "broken"];

export function isGrade(v: unknown): v is Grade {
  return typeof v === "string" && (GRADES as string[]).includes(v);
}

/**
 * The four words the desk actually uses for the state of a device.
 *
 * These are Emmanuel's, from the intake sheet he had been sending customers by
 * hand (2026-08-17): "Physical Condition: Excellent | Good | Fair | Poor". The
 * form used to offer three of its own invention — clean / marked / damaged —
 * which meant the website and the desk graded the same phone in two different
 * vocabularies and someone had to translate. Now there is one.
 *
 * Records written before that change carry the old three; `asCosmetic` below
 * reads them, so nothing in the desk's history has to be migrated.
 */
export type Cosmetic = "excellent" | "good" | "fair" | "poor";

export const COSMETICS: Cosmetic[] = ["excellent", "good", "fair", "poor"];

/** Legacy (clean / marked / damaged) or current, → current. */
export function asCosmetic(v: unknown, fallback: Cosmetic = "good"): Cosmetic {
  if (typeof v !== "string") return fallback;
  if ((COSMETICS as string[]).includes(v)) return v as Cosmetic;
  if (v === "clean") return "excellent";
  if (v === "marked") return "good";
  if (v === "damaged") return "poor";
  return fallback;
}

export interface Condition {
  /** Does it switch on and hold a charge? */
  powersOn: boolean;
  /** Screen intact — no cracks, no dead pixels. */
  screenIntact: boolean;
  /** Free of iCloud / Google / carrier locks. */
  unlocked: boolean;
  /** Cosmetic state of the body, in the desk's own words. */
  cosmetic: Cosmetic;
}

export interface DeviceFamily {
  id: string;
  label: string;
  /**
   * How long the shopper has had it. Emmanuel's question 3 — "How long have
   * you used this device?" — and the same axis the estimate uses, so it is the
   * one age question the form asks.
   *
   * It used to be generation bands ("iPhone 12–14", "S20–S23"), which asked the
   * shopper to place their own phone in a range while the very next field asked
   * for the exact model. Duration is the thing the model number does not tell
   * you, and it is the same list for every family, which is why it is a
   * constant now rather than per-family data.
   */
  ages: string[];
}

/** Ownership bands, longest-valued first — index 0 is worth the most. */
export const OWNERSHIP: string[] = [
  "Under 6 months",
  "6–12 months",
  "1–2 years",
  "2–4 years",
  "Over 4 years",
];

export const FAMILIES: DeviceFamily[] = [
  { id: "iphone", label: "iPhone", ages: OWNERSHIP },
  { id: "samsung", label: "Samsung Galaxy", ages: OWNERSHIP },
  { id: "android", label: "Another Android phone", ages: OWNERSHIP },
  { id: "laptop", label: "Laptop", ages: OWNERSHIP },
  { id: "tablet", label: "Tablet", ages: OWNERSHIP },
];

/**
 * Condition → grade. Deliberately strict about the two things that actually
 * decide whether a device can be resold at all: it has to switch on, and it
 * has to not be locked to somebody else's account.
 */
export function grade(c: Condition): Grade {
  if (!c.powersOn || !c.unlocked) return "broken";
  if (!c.screenIntact || c.cosmetic === "poor") return "worn";
  if (c.cosmetic === "fair") return "worn";
  if (c.cosmetic === "good") return "good";
  return "flawless";
}

export const GRADE_COPY: Record<Grade, { label: string; blurb: string; accent: string }> = {
  flawless: {
    label: "Like new",
    blurb: "Clean, working and unlocked — the best band we offer.",
    accent: "acc-lime",
  },
  good: {
    label: "Good",
    blurb: "Working and unlocked, with the normal marks of being used.",
    accent: "acc-teal",
  },
  worn: {
    label: "Worn",
    blurb: "Working, but the screen or body needs repair before resale.",
    accent: "acc-mango",
  },
  broken: {
    label: "Needs checking",
    blurb:
      "A device that won't power on, or is still locked to an account, has to be looked at in person — a locked device can't be resold at all.",
    accent: "acc-coral",
  },
};

/* ── the figures, switched off ─────────────────────────────────────────── */

/**
 * PLACEHOLDER. Not E-MARK's rates — these are shaped like a valuation table so
 * the flow can be tested end to end, and they are never shown to a shopper
 * unless someone deliberately approves them. Replace before approving.
 */
const BASE_VALUES: Record<string, number[]> = {
  // One entry per OWNERSHIP band, in the same order.
  iphone: [0, 0, 0, 0, 0],
  samsung: [0, 0, 0, 0, 0],
  android: [0, 0, 0, 0, 0],
  laptop: [0, 0, 0, 0, 0],
  tablet: [0, 0, 0, 0, 0],
};

const GRADE_MULTIPLIER: Record<Grade, number> = {
  flawless: 1,
  good: 0.8,
  worn: 0.5,
  broken: 0,
};

/**
 * Whether the storefront may quote a trade-in figure at all. Off unless
 * explicitly switched on, so a fresh deploy quotes nothing rather than quoting
 * the placeholder table above.
 */
export function valuesApproved(): boolean {
  return process.env.TRADEIN_VALUES_APPROVED === "true";
}

export interface Estimate {
  grade: Grade;
  /** Present only when real rates have been loaded and approved. */
  range?: { low: number; high: number };
  /** Why there is no figure, when there isn't one. */
  withheld?: "not-approved" | "needs-inspection";
}

export function estimate(familyId: string, ageIndex: number, c: Condition): Estimate {
  const g = grade(c);
  if (g === "broken") return { grade: g, withheld: "needs-inspection" };
  if (!valuesApproved()) return { grade: g, withheld: "not-approved" };

  const base = BASE_VALUES[familyId]?.[ageIndex] ?? 0;
  if (base <= 0) return { grade: g, withheld: "not-approved" };

  const mid = base * GRADE_MULTIPLIER[g];
  // A band, not a number: the final figure is set on inspection and a single
  // number reads as a promise.
  return { grade: g, range: { low: Math.round(mid * 0.85), high: Math.round(mid) } };
}
