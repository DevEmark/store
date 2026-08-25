import { NextResponse } from "next/server";

import { driverById } from "@/lib/payments";
import {
  intentByRef,
  markIntent,
  markWebhookProcessed,
  recordWebhook,
  settleIntent,
} from "@/lib/payments/intents";

/**
 * Where a provider tells us a payment happened.
 *
 * This route is the only thing in the app that can turn money into a sale, so
 * it is written defensively:
 *
 *   1. **Nothing is trusted until the signature verifies.** The body is read as
 *      raw text, never re-serialised, because a provider signs the exact bytes
 *      it sent. An unverified callback is somebody unknown asking us to write a
 *      paid sale, and it gets logged and refused.
 *   2. **Everything is written down first.** Verified or not, the payload lands
 *      in `pay_webhook_event` before it is acted on. A rejected one is the more
 *      useful record — it is either a provider that changed its scheme or a
 *      stranger probing the endpoint.
 *   3. **Retries are free.** Providers redeliver, sometimes for days. The unique
 *      index on (provider, event_id) stops the second copy, `markIntent` only
 *      matches rows still pending, and `pay_settle_intent` hands back the sale
 *      it already wrote. Any one of those three would do; all three are there
 *      because a duplicate sale also duplicates a stock movement.
 *
 * The status codes matter to the provider's retry logic: 400 for a body we
 * refuse, 200 for anything we have finished with — including a callback about
 * an intent we cannot find, because retrying that forever helps nobody.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider } = await params;

  const driver = driverById(provider);
  if (!driver) return NextResponse.json({ error: "unknown provider" }, { status: 404 });

  const raw = await request.text();
  const parsed = await driver.parseWebhook(raw, request.headers);

  if (!parsed.ok) {
    await recordWebhook({
      provider,
      eventId: null,
      signatureOk: false,
      payload: typeof parsed.raw === "string" ? { body: parsed.raw.slice(0, 4000) } : parsed.raw,
      error: parsed.reason,
    });
    console.warn(`[pay] ${provider} callback refused: ${parsed.reason}`);
    return NextResponse.json({ error: "rejected" }, { status: 400 });
  }

  const event = parsed.event;
  const intent = await intentByRef(provider, event.providerRef);

  const fresh = await recordWebhook({
    provider,
    eventId: event.eventId,
    intentId: intent?.id ?? null,
    signatureOk: true,
    payload: event.raw,
    ...(intent ? {} : { error: `no intent for provider_ref ${event.providerRef}` }),
  });

  // Seen this exact event before. Say yes and stop.
  if (!fresh) return NextResponse.json({ ok: true, duplicate: true });

  if (!intent) {
    console.warn(`[pay] ${provider} callback for unknown ref ${event.providerRef}`);
    return NextResponse.json({ ok: true, ignored: "unknown reference" });
  }

  if (event.status === "succeeded") {
    await markIntent(intent.id, "succeeded", { raw: event.raw });
    const sale = await settleIntent(intent.id);
    if (!sale) {
      // The money arrived and the sale did not get written. Loud on purpose:
      // this is the one failure that leaves a merchant paid but with nothing in
      // Books, and it needs a person, not a retry.
      console.error(`[pay] SETTLEMENT FAILED for intent ${intent.id} — paid, no sale`);
      return NextResponse.json({ error: "settlement failed" }, { status: 500 });
    }
    if (event.eventId) await markWebhookProcessed(provider, event.eventId);
    return NextResponse.json({ ok: true, sale: sale.number });
  }

  await markIntent(intent.id, event.status, {
    failureReason: event.failureReason,
    raw: event.raw,
  });
  if (event.eventId) await markWebhookProcessed(provider, event.eventId);
  return NextResponse.json({ ok: true, status: event.status });
}
