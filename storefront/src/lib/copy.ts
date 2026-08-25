import { cache } from "react";
import { dataApi, pg, rest, storageMode } from "./db";

/**
 * The words on the storefront that someone at E-MARK can change without a
 * deploy. Server-only — the write path talks to the database.
 *
 * Two halves, and the split is the whole point:
 *
 *   The registry below declares every editable field, with the exact string the
 *   page shipped with as its default. It is code, so it is reviewed, and it is
 *   the only list /desk will render — an ops user cannot invent a field, only
 *   rewrite one that a designer already placed.
 *
 *   The `site_copy` table holds overrides. A key with no row renders its
 *   default, which means an empty table (or an unreachable database, or a fresh
 *   clone with no DATABASE_URL) renders exactly the page we ship. There is no
 *   state in which the store loses its own copy because the CMS is down.
 *
 * Retiring a field is therefore just deleting it from the registry: the row can
 * stay, unread, and nothing 500s. Adding one is adding an entry here and
 * reading it in the component — no migration.
 *
 * What does NOT belong here: prices, stock, product names and category blurbs
 * all live in the commerce core already (see ./catalog-db). This is for the
 * editorial copy that was hard-coded in JSX.
 */

export interface CopyField {
  /** dotted path, e.g. "home.masthead.heading" */
  key: string;
  /** what the person editing sees above the box */
  label: string;
  /** the string the page ships with; also what "reset" restores */
  default: string;
  /** where on the site this appears, in words an ops user can act on */
  help?: string;
  /** rows for the textarea; 1 renders a single-line input */
  lines?: number;
  /**
   * Roughly how long this can be before the design breaks. Advisory in the UI,
   * enforced on write — a 900-character "heading" would not wrap, it would
   * push the hero off the screen.
   */
  max: number;
}

export interface CopyGroup {
  id: string;
  title: string;
  note?: string;
  fields: CopyField[];
}

/**
 * Grouped the way the page scrolls, not alphabetically: someone told "change
 * the bit above the blue band" finds it by walking the page in order.
 */
export const COPY_GROUPS: CopyGroup[] = [
  {
    id: "meta",
    title: "Search & sharing",
    note: "What Google and WhatsApp show for the home page. Not visible on the site itself.",
    fields: [
      {
        key: "meta.home.title",
        label: "Page title",
        default: "E-MARK — Zambia's technology store",
        help: "The browser tab and the blue line in search results.",
        lines: 1,
        max: 70,
      },
      {
        key: "meta.home.description",
        label: "Search description",
        default:
          "Genuine phones, computers, audio and gaming in kwacha. Same-day delivery in Lusaka, nationwide courier, 12-month international warranty. Trade pricing for Zambian business.",
        help: "Google truncates past about 160 characters.",
        lines: 3,
        max: 200,
      },
    ],
  },
  {
    id: "masthead",
    title: "Hero",
    note:
      "The opening screen, over the VR photograph. One still frame since 2026-08-13 — it used to be a slideshow with four products rotating behind this.",
    fields: [
      {
        key: "home.masthead.heading",
        label: "Headline",
        default: "Technology Starts Here.",
        help: "The page's main heading. Two or three words per line at this size — keep it short.",
        lines: 1,
        max: 44,
      },
      {
        key: "home.masthead.sub",
        label: "Sub-line",
        default: "Personal. Business. AI. Innovation.",
        lines: 1,
        max: 80,
      },
      { key: "home.masthead.cta_primary", label: "First button", default: "Store", lines: 1, max: 24 },
      {
        key: "home.masthead.cta_secondary",
        label: "Second button",
        default: "Business",
        lines: 1,
        max: 24,
      },
    ],
  },
  {
    id: "enterprise",
    title: "Enterprise solutions",
    // ---- read this before editing any section below ----
    // The landing page was recomposed to the approved design on 2026-08-13, and
    // it inverted what these two fields do. What used to be the small label
    // above a heading is now the big heading itself, and what used to be the
    // heading is the pill of copy under it. The keys were left alone so that
    // anything already overridden in site_copy kept working; only these labels
    // moved. So: "Heading" is the key ending in `.chip`, and that is not a
    // mistake. See <SectionIntro>.
    note: "The dark photographic screen, third down.",
    fields: [
      {
        key: "home.enterprise.chip",
        label: "Heading",
        default: "Enterprise Solutions",
        help: "Sets very large. The name of the section — two or three words.",
        lines: 1,
        max: 30,
      },
      {
        key: "home.enterprise.heading",
        label: "Tagline pill",
        default: "Built Around Your Business.",
        help: "The line inside the rounded pill under the heading.",
        lines: 1,
        max: 60,
      },
      {
        key: "home.enterprise.body",
        label: "Body",
        // This named mining specifically from 2026-08-04 ("most of our tech is
        // built for mining companies" — Njavwa), on the principle that one
        // sector named beats four hedged. The approved design of 2026-08-13
        // writes it generically, and the design is the later instruction from
        // the same person, so it wins. WORTH RAISING BEFORE LAUNCH: if the
        // pitch is still mining-led, this is the line that says so, and the
        // sentence to restore is
        //   "Custom software and AI for Zambia's mines — and the businesses
        //    whose work stopped fitting anything off the shelf."
        default:
          "Custom software, AI and enterprise technology solutions built around the way your business works.",
        lines: 4,
        max: 340,
      },
      {
        key: "home.enterprise.cta",
        label: "Button",
        default: "Explore Solutions",
        lines: 1,
        max: 34,
      },
    ],
  },
  {
    id: "everyday",
    title: "Discover",
    note: "Above the four-product row, second screen down.",
    fields: [
      {
        key: "home.everyday.lead",
        label: "Heading",
        default: "Discover Technology For Everyday Life.",
        lines: 1,
        max: 60,
      },
      {
        key: "home.everyday.rest",
        label: "Second line",
        default: "From Home to Work. Stay Connected All Day",
        help: "Renders in grey under the heading.",
        lines: 2,
        max: 90,
      },
      { key: "home.everyday.cta", label: "Button", default: "Shop Now", lines: 1, max: 24 },
    ],
  },
  {
    id: "inclusion",
    title: "Digital inclusion",
    note: "The full-width blue screen. The only saturated colour on the page.",
    fields: [
      {
        key: "home.inclusion.chip",
        label: "Heading",
        default: "Digital Inclusion",
        help: "Sets very large. See the note on the enterprise section above.",
        lines: 1,
        max: 30,
      },
      {
        key: "home.inclusion.heading",
        label: "Tagline pill",
        default: "Digital Inclusion Starts With You.",
        help: "The line inside the rounded pill under the heading.",
        lines: 1,
        max: 52,
      },
      {
        key: "home.inclusion.body",
        label: "Body",
        default:
          "Help bridge Africa's digital divide by expanding access to technology, Artificial Intelligence, digital skills, and innovation.",
        lines: 3,
        max: 220,
      },
      { key: "home.inclusion.cta", label: "Button", default: "Donate Now", lines: 1, max: 24 },
    ],
  },
  {
    id: "newin",
    // The id stays "newin" — /desk anchors point at it — but the "New in"
    // product row it named was dropped on 2026-08-13 with the move to the
    // approved design, along with its two copy fields. What is left is the
    // launch screen: one feature card and the new arrivals beside it.
    title: "Just launched",
    note: "The heading, the feature card, and the new arrivals beside it.",
    fields: [
      { key: "home.feature.heading", label: "Heading", default: "Just Launched", lines: 1, max: 40 },
      {
        key: "home.feature.chip",
        label: "Tagline pill",
        // "New Tech" — the capital T was a typo that survived three passes, and
        // is now the design's, deliberately, in the pale blue pill.
        default: "New Tech.",
        help: "The pale blue pill under the heading.",
        lines: 1,
        max: 24,
      },
      {
        key: "home.feature.product",
        label: "Feature product name",
        default: "Samsung Galaxy Z Fold8",
        help: "Plain text — this panel is merchandising, not a catalog entry.",
        lines: 1,
        max: 40,
      },
      {
        key: "home.feature.body",
        label: "Feature description",
        default: "An all-new foldable design for watching and enjoying content.",
        lines: 2,
        max: 140,
      },
      { key: "home.feature.cta", label: "Feature link", default: "Buy Now", lines: 1, max: 24 },
    ],
  },
  {
    id: "robotics",
    title: "Robotics & AI",
    note:
      "The photograph from the AI for Good & Robotics for Good Youth Challenge, with the blue card over it. The button goes to the Hub's AI programme.",
    fields: [
      { key: "home.robotics.chip", label: "Heading", default: "Robotics & AI", lines: 1, max: 30 },
      {
        key: "home.robotics.heading",
        label: "Tagline pill",
        default: "AI for Good & Robotics for Good Youth Challenge",
        help: "Wraps to two lines inside the pill, which is what the design does.",
        lines: 2,
        max: 70,
      },
      {
        key: "home.robotics.years",
        label: "Years",
        default: "2025 – 2026",
        help: "The line under the pill. Nothing else is claimed on this screen.",
        lines: 1,
        max: 24,
      },
      { key: "home.robotics.cta", label: "Button", default: "Explore the Journey", lines: 1, max: 26 },
    ],
  },
  {
    id: "tiles",
    // The id stays "tiles" — it is referenced by /desk's anchor links and there
    // is nothing to gain from breaking them — but nothing on the page is a tile
    // any more. Trade-in and finance are one full-width split band; stores and
    // Books are plain type either side of a hairline.
    title: "Trade-in, finance & E-Books",
    // The "Our stores" screen was removed from the home page on 2026-08-05
    // (Njavwa), along with the "Rather buy in person?" line in the trust band.
    // Its four copy fields are retired with it; /stores itself is untouched and
    // still linked from the footer.
    note:
      "The trade-in and finance cards, which share one screen, and the E-Books screen after them.",
    fields: [
      {
        key: "home.tradein.chip",
        label: "Trade-in heading",
        default: "Device Trade-in",
        help: "The card's big heading. See the note on the enterprise section above.",
        lines: 1,
        max: 26,
      },
      {
        key: "home.tradein.title",
        label: "Trade-in sub-line",
        default: "Ready for Better.",
        lines: 1,
        max: 40,
      },
      {
        key: "home.tradein.body",
        label: "Trade-in body",
        default: "Your old device counts towards the new one. Tell us what you have before you come in.",
        help: "No figures here — the flow grades a device and a person prices it.",
        lines: 3,
        max: 170,
      },
      { key: "home.tradein.cta", label: "Trade-in link", default: "Trade Now", lines: 1, max: 24 },

      {
        key: "home.finance.chip",
        label: "Finance heading",
        default: "Device Finance",
        lines: 1,
        max: 26,
      },
      {
        key: "home.finance.title",
        label: "Finance sub-line",
        default: "Technology Made Affordable.",
        lines: 1,
        max: 40,
      },
      {
        key: "home.finance.body",
        label: "Finance body",
        default: "Flexible payment plans for up to 12 months.",
        help: "No rates — terms come from the team, not the tile.",
        lines: 3,
        max: 170,
      },
      { key: "home.finance.cta", label: "Finance link", default: "Apply Now", lines: 1, max: 24 },

      { key: "home.books.chip", label: "Books heading", default: "E-BOOKS", lines: 1, max: 26 },
      {
        key: "home.books.title",
        label: "Books tagline pill",
        default: "Your Business. One Platform.",
        lines: 1,
        max: 40,
      },
      {
        key: "home.books.body",
        label: "Books body",
        default: "Track expenses, manage sales, inventory, customers, and business insights from anywhere.",
        lines: 3,
        max: 190,
      },
      {
        key: "home.books.cta",
        label: "Books button",
        // Lands on the sign-up form on /books rather than the top of the page,
        // so the button and what it does agree.
        default: "Register Interest",
        lines: 1,
        max: 24,
      },
    ],
  },
  {
    id: "fitness",
    title: "Fitness & lifestyle",
    note: "The gym photograph, between E-Books and the Hub. The button goes to the fitness category.",
    fields: [
      { key: "home.fitness.chip", label: "Heading", default: "Fitness & Lifestyle", lines: 1, max: 30 },
      {
        key: "home.fitness.heading",
        label: "Tagline pill",
        default: "Tech That Moves You.",
        lines: 1,
        max: 40,
      },
      {
        key: "home.fitness.body",
        label: "Body",
        default: "Smart tech for better movement, better health, and a more connected lifestyle.",
        lines: 3,
        max: 180,
      },
      { key: "home.fitness.cta", label: "Button", default: "Shop Wearables", lines: 1, max: 26 },
    ],
  },
  {
    id: "hub",
    title: "Innovation Hub",
    note: "The last screen before the trust strip.",
    fields: [
      { key: "home.hub.chip", label: "Heading", default: "Innovation Hub", lines: 1, max: 30 },
      {
        key: "home.hub.heading",
        label: "Tagline pill",
        default: "Where Ideas Become Reality.",
        lines: 1,
        max: 52,
      },
      {
        key: "home.hub.body",
        label: "Body",
        default: "A place where innovation, technology and entrepreneurship come together.",
        lines: 2,
        max: 180,
      },
      { key: "home.hub.cta", label: "Button", default: "Explore the Hub", lines: 1, max: 26 },
    ],
  },
];

export const COPY_FIELDS: CopyField[] = COPY_GROUPS.flatMap((g) => g.fields);

const FIELD_BY_KEY = new Map(COPY_FIELDS.map((f) => [f.key, f]));

export function copyField(key: string): CopyField | undefined {
  return FIELD_BY_KEY.get(key);
}

/** The page as shipped: every key at its default. */
export const COPY_DEFAULTS: Record<string, string> = Object.fromEntries(
  COPY_FIELDS.map((f) => [f.key, f.default])
);

/* ---------- reading ---------- */

/**
 * Same window as the catalog: an edit is live within a minute without a deploy,
 * and a busy hour doesn't turn every render into a query.
 */
const TTL_MS = Math.max(0, Number(process.env.COPY_TTL_SECONDS ?? 60)) * 1000;

/** Cache tag on the Data API read, expired by the desk's save action. */
export const COPY_TAG = "site-copy";

/** Overrides only — never merged with defaults here, so "is this edited?" stays answerable. */
type Overrides = Record<string, string>;

let cached: { at: number; data: Overrides } | null = null;
let inFlight: Promise<Overrides | null> | null = null;

/** Dev / no-database fallback. One server process only, like ./store's. */
const memory: Overrides = {};

async function fromPostgres(): Promise<Overrides | null> {
  const db = await pg();
  if (!db) return null;
  const { rows } = await db.query(`SELECT key, value FROM site_copy`);
  return Object.fromEntries(rows.map((r) => [String(r.key), String(r.value)]));
}

async function fromDataApi(): Promise<Overrides | null> {
  if (!dataApi()) return null;
  const res = await rest("site_copy?select=key,value", {
    revalidate: Math.round(TTL_MS / 1000),
    tags: [COPY_TAG],
  });
  if (!res.ok) throw new Error(`site_copy read failed: ${res.status}`);
  const rows = (await res.json()) as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/**
 * Set while the table is unreachable, so a failed read is cached like a
 * successful one.
 *
 * Without this, the expected pre-migration state — no `site_copy` table — costs
 * a failing HTTP round-trip on *every* render of the home page and a line of
 * log noise with it, because a null result never populates the cache and so
 * never satisfies the TTL. The store is meant to work without this table, which
 * means working without it has to be cheap and quiet, not merely non-fatal.
 */
let degraded = false;

async function load(): Promise<Overrides | null> {
  try {
    const rows = (await fromPostgres()) ?? (await fromDataApi());
    if (rows) degraded = false;
    return rows ?? null;
  } catch (e) {
    // The table not existing yet is the expected state before 0009 is applied,
    // and the store must not care — defaults are a complete page. Say so once
    // per TTL window rather than once per render.
    if (!degraded) {
      degraded = true;
      console.error("[emark] site copy unavailable, using the defaults in src/lib/copy.ts:", e);
    }
    // With nothing cached, an empty override set *is* the right answer while
    // the table is missing — cache it and stop asking for a minute. With
    // something cached, a blip must not wipe live copy back to defaults, so
    // return null and let the caller keep serving what it has.
    return cached ? null : {};
  }
}

/** Drops the cache so a desk edit shows on the next render rather than in a minute. */
export function forgetCopy(): void {
  cached = null;
}

export type Copy = (key: string) => string;

/**
 * The TTL-aware read. Deliberately *not* wrapped in React's `cache`: a server
 * action and the re-render it triggers share one request, so a memoised read
 * taken before the write would still be serving the old wording in the page
 * that renders immediately after Save.
 */
async function overrides(): Promise<Overrides> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;

  inFlight ??= load().finally(() => {
    inFlight = null;
  });
  const fresh = await inFlight;
  if (fresh) {
    cached = { at: Date.now(), data: fresh };
    return fresh;
  }
  // stale-if-error, then memory, then nothing — in every case the defaults
  // still render a complete page
  return cached?.data ?? memory;
}

/**
 * `cache` dedupes within one render — the home page asks three components deep.
 *
 * An unknown key returns "" rather than throwing: a typo in a component should
 * cost a missing line, not the whole page.
 */
export const getCopy = cache(async (): Promise<Copy> => {
  const live = await overrides();
  return (key: string) => live[key] ?? COPY_DEFAULTS[key] ?? "";
});

/** Which keys currently differ from the shipped default. Used by /desk. */
export async function copyOverrides(): Promise<Overrides> {
  const live = await overrides();
  return Object.fromEntries(
    Object.entries(live).filter(([k, v]) => FIELD_BY_KEY.has(k) && v !== COPY_DEFAULTS[k])
  );
}

/* ---------- writing ---------- */

export interface CopyWrite {
  ok: boolean;
  /** what the field held before, for the audit log */
  before: string;
  error?: string;
}

/**
 * Normalises what a textarea produces into what a heading can hold: no CR, no
 * runs of blank lines, trimmed. Single-line fields lose newlines entirely —
 * pasting a paragraph into "Headline" should not silently break the layout.
 */
function clean(value: string, field: CopyField): string {
  const flat = value.replace(/\r\n?/g, "\n");
  return (field.lines === 1 ? flat.replace(/\s*\n+\s*/g, " ") : flat.replace(/\n{3,}/g, "\n\n")).trim();
}

async function currentValue(key: string): Promise<string> {
  const live = await overrides();
  return live[key] ?? COPY_DEFAULTS[key] ?? "";
}

/**
 * Set one field. Rejects unknown keys and over-long values — this runs behind
 * an allowlist check, but a server action is a public endpoint and the field
 * registry is the actual boundary on what can be written.
 */
export async function setCopy(key: string, value: string, actor: string): Promise<CopyWrite> {
  const field = FIELD_BY_KEY.get(key);
  if (!field) return { ok: false, before: "", error: "Unknown field." };

  const before = await currentValue(key);
  const next = clean(value, field);

  if (!next) {
    return {
      ok: false,
      before,
      error: "Can't be empty — use Reset to put the original wording back.",
    };
  }
  if (next.length > field.max) {
    return {
      ok: false,
      before,
      error: `Too long for this slot — ${next.length} characters, the limit is ${field.max}.`,
    };
  }
  if (next === before) return { ok: true, before };

  // Writing the default back is a reset, not an override: it keeps the row out
  // of the table so a later copy change in code still reaches the page.
  if (next === COPY_DEFAULTS[key]) return resetCopy(key);

  const ok = await persist(key, next, actor);
  if (!ok) return { ok: false, before, error: "Couldn't save — the database didn't accept the change." };

  forgetCopy();
  return { ok: true, before };
}

/**
 * Put a field back to the string the page shipped with, by deleting the
 * override. Takes no actor: there is no row left to attribute it to, and who
 * reset what is recorded in ops_event by the caller.
 */
export async function resetCopy(key: string): Promise<CopyWrite> {
  if (!FIELD_BY_KEY.has(key)) return { ok: false, before: "", error: "Unknown field." };
  const before = await currentValue(key);

  const db = await pg();
  if (db) {
    try {
      await db.query(`DELETE FROM site_copy WHERE key = $1`, [key]);
      forgetCopy();
      return { ok: true, before };
    } catch (e) {
      console.error("[emark] copy reset failed:", e);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(`site_copy?key=eq.${encodeURIComponent(key)}`, { method: "DELETE" });
      if (res.ok) {
        forgetCopy();
        return { ok: true, before };
      }
      console.error(`[emark] Data API rejected reset of ${key}: ${res.status}`);
    } catch (e) {
      console.error("[emark] Data API unreachable for copy reset:", e);
    }
  }

  if (storageMode() === "memory") {
    delete memory[key];
    forgetCopy();
    return { ok: true, before };
  }
  return { ok: false, before, error: "Couldn't save — the database didn't accept the change." };
}

async function persist(key: string, value: string, actor: string): Promise<boolean> {
  const db = await pg();
  if (db) {
    try {
      await db.query(
        `INSERT INTO site_copy (key, value, updated_by, updated_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [key, value, actor]
      );
      return true;
    } catch (e) {
      console.error("[emark] copy write failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("site_copy?on_conflict=key", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({ key, value, updated_by: actor, updated_at: new Date().toISOString() }),
      });
      if (res.ok) return true;
      console.error(`[emark] Data API rejected copy ${key}: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] Data API unreachable for copy write:", e);
    }
  }

  if (storageMode() === "memory") {
    memory[key] = value;
    return true;
  }
  return false;
}
