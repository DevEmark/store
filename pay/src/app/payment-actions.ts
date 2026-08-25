"use server";

import { revalidatePath } from "next/cache";

import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { resolveLines, type BasketLine } from "@/lib/basket";
import { isMethod, quote, type MethodId } from "@/lib/shop";
import { asUser } from "@/lib/supabase";
import { driverFor, normaliseMsisdn } from "@/lib/payments";
import {
  attachProviderRef,
  cancelIntent,
  createIntent,
  markIntent,
  readIntent,
  settleIntent,
} from "@/lib/payments/intents";

/**
 * Taking money that has to be waited for.
 *
 * Cash is `takePayment` in actions.ts and stays there: the notes are in the
 * drawer, there is nothing to wait for, and the sale is written on the spot.
 * Everything pushed to a customer's handset comes through here instead, because
 * it can be refused, ignored, or approved forty seconds later — and a sale must
 * not exist for any of the first two.
 */

export interface StartResult {
  ok: boolean;
  intentId?: string;
  /** What the customer is being asked to approve, so the till can show it. */
  amount?: number;
  message?: string;
}

export async function startCollection(
  basket: BasketLine[],
  method: string,
  phone: string,
  customerName: string,
  /** One per press of Charge, from the client. Makes a double-tap harmless. */
  attemptKey: string,
): Promise<StartResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Your session expired. Sign in again." };
  if (!isMethod(method)) return { ok: false, message: "Pick how the customer is paying." };

  const driver = driverFor(method as MethodId);
  if (!driver) return { ok: false, message: "That tender is not taken on the phone." };

  const msisdn = normaliseMsisdn(phone);
  if (!msisdn) return { ok: false, message: "Check the customer's number." };

  const counter = await currentStore(session.accessToken);
  if (!counter) return { ok: false, message: "You have no shop yet." };

  const resolved = await resolveLines(session.accessToken, counter.store.id, basket);
  if (!resolved.ok) return { ok: false, message: resolved.message };

  // The figure pushed to the customer comes from the database, never from the
  // browser — see `quote`.
  const amount = await quote(session.accessToken, counter.store.id, resolved.lines);
  if (amount === null || amount <= 0) {
    return { ok: false, message: "Could not work out the total. Nothing was charged." };
  }

  const intent = await createIntent(session.accessToken, {
    storeId: counter.store.id,
    cashierId: session.userId,
    amount,
    method: method as MethodId,
    msisdn,
    provider: driver.id,
    lines: resolved.lines,
    customerName: customerName.trim() || undefined,
    idempotencyKey: attemptKey,
  });
  if (!intent) return { ok: false, message: "Could not start the payment. Try again." };

  // The same attempt key coming back means this is a retry of a request that
  // already went out. Don't push the customer a second prompt.
  if (intent.providerRef) return { ok: true, intentId: intent.id, amount: intent.amount };

  const pushed = await driver.collect({
    intentId: intent.id,
    amount,
    currency: counter.store.currency,
    method: method as MethodId,
    msisdn,
    narrative: counter.store.name,
  });

  if (!pushed.ok) {
    await markIntent(intent.id, "failed", { failureReason: pushed.message });
    return { ok: false, message: pushed.message };
  }

  await attachProviderRef(intent.id, pushed.providerRef);
  return { ok: true, intentId: intent.id, amount };
}

export interface CollectionState {
  status: "pending" | "succeeded" | "failed" | "expired" | "cancelled" | "unknown";
  /** Present once the sale has been written. */
  number?: string;
  total?: number;
  message?: string;
}

/**
 * Where a collection has got to.
 *
 * The webhook is the fast path and the one that normally resolves an intent.
 * This exists because callbacks get lost — a counter on a bad connection loses
 * more of them than any test environment will — so while the cashier is
 * watching, the till also asks the provider directly. Whichever gets there
 * first settles; `pay_settle_intent` makes it safe for both to try.
 */
export async function checkCollection(intentId: string): Promise<CollectionState> {
  const session = await getSession();
  if (!session) return { status: "unknown", message: "Your session expired." };

  const intent = await readIntent(session.accessToken, intentId);
  if (!intent) return { status: "unknown" };

  if (intent.status === "pending") {
    const driver = driverFor(intent.method);

    // Nothing heard, and the window has closed. Say so rather than spin.
    if (new Date(intent.expiresAt).getTime() < Date.now()) {
      await markIntent(intent.id, "expired", {
        failureReason: "The customer did not respond in time.",
      });
      return { status: "expired", message: "The customer did not respond in time." };
    }

    if (driver?.poll && intent.providerRef) {
      const event = await driver.poll(intent.providerRef);
      if (event) {
        if (event.status === "succeeded") {
          await markIntent(intent.id, "succeeded", { raw: event.raw });
          const sale = await settleIntent(intent.id);
          if (sale) {
            revalidatePath("/today");
            revalidatePath("/sales");
            return { status: "succeeded", number: sale.number, total: sale.total };
          }
          return { status: "succeeded", message: "Paid, but the sale did not record. Tell E-MARK." };
        }
        await markIntent(intent.id, event.status, {
          failureReason: event.failureReason,
          raw: event.raw,
        });
        return { status: event.status, message: event.failureReason };
      }
    }

    return { status: "pending" };
  }

  // Settled by the webhook while we were waiting — fetch what it wrote.
  if (intent.status === "succeeded" && intent.saleId) {
    const sale = await readSale(session.accessToken, intent.saleId);
    revalidatePath("/today");
    revalidatePath("/sales");
    return { status: "succeeded", number: sale?.number, total: sale?.total };
  }

  return {
    status: intent.status,
    message: intent.failureReason ?? undefined,
  };
}

/** The cashier giving up on a customer who is not going to approve. */
export async function abandonCollection(intentId: string): Promise<void> {
  const session = await getSession();
  if (!session) return;
  await cancelIntent(session.accessToken, intentId);
}

async function readSale(
  token: string,
  saleId: string,
): Promise<{ number: string; total: number } | null> {
  const res = await asUser(token, `sales?select=number,total&id=eq.${saleId}&limit=1`);
  if (!res.ok) return null;
  const rows = (await res.json()) as { number: string; total: number }[];
  return rows[0] ?? null;
}

// Re-exported so the till has one import for the basket shape.
export type { BasketLine };
