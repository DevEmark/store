import "server-only";

import { asAdmin, asUser } from "@/lib/supabase";
import type { Ngwee } from "@/lib/money";
import type { Line, MethodId } from "@/lib/shop";

/**
 * Intents, as the app reads and writes them.
 *
 * The split here is deliberate and is the security boundary of the whole
 * payment layer:
 *
 *   **Creating and reading** an intent happens as the merchant, so RLS decides
 *   whether they may — same as everything else in this app.
 *
 *   **Moving an intent to succeeded** happens as the service role, and only
 *   from the webhook route, after a signature has verified. A merchant cannot
 *   mark their own payment as received, because that would let anyone with a
 *   till write themselves a paid sale.
 */

export type IntentStatus = "pending" | "succeeded" | "failed" | "expired" | "cancelled";

export interface Intent {
  id: string;
  storeId: string;
  amount: Ngwee;
  method: MethodId;
  msisdn: string | null;
  status: IntentStatus;
  failureReason: string | null;
  provider: string;
  providerRef: string | null;
  saleId: string | null;
  expiresAt: string;
}

interface Row {
  id: string;
  store_id: string;
  amount: number;
  method: MethodId;
  msisdn: string | null;
  status: IntentStatus;
  failure_reason: string | null;
  provider: string;
  provider_ref: string | null;
  sale_id: string | null;
  expires_at: string;
}

function toIntent(r: Row): Intent {
  return {
    id: r.id,
    storeId: r.store_id,
    amount: r.amount,
    method: r.method,
    msisdn: r.msisdn,
    status: r.status,
    failureReason: r.failure_reason,
    provider: r.provider,
    providerRef: r.provider_ref,
    saleId: r.sale_id,
    expiresAt: r.expires_at,
  };
}

const COLUMNS =
  "id,store_id,amount,method,msisdn,status,failure_reason,provider,provider_ref,sale_id,expires_at";

/* ── as the merchant ──────────────────────────────────────────────────────── */

export interface NewIntent {
  storeId: string;
  cashierId: string;
  amount: Ngwee;
  method: MethodId;
  msisdn: string;
  provider: string;
  lines: Line[];
  customerName?: string;
  /**
   * Stable for a given basket and cashier, so a double-tap on Charge — or a
   * page that retries a dropped request — reuses the intent instead of pushing
   * a second request to a customer already looking at the first.
   */
  idempotencyKey: string;
}

export async function createIntent(token: string, spec: NewIntent): Promise<Intent | null> {
  const res = await asUser(token, `pay_intent?select=${COLUMNS}`, {
    method: "POST",
    prefer: "return=representation,resolution=merge-duplicates",
    body: {
      store_id: spec.storeId,
      cashier_id: spec.cashierId,
      amount: spec.amount,
      method: spec.method,
      msisdn: spec.msisdn,
      provider: spec.provider,
      lines: spec.lines.map((l) => ({
        variant_id: l.variantId,
        quantity: l.quantity,
        ...(l.unitPrice === undefined ? {} : { unit_price: l.unitPrice }),
      })),
      ...(spec.customerName ? { customer_name: spec.customerName } : {}),
      idempotency_key: spec.idempotencyKey,
    },
  });

  if (!res.ok) {
    console.error(`[pay] createIntent: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return null;
  }
  const rows = (await res.json()) as Row[];
  return rows[0] ? toIntent(rows[0]) : null;
}

/** What the till polls while the customer is deciding. RLS scopes it. */
export async function readIntent(token: string, id: string): Promise<Intent | null> {
  const res = await asUser(token, `pay_intent?select=${COLUMNS}&id=eq.${id}&limit=1`);
  if (!res.ok) return null;
  const rows = (await res.json()) as Row[];
  return rows[0] ? toIntent(rows[0]) : null;
}

/**
 * The cashier giving up. Only ever moves a pending intent to cancelled, so it
 * cannot be used to undo a payment that already landed — the filter on status
 * is the guard, and it runs in the database rather than here.
 */
export async function cancelIntent(token: string, id: string): Promise<void> {
  await asUser(token, `pay_intent?id=eq.${id}&status=eq.pending`, {
    method: "PATCH",
    body: { status: "cancelled", failure_reason: "Cancelled at the till." },
  });
}

/* ── as the service role ──────────────────────────────────────────────────── */

/** Finds the intent a callback is talking about. */
export async function intentByRef(provider: string, providerRef: string): Promise<Intent | null> {
  const res = await asAdmin(
    `pay_intent?select=${COLUMNS}&provider=eq.${encodeURIComponent(provider)}` +
      `&provider_ref=eq.${encodeURIComponent(providerRef)}&limit=1`,
  );
  if (!res.ok) return null;
  const rows = (await res.json()) as Row[];
  return rows[0] ? toIntent(rows[0]) : null;
}

export async function attachProviderRef(id: string, providerRef: string): Promise<void> {
  await asAdmin(`pay_intent?id=eq.${id}`, {
    method: "PATCH",
    body: { provider_ref: providerRef },
  });
}

/**
 * Records what the provider decided.
 *
 * Filtered to `status=eq.pending`, which makes it idempotent for free: the
 * second delivery of a retried callback matches no rows and changes nothing,
 * so a payment cannot be marked failed after it has already succeeded.
 */
export async function markIntent(
  id: string,
  status: Exclude<IntentStatus, "pending">,
  opts: { failureReason?: string; raw?: unknown } = {},
): Promise<void> {
  const res = await asAdmin(`pay_intent?id=eq.${id}&status=eq.pending`, {
    method: "PATCH",
    body: {
      status,
      ...(opts.failureReason ? { failure_reason: opts.failureReason } : {}),
      ...(opts.raw === undefined ? {} : { raw: opts.raw }),
    },
  });
  if (!res.ok) {
    console.error(`[pay] markIntent ${id}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
}

export interface Settled {
  saleId: string;
  number: string;
  total: Ngwee;
}

/**
 * Turns a succeeded intent into a sale.
 *
 * All the care lives in `pay_settle_intent` in the database — it locks the row,
 * refuses anything not already succeeded, and returns the existing sale if one
 * was already written. Doing it there rather than here is what makes two
 * simultaneous callbacks safe.
 */
export async function settleIntent(id: string): Promise<Settled | null> {
  const res = await asAdmin("rpc/pay_settle_intent", {
    method: "POST",
    body: { p_intent: id },
  });
  if (!res.ok) {
    console.error(`[pay] settleIntent ${id}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return null;
  }
  const sale = (await res.json()) as { id: string; number: string; total: number } | null;
  return sale ? { saleId: sale.id, number: sale.number, total: sale.total } : null;
}

/* ── the audit trail ──────────────────────────────────────────────────────── */

/**
 * Every callback is written down before it is acted on, verified or not.
 *
 * A rejected signature is the more interesting record of the two — it is either
 * a provider whose scheme changed or somebody probing the endpoint, and both
 * are things worth being able to look up later.
 *
 * Returns false when the provider has sent this event before, which is the
 * dedupe: the unique index refuses the insert and the route stops there.
 */
export async function recordWebhook(entry: {
  provider: string;
  eventId: string | null;
  intentId?: string | null;
  signatureOk: boolean;
  payload: unknown;
  error?: string;
}): Promise<boolean> {
  const res = await asAdmin("pay_webhook_event", {
    method: "POST",
    body: {
      provider: entry.provider,
      event_id: entry.eventId,
      intent_id: entry.intentId ?? null,
      signature_ok: entry.signatureOk,
      payload: entry.payload,
      ...(entry.error ? { error: entry.error } : {}),
    },
  });
  if (res.status === 409) return false; // seen already
  if (!res.ok) {
    console.error(`[pay] recordWebhook: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  return true;
}

export async function markWebhookProcessed(provider: string, eventId: string): Promise<void> {
  await asAdmin(
    `pay_webhook_event?provider=eq.${encodeURIComponent(provider)}&event_id=eq.${encodeURIComponent(eventId)}`,
    { method: "PATCH", body: { processed_at: new Date().toISOString() } },
  );
}
