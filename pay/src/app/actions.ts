"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession, clearSession, writeSession } from "@/lib/session";
import { createAccount, signInWithPassword } from "@/lib/supabase";
import { setCurrentStore, currentStore } from "@/lib/current-store";
import {
  charge,
  createItem,
  createStore,
  isMethod,
  setItemActive,
  setItemPrice,
  type MethodId,
} from "@/lib/shop";
import { resolveLines, type BasketLine } from "@/lib/basket";
import { parseKwacha } from "@/lib/money";

/**
 * Every mutation in Pay.
 *
 * They all start the same way — resolve the session server-side, resolve the
 * store from membership — because nothing a form posts is trusted to say who
 * the sender is or which counter they are at. The client sends a basket and a
 * tender; it never sends a store id, a user id or a price for a catalogue item.
 */

/* ── sign in ──────────────────────────────────────────────────────────────── */

export interface SigninState {
  mode: "in" | "up";
  email?: string;
  error?: string;
}

/** Supabase's own floor is 6; a till password should clear it comfortably. */
const MIN_PASSWORD = 8;

export async function authenticate(_prev: SigninState, form: FormData): Promise<SigninState> {
  const mode = form.get("mode") === "up" ? "up" : "in";
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(form.get("password") ?? "");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { mode, error: "That does not look like an email address." };
  }
  if (mode === "up" && password.length < MIN_PASSWORD) {
    return { mode, email, error: `Use at least ${MIN_PASSWORD} characters.` };
  }
  if (!password) return { mode, email, error: "Enter your password." };

  const result =
    mode === "up" ? await createAccount(email, password) : await signInWithPassword(email, password);

  if (!result.ok) return { mode, email, error: result.message };

  await writeSession(result.tokens);
  // A new account belongs to no shop yet, so it goes to setup; /till would only
  // bounce it there anyway.
  redirect(mode === "up" ? "/setup" : "/till");
}

export async function signOut(): Promise<void> {
  await clearSession();
  redirect("/");
}

/* ── the shop ─────────────────────────────────────────────────────────────── */

export interface SetupState {
  error?: string;
}

export async function createShop(_prev: SetupState, form: FormData): Promise<SetupState> {
  const session = await getSession();
  if (!session) redirect("/signin");

  const name = String(form.get("name") ?? "").trim();
  const city = String(form.get("city") ?? "").trim();
  if (name.length < 2) return { error: "Give the shop a name." };

  const result = await createStore(session.userId, name, city);
  if (!result.ok) return { error: result.message };

  await setCurrentStore(result.storeId);
  redirect("/till");
}

export async function switchStore(form: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/signin");

  const wanted = String(form.get("storeId") ?? "");
  // Only switch to a store this person is actually a member of.
  const counter = await currentStore(session.accessToken);
  if (counter?.all.some((s) => s.id === wanted)) await setCurrentStore(wanted);
  revalidatePath("/till");
  redirect("/till");
}

/* ── the item library ─────────────────────────────────────────────────────── */

export interface ItemState {
  error?: string;
  added?: string;
}

export async function addItem(_prev: ItemState, form: FormData): Promise<ItemState> {
  const session = await getSession();
  if (!session) redirect("/signin");

  const name = String(form.get("name") ?? "").trim();
  const sku = String(form.get("sku") ?? "").trim();
  const price = parseKwacha(String(form.get("price") ?? ""));

  if (name.length < 2) return { error: "Give the item a name." };
  if (price === null) return { error: "Enter a price, like 25 or 25.50." };

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const result = await createItem(session.accessToken, counter.store.id, name, price, sku || null);
  if (!result.ok) return { error: result.message };

  revalidatePath("/items");
  revalidatePath("/till");
  return { added: name };
}

/**
 * Re-pricing and switching an item off are both one tap on a list row, so they
 * are plain form posts rather than a form-state pair — there is nothing to say
 * back except the new list.
 */
export async function repriceItem(form: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/signin");

  const variantId = String(form.get("variantId") ?? "");
  const productId = String(form.get("productId") ?? "");
  const price = parseKwacha(String(form.get("price") ?? ""));
  if (!variantId || !productId || price === null) return;

  // RLS is the check that matters — a variant belonging to another merchant's
  // shop is simply not updatable with this token.
  await setItemPrice(session.accessToken, variantId, productId, price);
  revalidatePath("/items");
  revalidatePath("/till");
}

export async function toggleItem(form: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/signin");

  const variantId = String(form.get("variantId") ?? "");
  if (!variantId) return;

  await setItemActive(session.accessToken, variantId, form.get("active") !== "true");
  revalidatePath("/items");
  revalidatePath("/till");
}

/* ── taking money ─────────────────────────────────────────────────────────── */

/** Defined in `lib/basket.ts`, where the mobile-money path also reads it. */
export type { BasketLine };

export interface ChargeResult {
  ok: boolean;
  number?: string;
  total?: number;
  method?: string;
  message?: string;
}

export async function takePayment(
  basket: BasketLine[],
  method: string,
  customerName: string,
): Promise<ChargeResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Your session expired. Sign in again." };
  if (!isMethod(method)) return { ok: false, message: "Pick how the customer is paying." };
  if (basket.length === 0) return { ok: false, message: "Nothing to charge." };

  const counter = await currentStore(session.accessToken);
  if (!counter) return { ok: false, message: "You have no shop yet." };

  const resolved = await resolveLines(session.accessToken, counter.store.id, basket);
  if (!resolved.ok) return { ok: false, message: resolved.message };

  const result = await charge(
    session.accessToken,
    counter.store.id,
    resolved.lines,
    method as MethodId,
    customerName.trim(),
  );

  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath("/today");
  return { ok: true, number: result.number, total: result.total, method };
}
