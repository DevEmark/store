import type { MethodId } from "@/lib/shop";

import { mockDriver } from "./mock";
import type { PaymentDriver } from "./types";

export type { CollectRequest, CollectResult, PaymentDriver, ProviderEvent } from "./types";

/**
 * Which driver is in charge, and how to reach it.
 *
 * One environment variable switches the whole app between providers, so going
 * live is a deploy rather than a merge. Drivers are registered by id and never
 * looked up by index, because `provider` is written onto every intent and has
 * to keep meaning the same thing a year later when a settlement is queried.
 */

const DRIVERS: Record<string, PaymentDriver> = {
  [mockDriver.id]: mockDriver,
};

/** Registers a driver. Called by each provider module as it is written. */
export function register(driver: PaymentDriver): void {
  DRIVERS[driver.id] = driver;
}

export function driverById(id: string): PaymentDriver | null {
  return DRIVERS[id] ?? null;
}

/**
 * The driver for a tender, or null if the tender does not need one.
 *
 * Cash and bank transfer return null: the money is already there or it is not,
 * and neither has anything to push to a phone. Card returns null too for now —
 * a card is taken on a reader, and until there is a reader there is nothing
 * here to drive.
 */
export function driverFor(method: MethodId): PaymentDriver | null {
  const id = process.env.PAY_PROVIDER ?? "mock";
  const driver = DRIVERS[id];
  if (!driver) {
    console.error(`[pay] PAY_PROVIDER is "${id}", which is not a registered driver`);
    return null;
  }
  return driver.methods.includes(method) ? driver : null;
}

/** True when a tender waits on a customer rather than settling at the counter. */
export function needsCollection(method: MethodId): boolean {
  return driverFor(method) !== null;
}

/**
 * A Zambian mobile number, as the networks want it: 2609XXXXXXXX.
 *
 * Cashiers type what the customer says, and what a customer says is "0977…" or
 * "+260 977…" or "977…" depending on who is asking. All three are the same
 * number and all three have to work, because the alternative is a failed
 * payment blamed on the app.
 */
export function normaliseMsisdn(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");

  //          0977123456 (10)      →  260977123456
  if (digits.length === 10 && digits.startsWith("0")) return `260${digits.slice(1)}`;
  //           977123456 (9)       →  260977123456
  if (digits.length === 9 && /^[79]/.test(digits)) return `260${digits}`;
  //        260977123456 (12)      →  unchanged
  if (digits.length === 12 && digits.startsWith("260")) return digits;

  return null;
}
