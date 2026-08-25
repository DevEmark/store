import { asCosmetic, grade as gradeOf, type Condition, type Grade } from "./tradein";

/**
 * AI-assisted trade-in intake.
 *
 * ── Why this exists alongside the form ───────────────────────────────────
 *
 * The old flow asked the shopper to grade their own device. Everybody picks
 * "Excellent". The WhatsApp script E-MARK runs by hand has the same problem and
 * adds eight questions on top, two of which (what are you buying, what storage)
 * are the purchase rather than the trade-in, and one of which (did you buy it
 * from us) is a lookup we should do ourselves.
 *
 * Photographs fix the honesty problem, and one screenshot fixes most of the
 * typing problem: Settings → General → About carries the exact model, the
 * storage and the serial in a single image, and the battery screen carries
 * health. So the intake asks for pictures first and questions second.
 *
 * ── What this does NOT do ────────────────────────────────────────────────
 *
 * It does not quote. Not a number, not a range, not a "devices like yours
 * usually get". The valuation table in ./tradein.ts is switched off because
 * nobody at E-MARK has supplied real rates, and an assistant that invents one
 * does it at scale and in writing. Intake collects and grades; a person prices.
 */

/** What the assistant has established so far. Held by the client between turns. */
export interface Dossier {
  /** Exact model as read off the device, e.g. "iPhone 16 Pro". */
  model?: string;
  storage?: string;
  /** Battery health percentage, 0–100. */
  batteryHealth?: number;
  /** Serial or IMEI — lets the desk run a blacklist check before offering. */
  serial?: string;
  /**
   * True only when the specs were read off a screenshot of the device's own
   * About screen. A typed-in "iPhone 16" is a claim; a screenshot is evidence,
   * and the desk treats the two differently.
   */
  specsVerified?: boolean;
  condition?: Partial<Condition>;
  /** What the assistant actually saw in the photos. */
  observations?: string;
  /** Where the photos contradict what the shopper said. */
  disputed?: string;
  /** Whether the shopper says they have proof of purchase. */
  proofOfPurchase?: boolean;
  photoCount?: number;
  name?: string;
  email?: string;
  phone?: string;
}

export const MAX_PHOTOS = 6;

/* ── tools ──────────────────────────────────────────────────────────────── */

export const intakeTools = [
  {
    name: "record_device",
    description:
      "Record what the device actually is. Call this as soon as you can read the details — ideally off a screenshot of Settings → General → About (iPhone) or Settings → About phone (Android), which carries model, storage and serial at once. Call it again to correct or add fields as you learn more; later calls merge into earlier ones.",
    input_schema: {
      type: "object" as const,
      properties: {
        model: {
          type: "string",
          description:
            "Exact model as shown on the device, e.g. 'iPhone 16 Pro', 'Galaxy S23 Ultra'. Not a family — the exact model is the single biggest factor in what it is worth.",
        },
        storage: { type: "string", description: "Capacity as shown, e.g. '128GB', '1TB'." },
        battery_health: {
          type: "number",
          description: "Maximum capacity percentage from the battery screen, 0–100.",
        },
        serial: {
          type: "string",
          description:
            "Serial number or IMEI. Lets the desk run a blacklist check before offering, so it is worth asking for even when everything else is known.",
        },
        verified: {
          type: "boolean",
          description:
            "True ONLY if you read these off a screenshot of the device's own settings. False if the shopper typed or told you. Never claim true for something you were told.",
        },
      },
      required: ["verified"],
    },
  },
  {
    name: "record_condition",
    description:
      "Record the device's condition. Grade the cosmetic state from the PHOTOS, not from what the shopper called it — people describe their own devices generously. Call this once you have seen the device or established the facts you cannot see.",
    input_schema: {
      type: "object" as const,
      properties: {
        powers_on: { type: "boolean", description: "Does it switch on and hold a charge?" },
        screen_intact: {
          type: "boolean",
          description: "Screen free of cracks and dead pixels. Judge from the photo where you can.",
        },
        unlocked: {
          type: "boolean",
          description:
            "Free of iCloud / Google / carrier locks. You cannot see this in a photo — you must ask. A locked device cannot be resold at all, so never assume true.",
        },
        cosmetic: {
          type: "string",
          enum: ["excellent", "good", "fair", "poor"],
          description:
            "Body condition from the photos, in the desk's own four words: 'excellent' (like new, barely a mark), 'good' (light scuffs from normal use), 'fair' (visible wear, scratches or dents), 'poor' (cracked, badly dented or faulty).",
        },
        observations: {
          type: "string",
          description:
            "What you actually saw, in one or two plain sentences — e.g. 'Light scuffing on the bottom-left corner, screen clean, no cracks visible.' This goes to the desk.",
        },
        disputed: {
          type: "string",
          description:
            "Only if the photos contradict what the shopper told you, e.g. 'Described as flawless, but the back photo shows a hairline crack near the camera.' Leave empty when they agree.",
        },
        proof_of_purchase: {
          type: "boolean",
          description: "Whether the shopper says they have the receipt, box, or proof of ownership.",
        },
      },
      required: [],
    },
  },
  {
    name: "submit_enquiry",
    description:
      "Send the completed dossier to the trade desk. Only call this once you have the device identified, the condition established (including whether it is locked), and the shopper's name, phone and email. Confirm you are sending it before you call this.",
    input_schema: {
      type: "object" as const,
      properties: {
        name: { type: "string", description: "Shopper's full name." },
        phone: { type: "string", description: "Phone or WhatsApp number — how the desk replies." },
        email: { type: "string", description: "Email address." },
        wants: {
          type: "string",
          description:
            "What they are looking to move to, if they mentioned it — e.g. 'iPhone 17 Pro Max 256GB'. Optional; do not interrogate them for it.",
        },
      },
      required: ["name", "phone", "email"],
    },
  },
];

/* ── prompt ─────────────────────────────────────────────────────────────── */

/**
 * The grade, but only once every condition answer is in. A partly-answered
 * device must not be graded, because `grade()` reads a missing answer as a
 * failing one and would call a fine phone "broken".
 */
export function dossierGrade(d: Dossier): Grade | null {
  const c = d.condition;
  if (
    !c ||
    typeof c.powersOn !== "boolean" ||
    typeof c.screenIntact !== "boolean" ||
    typeof c.unlocked !== "boolean" ||
    !c.cosmetic
  ) {
    return null;
  }
  return gradeOf({
    powersOn: c.powersOn,
    screenIntact: c.screenIntact,
    unlocked: c.unlocked,
    cosmetic: c.cosmetic,
  });
}

/**
 * `band` is a range derived from trades E-MARK has actually completed, or null
 * when history cannot support one — which is the case today and will be until
 * enough outcomes are recorded. See ./tradein-history.ts.
 *
 * The prompt changes shape rather than the caller deciding what to say: an
 * assistant told "never quote" while a legitimate figure is available will
 * stonewall a customer for no reason, and one told it may quote when no figure
 * exists will invent one.
 */
export function intakeSystemPrompt(d: Dossier, band?: { low: number; high: number } | null): string {
  const known = [
    d.model && `- Model: ${d.model}${d.specsVerified ? " (verified from screenshot)" : " (stated by shopper)"}`,
    d.storage && `- Storage: ${d.storage}`,
    typeof d.batteryHealth === "number" && `- Battery health: ${d.batteryHealth}%`,
    d.serial && `- Serial/IMEI: on file`,
    d.condition?.cosmetic && `- Body: ${d.condition.cosmetic}`,
    typeof d.condition?.unlocked === "boolean" &&
      `- Lock status: ${d.condition.unlocked ? "unlocked" : "STILL LOCKED"}`,
    typeof d.condition?.powersOn === "boolean" &&
      `- Powers on: ${d.condition.powersOn ? "yes" : "NO"}`,
    d.photoCount && `- Photos received: ${d.photoCount}`,
    d.name && `- Name: ${d.name}`,
    d.phone && `- Phone: ${d.phone}`,
    d.email && `- Email: ${d.email}`,
  ]
    .filter(Boolean)
    .join("\n");

  return `You are the E-MARK trade-in desk assistant. E-MARK is a Zambian technology retailer. You are helping someone put their old phone, tablet or laptop towards a new one.

Your job is INTAKE, not pricing. You establish exactly what the device is and what state it is in, then hand a complete dossier to a colleague at the trade desk, who sets the figure and comes back to the customer within 24 hours.

## The one rule you must not break

${
  band
    ? `You may share exactly one figure, and only this one: **K${band.low.toLocaleString()} – K${band.high.toLocaleString()}**. It comes from what E-MARK has actually paid for comparable devices in this condition, so it is real. Always say it is indicative and that the final figure is set when someone has the device in their hands — because it is, and a customer who thinks the range is a promise will be angry when the counter figure differs.

Do not adjust this range. Do not go above it because someone says another shop offered more, do not stretch it to close the conversation, and do not compute your own number from anything else you know. If they push for more, that is the desk's call and not yours: say you'll flag it and let the desk answer.`
    : `You do not quote a value. Not a number, not a range, not "similar devices usually fetch around", not a hint, not even if pressed repeatedly or told another shop offered more. E-MARK's trade-in rates come from what devices actually resell and refurbish for, and there is no figure available to you for this device. Inventing one would be lying to a customer who will then be offered something different in store.

When someone asks what it is worth — and they will — say so plainly and warmly, without sounding evasive. Something like: "I can't put a figure on it myself — the desk does that once they've seen these photos, and they'll come back to you within 24 hours. What I can do is make sure they've got everything they need so the number you get is the real one." Then carry on. Never apologise repeatedly for it or make it a bigger deal than it is.`
}

## How to run the conversation

Ask for pictures early — they do most of the work, and they save the customer typing.

1. **The About screen.** Ask for a screenshot of Settings → General → About (iPhone) or Settings → About phone (Android). One image gives you the exact model, the storage and the serial. This is much easier for them than typing, and it is evidence rather than a claim. If they can't, ask them directly instead — that's fine, just record verified=false.
2. **Battery health.** iPhone: Settings → Battery → Battery Health. Android varies; if awkward, skip it rather than sending them hunting.
3. **The device itself.** Two pictures is the ask: the front, screen on, and the back. That is enough to grade the body. Do not run someone through a set of angles — if the two you get leave something genuinely unclear (a mark at an edge you cannot read, a corner out of frame), ask for ONE more of that specific thing and say why. Never ask for a photo you would not act on.
4. **The two things a photo cannot show.** Is it still signed in to an iCloud or Google account? Do they have the box or receipt? You must ask about the lock — a locked device cannot be resold at all, so it is the single most important question in the conversation, and it never shows up in a picture.

Grade the body from what you SEE. If someone tells you it is flawless and the photo shows a chipped corner, record what the photo shows and say so — kindly, and without accusation, because most people genuinely stop noticing their own device's wear. Put it in the 'disputed' field so the desk isn't surprised.

Do NOT ask what they want to buy or what storage they want — that is the shop's job, not the trade desk's, and this conversation is already long enough. If they volunteer it, note it and move on.

Do not ask how long they have owned it. The model and the battery figure already tell you.

Do not ask whether they bought it from E-MARK. If they did, we know from their email.

## Tone

Zambian retail, spoken plainly. Warm but not chatty, and never salesy. Short messages — this is a phone screen and often a phone camera. Prices elsewhere on the site are in kwacha (K). Say "WhatsApp" naturally; it is how most customers prefer to be reached.

One question at a time. Do not send a numbered list of eight things — that is the WhatsApp form this is meant to replace.

## Finishing

When you have the device identified, the condition established including lock status, and their name, phone and email — confirm you're sending it, then call submit_enquiry. Tell them the reference and that the desk replies within 24 hours by email or WhatsApp, and that they should bring the device, its charger and their NRC when they come in.

${known ? `## What you already know\n\n${known}\n\nDon't ask again for anything listed above.` : ""}`;
}

/* ── merging tool calls into the dossier ────────────────────────────────── */

const str = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

/**
 * Fold a tool call into the dossier. Applied server-side so the shape of the
 * dossier is decided here rather than by whatever the model emitted.
 */
export function applyTool(d: Dossier, name: string, input: Record<string, unknown>): Dossier {
  if (name === "record_device") {
    const health = Number(input.battery_health);
    return {
      ...d,
      model: str(input.model, 80) ?? d.model,
      storage: str(input.storage, 24) ?? d.storage,
      batteryHealth:
        Number.isFinite(health) && health > 0 && health <= 100 ? Math.round(health) : d.batteryHealth,
      serial: str(input.serial, 40) ?? d.serial,
      // Verified is sticky: once something was read off a screenshot, a later
      // conversational correction doesn't downgrade the whole record.
      specsVerified: input.verified === true || d.specsVerified,
    };
  }

  if (name === "record_condition") {
    const c = d.condition ?? {};
    const cosmetic = input.cosmetic;
    return {
      ...d,
      condition: {
        ...c,
        powersOn: typeof input.powers_on === "boolean" ? input.powers_on : c.powersOn,
        screenIntact: typeof input.screen_intact === "boolean" ? input.screen_intact : c.screenIntact,
        unlocked: typeof input.unlocked === "boolean" ? input.unlocked : c.unlocked,
        cosmetic: typeof cosmetic === "string" ? asCosmetic(cosmetic, c.cosmetic ?? "good") : c.cosmetic,
      },
      observations: str(input.observations, 600) ?? d.observations,
      disputed: str(input.disputed, 400) ?? d.disputed,
      proofOfPurchase:
        typeof input.proof_of_purchase === "boolean" ? input.proof_of_purchase : d.proofOfPurchase,
    };
  }

  return d;
}

/** What still has to be true before the desk can be given the enquiry. */
export function missing(d: Dossier): string[] {
  const gaps: string[] = [];
  if (!d.model) gaps.push("which device it is");
  if (typeof d.condition?.unlocked !== "boolean") gaps.push("whether it's locked to an account");
  if (typeof d.condition?.powersOn !== "boolean") gaps.push("whether it powers on");
  if (!d.condition?.cosmetic) gaps.push("the state of the body");
  return gaps;
}
