import { timingSafeEqual, createHash } from "crypto";
import { NextResponse } from "next/server";
import { runAssistantTool } from "@/lib/assistant-tools";
import { makeId, saveOrder, type OrderRecord } from "@/lib/store";
import { notifyOps } from "@/lib/notify";
import { getVariant } from "@/lib/catalog";
import { getProduct } from "@/lib/catalog-db";
import { unitPrice } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Mid-call webhook for a voice agent (AirDial or any provider that can call an
 * HTTPS tool endpoint during a call).
 *
 * The voice agent handles speech; this endpoint is the source of truth for
 * anything factual — what E-MARK sells, what it costs, what's in stock — and
 * the only way a call can create a callback request. It reuses the same
 * catalog tools as the on-site assistant, so voice and web never disagree.
 *
 * Auth: shared secret in `Authorization: Bearer <VOICE_WEBHOOK_SECRET>`.
 * Voice callers are anonymous, so pricing is always retail; a caller asking
 * for business rates is routed to the trade desk rather than quoted one.
 */

interface VoiceRequest {
  action: "search_catalog" | "get_product" | "request_callback";
  /** tool arguments, shape depends on action */
  input?: Record<string, unknown>;
  /** caller identity supplied by the voice platform */
  caller?: { name?: string; phone?: string; call_id?: string };
}

function authorised(req: Request): boolean {
  const secret = process.env.VOICE_WEBHOOK_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const presented = header.replace(/^Bearer\s+/i, "");
  // hash both sides so timingSafeEqual never sees mismatched lengths
  const a = createHash("sha256").update(presented).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!process.env.VOICE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Voice webhook is not configured — set VOICE_WEBHOOK_SECRET." },
      { status: 503 }
    );
  }
  if (!authorised(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: VoiceRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const input = body.input ?? {};

  // ---- catalog lookups: identical grounding to the web assistant ----
  if (body.action === "search_catalog" || body.action === "get_product") {
    const result = await runAssistantTool(body.action, input, "retail");
    return NextResponse.json({ ok: true, result: JSON.parse(result) });
  }

  // ---- callback / quote request raised from a call ----
  if (body.action === "request_callback") {
    const phone = String(body.caller?.phone ?? input.phone ?? "").trim();
    const name = String(body.caller?.name ?? input.name ?? "Caller").trim();
    const notes = String(input.notes ?? "").trim();
    if (!phone) {
      return NextResponse.json(
        { ok: false, error: "A phone number is required. Ask the caller to confirm their number." },
        { status: 400 }
      );
    }

    // Optional basket the agent assembled during the call
    const rawItems = Array.isArray(input.items) ? input.items : [];
    const resolved = await Promise.all(
      rawItems.map(async (raw) => {
        const line = raw as { slug?: string; sku?: string; qty?: number };
        return { line, p: line.slug ? await getProduct(line.slug) : undefined };
      })
    );
    const items = resolved.flatMap(({ line, p }) => {
      if (!p) return [];
      const v = getVariant(p, line.sku);
      const qty = Math.max(1, Math.min(500, Math.floor(Number(line.qty) || 1)));
      return [
        {
          slug: p.slug,
          sku: v.sku,
          name: p.name,
          variantLabel: v.label,
          qty,
          unitPrice: unitPrice(v, "retail"),
        },
      ];
    });

    const order: OrderRecord = {
      id: makeId("quote"),
      kind: "quote",
      status: "quote_requested",
      paymentMethod: "quote",
      tier: "retail",
      customer: {
        name: name.slice(0, 120),
        email: String(input.email ?? "").trim().slice(0, 160) || "voice@emarkzm.com",
        phone: phone.slice(0, 40),
        delivery: "delivery",
        notes: [`Raised by voice agent${body.caller?.call_id ? ` (call ${body.caller.call_id})` : ""}.`, notes]
          .filter(Boolean)
          .join(" ")
          .slice(0, 1000),
      },
      items,
      subtotal: items.reduce((s, i) => s + i.qty * i.unitPrice, 0),
      createdAt: new Date().toISOString(),
    };

    await saveOrder(order);
    await notifyOps(order);

    return NextResponse.json({
      ok: true,
      reference: order.id,
      say: `Done — your reference is ${order.id.split("-").join(" ")}. The trade desk will call you back within 24 hours.`,
    });
  }

  return NextResponse.json({ error: `Unknown action: ${body.action}` }, { status: 400 });
}

/** Lets the voice platform verify the endpoint is reachable. */
export async function GET() {
  return NextResponse.json({
    service: "emark-voice-webhook",
    configured: Boolean(process.env.VOICE_WEBHOOK_SECRET),
    actions: ["search_catalog", "get_product", "request_callback"],
  });
}
