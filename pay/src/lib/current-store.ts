import "server-only";

import { cookies } from "next/headers";
import { myStores, type Store } from "@/lib/shop";

/**
 * Which counter this browser is standing at.
 *
 * A merchant with one shop should never be asked; a merchant with several
 * should be asked once and then left alone. The cookie is only a *preference* —
 * it is checked against the membership list on every request, so a stale or
 * hand-edited value falls back to the first store the person actually belongs
 * to rather than granting anything.
 */

const COOKIE = "pay_store";

export async function setCurrentStore(storeId: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, storeId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export interface Counter {
  store: Store;
  all: Store[];
}

/** Null means this person has no shop yet — send them to /setup. */
export async function currentStore(token: string): Promise<Counter | null> {
  const all = await myStores(token);
  if (all.length === 0) return null;

  const preferred = (await cookies()).get(COOKIE)?.value;
  const store = all.find((s) => s.id === preferred) ?? all[0];
  return { store, all };
}
