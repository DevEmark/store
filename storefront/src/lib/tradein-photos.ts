import Anthropic from "@anthropic-ai/sdk";
import { GRADES, type Condition, type Grade } from "./tradein";

/**
 * What the photos attached to the trade-in form actually show. Server-only.
 *
 * The form's photo block (Emmanuel's mock, card 04) is optional, so this is a
 * best-effort read: if it works the desk gets a plain description of the device
 * before anyone touches it, and if it fails the enquiry goes through unchanged.
 * Nothing about the customer's submission depends on it.
 *
 * ---- what this does NOT do ----
 *
 * It does not price anything, and it does not overrule the customer. It returns
 * prose for the desk to read, plus a note where the photographs disagree with
 * what was typed in the form — a phone described as "excellent" with a cracked
 * corner in shot. The grade that gets stored is still computed from the answers
 * (src/lib/tradein.ts), and a person still sets the figure. That was Njavwa's
 * call and it has not changed: Claude describes, a human prices.
 *
 * There is nowhere to put the images themselves — no bucket is wired up — so
 * they are read once, described, and dropped. `photoCount` records that they
 * existed.
 */

const MODEL = "claude-opus-5";

/** 4MB an image, matching the assistant route's ceiling. */
const MAX_IMAGE_BYTES = 4_000_000;
const MAX_PHOTOS = 6;

const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type Media = (typeof MEDIA)[number];

export interface PhotoRead {
  /** One or two plain sentences for the desk. */
  observations?: string;
  /** Where the photographs contradict what the shopper typed. */
  disputed?: string;
  /** What the photographs alone suggest. Advisory — never stored as `grade`. */
  gradeFromPhotos?: Grade;
}

/** "data:image/jpeg;base64,XXX" → an image block, or null if unusable. */
function toBlock(data: unknown): Anthropic.ImageBlockParam | null {
  if (typeof data !== "string") return null;
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m) return null;
  const [, mediaType, b64] = m;
  // base64 is 4 chars per 3 bytes; reject before it reaches the API.
  if (b64.length * 0.75 > MAX_IMAGE_BYTES) return null;
  return { type: "image", source: { type: "base64", media_type: mediaType as Media, data: b64 } };
}

const SYSTEM = `You are looking at photographs of a used device that someone is trading in to E-MARK, an electronics retailer in Zambia. A member of staff will read what you write and then value the device themselves.

Describe only what you can see. Do not value the device, do not name a price or a range, and do not tell the customer anything — you are writing a note for the desk.

People describe their own devices generously, so where the photographs disagree with what the customer typed, say so plainly.

Reply as JSON and nothing else:
{"observations": "one or two plain sentences about what you can see", "disputed": "where the photos disagree with what was stated, or omit this", "grade": "flawless | good | worn | broken"}

Use "broken" only for a device that is visibly non-functional — a shattered screen, a swollen battery, a bent chassis.`;

/**
 * Best-effort. Never throws: a failed read must not cost the customer their
 * enquiry, so the caller gets an empty object and the enquiry saves anyway.
 */
export async function describePhotos(
  photos: unknown[],
  stated: { model?: string; storage?: string; condition: Condition; faults?: string }
): Promise<PhotoRead> {
  if (!process.env.ANTHROPIC_API_KEY) return {};

  const images = photos.slice(0, MAX_PHOTOS).map(toBlock).filter((b): b is Anthropic.ImageBlockParam => b !== null);
  if (images.length === 0) return {};

  const said = [
    stated.model && `Model, as stated: ${stated.model}`,
    stated.storage && `Storage, as stated: ${stated.storage}`,
    `Physical condition, as stated: ${stated.condition.cosmetic}`,
    `Powers on: ${stated.condition.powersOn ? "yes" : "no"}`,
    `Screen intact: ${stated.condition.screenIntact ? "yes" : "no"}`,
    stated.faults && `Faults, as stated: ${stated.faults}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await new Anthropic().messages.create({
      model: MODEL,
      max_tokens: 400,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            ...images,
            { type: "text", text: `Here is what the customer told us.\n\n${said}` },
          ],
        },
      ],
    });

    const text = res.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    // The model is asked for bare JSON; a fenced block is the likely deviation.
    const json = /\{[\s\S]*\}/.exec(text);
    if (!json) return {};
    const parsed = JSON.parse(json[0]) as Record<string, unknown>;

    const str = (v: unknown, max: number) =>
      typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
    const g = typeof parsed.grade === "string" ? parsed.grade : "";

    return {
      observations: str(parsed.observations, 600),
      disputed: str(parsed.disputed, 400),
      gradeFromPhotos: (GRADES as string[]).includes(g) ? (g as Grade) : undefined,
    };
  } catch (e) {
    console.error("[emark] photo read failed:", e);
    return {};
  }
}
