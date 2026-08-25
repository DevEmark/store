import { NextResponse } from "next/server";
import { FAMILIES, asCosmetic, estimate, type Condition } from "@/lib/tradein";
import { makeEnquiryId, saveEnquiry, type TradeInEnquiry } from "@/lib/tradein-store";
import { notifyTradeIn } from "@/lib/notify";
import { describePhotos } from "@/lib/tradein-photos";

// The photo read is a Claude call, so this needs longer than a default route and
// cannot be edge-rendered.
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Trade-in enquiry. The grade and the estimate are computed here, never taken
 * from the request — the client describing its own device as "flawless" must
 * not be able to describe its own valuation too.
 */
export async function POST(req: Request) {
  let body: {
    family?: unknown;
    ageIndex?: unknown;
    condition?: Partial<Condition>;
    model?: unknown;
    storage?: unknown;
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    notes?: unknown;
    // Emmanuel's sheet, 2026-08-17 — see <TradeInFlow>.
    fromEmark?: unknown;
    batteryHealth?: unknown;
    faults?: unknown;
    wantsModel?: unknown;
    wantsStorage?: unknown;
    /** Optional data: URLs from the form's photo block. Never stored as-is. */
    photos?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const family = FAMILIES.find((f) => f.id === body.family);
  if (!family) return NextResponse.json({ error: "Pick a device to trade in" }, { status: 400 });

  const ageIndex = Math.floor(Number(body.ageIndex));
  if (!Number.isInteger(ageIndex) || ageIndex < 0 || ageIndex >= family.ages.length) {
    return NextResponse.json({ error: "Tell us roughly how old it is" }, { status: 400 });
  }

  const c = body.condition ?? {};
  const condition: Condition = {
    powersOn: c.powersOn === true,
    screenIntact: c.screenIntact === true,
    unlocked: c.unlocked === true,
    cosmetic: asCosmetic(c.cosmetic),
  };

  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = str(body.name, 120);
  const email = str(body.email, 160).toLowerCase();
  const phone = str(body.phone, 40);
  if (!name || !phone || !/.+@.+\..+/.test(email)) {
    return NextResponse.json({ error: "Name, valid email and phone are required" }, { status: 400 });
  }

  const faults = str(body.faults, 1000);
  const model = str(body.model, 80);
  const storage = str(body.storage, 24);

  /**
   * Photos are optional, so this is on the same footing: if they were sent and
   * the key is set, the desk gets a description of the device before anyone
   * touches it; otherwise the enquiry is exactly what it always was. The grade
   * below is still computed from the answers, never from the photographs — see
   * src/lib/tradein-photos.ts.
   */
  const photos = Array.isArray(body.photos) ? body.photos : [];
  const seen = photos.length
    ? await describePhotos(photos, { model, storage, condition, faults })
    : {};

  const result = estimate(family.id, ageIndex, condition);

  const enquiry: TradeInEnquiry = {
    id: makeEnquiryId(),
    email,
    name,
    phone,
    family: family.label,
    ageBand: family.ages[ageIndex],
    // Typed by the shopper rather than read off the device, so specsVerified
    // stays false — but a model recorded here still feeds the settled-trade
    // history, which a free-text note never could.
    model: model || undefined,
    storage: storage || undefined,
    specsVerified: false,
    // Sent, read, and dropped — there is no bucket to keep them in. The count is
    // what tells the desk a photograph existed.
    photoCount: photos.length || undefined,
    observations: seen.observations,
    // Put the contradiction on the record: the desk finding a crack the customer
    // denied, at the counter, is the worst place to find it.
    disputed: seen.disputed,
    // Only a percentage is meaningful; anything else the shopper typed is
    // dropped rather than stored as a number nobody can trust.
    batteryHealth: (() => {
      const n = Math.round(Number(body.batteryHealth));
      return Number.isFinite(n) && n > 0 && n <= 100 ? n : undefined;
    })(),
    purchasedFromEmark: typeof body.fromEmark === "boolean" ? body.fromEmark : undefined,
    wantsModel: str(body.wantsModel, 80) || undefined,
    wantsStorage: str(body.wantsStorage, 24) || undefined,
    grade: result.grade,
    condition,
    // The faults box is the shopper's own account of the damage; `notes` is
    // where the desk already reads free text, so it goes there rather than
    // becoming a second column that only one intake ever fills in.
    notes: faults || str(body.notes, 1000) || undefined,
    status: "new",
    createdAt: new Date().toISOString(),
  };

  await saveEnquiry(enquiry);
  await notifyTradeIn(enquiry);

  return NextResponse.json({ id: enquiry.id, estimate: result });
}
