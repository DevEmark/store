import { createHmac, timingSafeEqual } from "node:crypto";

import type { CollectRequest, CollectResult, ParsedWebhook, PaymentDriver, ProviderEvent } from "./types";

/**
 * The provider that does not exist yet.
 *
 * Until an aggregator is signed there is nothing real to push a request to, and
 * waiting for a contract before building the waiting screen would mean the
 * hardest part of the flow — what the till does for the thirty seconds a
 * customer is looking at their handset — stays untested until the week it
 * matters. So this driver plays the part: it accepts a collection, holds it
 * pending, and resolves the way a real one would.
 *
 * The outcome is chosen by the **last digit of the phone number**, so every
 * case can be demonstrated at a counter without a settings screen:
 *
 *   ends 0 → declined      (customer refuses, or wrong PIN)
 *   ends 1 → insufficient funds
 *   ends 9 → never answered, and the intent expires
 *   anything else → succeeds after a few seconds
 *
 * It signs its callbacks with the same HMAC scheme a real provider uses, so the
 * webhook route's verification path is exercised rather than stubbed around.
 */

const SETTLE_AFTER_MS = 4_000;

function secret(): string {
  // Only ever used to sign callbacks this app also generates, so a weak default
  // in development is not a real key. Production never resolves to it because a
  // production PAY_PROVIDER is never "mock".
  return process.env.PAY_MOCK_SECRET ?? "mock-development-secret";
}

export function signMockPayload(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("hex");
}

/** The ref carries its own start time, so `poll` needs no state to look at. */
function makeRef(intentId: string): string {
  return `mock_${Date.now().toString(36)}_${intentId.slice(0, 8)}`;
}

function startedAt(providerRef: string): number | null {
  const part = providerRef.split("_")[1];
  const ms = part ? parseInt(part, 36) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

type Outcome = { status: "succeeded" } | { status: "failed" | "expired"; reason: string };

function outcomeFor(msisdn: string): Outcome {
  switch (msisdn.trim().slice(-1)) {
    case "0":
      return { status: "failed", reason: "The customer declined the request on their phone." };
    case "1":
      return { status: "failed", reason: "There is not enough money in the customer's wallet." };
    case "9":
      return { status: "expired", reason: "The customer did not respond in time." };
    default:
      return { status: "succeeded" };
  }
}

/**
 * The mock has no server to ask, so the ref has to say which phone it was for.
 * A real driver never needs this — it asks the provider.
 */
const lastDigit = new Map<string, string>();

export const mockDriver: PaymentDriver = {
  id: "mock",
  methods: ["mtn_momo", "airtel_money", "zamtel_kwacha"],

  async collect(req: CollectRequest): Promise<CollectResult> {
    if (!/^260\d{9}$/.test(req.msisdn)) {
      return { ok: false, message: "That does not look like a Zambian mobile number." };
    }
    const providerRef = makeRef(req.intentId);
    lastDigit.set(providerRef, req.msisdn.slice(-1));
    return { ok: true, providerRef, status: "pending" };
  },

  async poll(providerRef: string): Promise<ProviderEvent | null> {
    const began = startedAt(providerRef);
    if (began === null) return null;
    if (Date.now() - began < SETTLE_AFTER_MS) return null; // still with the customer

    const digit = lastDigit.get(providerRef);
    // A server restart loses the map. Treating that as "not decided yet" is the
    // safe direction: the sweeper expires it, and nobody is charged.
    if (digit === undefined) return null;

    const outcome = outcomeFor(`0000${digit}`);
    return {
      eventId: `${providerRef}_final`,
      providerRef,
      status: outcome.status,
      failureReason: outcome.status === "succeeded" ? undefined : outcome.reason,
      raw: { mock: true, providerRef, outcome },
    };
  },

  async parseWebhook(raw: string, headers: Headers): Promise<ParsedWebhook> {
    const given = headers.get("x-mock-signature") ?? "";
    const expected = signMockPayload(raw);

    // Compared with a constant-time compare for the same reason a real driver
    // would: a fast `===` leaks how much of a forged signature was right.
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { ok: false, reason: "signature did not verify", raw };
    }

    let body: { provider_ref?: string; status?: string; reason?: string; event_id?: string };
    try {
      body = JSON.parse(raw);
    } catch {
      return { ok: false, reason: "body was not json", raw };
    }

    const status = body.status;
    if (!body.provider_ref || (status !== "succeeded" && status !== "failed" && status !== "expired")) {
      return { ok: false, reason: "missing provider_ref or status", raw: body };
    }

    return {
      ok: true,
      event: {
        eventId: body.event_id ?? null,
        providerRef: body.provider_ref,
        status,
        failureReason: body.reason,
        raw: body,
      },
    };
  },
};
