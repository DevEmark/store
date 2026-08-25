/**
 * The customer this device belongs to. Browser-only.
 *
 * Written when an order goes through, read the next time someone checks out.
 * It exists so a returning shopper who never signed in still gets a one-tap
 * checkout — the thing an account was being asked for in the first place.
 *
 * Why this and not "create an account from the order": the checkout email is
 * typed, not proved. Minting a session from it would hand anyone who knows your
 * address your address book and your order history. A device-scoped memory
 * gives the same convenience and claims nothing about who you are — exactly the
 * authority a 30-day session cookie already has, and no more.
 *
 * So it holds nothing that isn't already on this device's screen a moment
 * earlier, and it is never sent anywhere. Signing in still beats it: an account
 * is what carries this across devices.
 */

const KEY = "emark-customer-v1";

export interface LastCustomer {
  name: string;
  email: string;
  phone: string;
  town: string;
  street: string;
  /** "pickup" people tend to stay "pickup" people. */
  delivery: "delivery" | "pickup";
  method: "mobile-money" | "bank-transfer";
}

export function readLastCustomer(): LastCustomer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<LastCustomer>;
    // Only worth restoring if it can actually answer the questions.
    if (!c?.name || !c?.email || !c?.phone) return null;
    return {
      name: c.name,
      email: c.email,
      phone: c.phone,
      town: c.town || "Lusaka",
      street: c.street || "",
      delivery: c.delivery === "pickup" ? "pickup" : "delivery",
      method: c.method === "bank-transfer" ? "bank-transfer" : "mobile-money",
    };
  } catch {
    return null;
  }
}

export function writeLastCustomer(c: LastCustomer): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // A full or blocked store costs a prefill, never an order.
  }
}

export function forgetLastCustomer(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
