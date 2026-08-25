import "server-only";

import { cookies } from "next/headers";
import { refreshTokens, type Tokens } from "@/lib/supabase";

/**
 * The merchant's session: a Supabase access token, kept where the browser
 * cannot read it.
 *
 * The storefront's sign-in throws Supabase's session away and mints its own
 * cookie, because all it needed from Supabase was proof that someone reads an
 * inbox. Pay cannot do that. Every `shop_*` call is authorised by `auth.uid()`
 * inside Postgres, so the access token *is* the authority — hold onto it, and
 * hand it to the database on every request.
 *
 * Three cookies rather than one signed blob: they are written and read
 * together, and keeping them separate means a refresh rewrites only what
 * changed. All three are httpOnly, so no script on the page can read a token
 * even if something manages to inject one.
 */

const ACCESS = "pay_at";
const REFRESH = "pay_rt";
const META = "pay_me";

/** Refresh tokens are long-lived; the access token inside is not. */
const MAX_AGE = 60 * 60 * 24 * 30;

export interface Session {
  accessToken: string;
  userId: string;
  email: string;
}

function options(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function writeSession(t: Tokens): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS, t.accessToken, options(MAX_AGE));
  jar.set(REFRESH, t.refreshToken, options(MAX_AGE));
  jar.set(META, `${t.expiresAt}:${t.userId}:${t.email}`, options(MAX_AGE));
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  for (const name of [ACCESS, REFRESH, META]) jar.delete(name);
}

/**
 * The current session, refreshed if the access token has aged out.
 *
 * Returns null when there is no session or the refresh token has been revoked.
 * Callers treat null as "signed out" and never as an error — a merchant whose
 * token expired overnight should land on the sign-in screen, not an error page.
 *
 * Writing cookies is only legal in a server action or route handler. Read from
 * a page during render and a refresh will throw on the write, so that case is
 * caught: the caller still gets the fresh token for this request, and the
 * cookie is rewritten on the next action.
 */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const accessToken = jar.get(ACCESS)?.value;
  const refreshToken = jar.get(REFRESH)?.value;
  const meta = jar.get(META)?.value;
  if (!refreshToken || !meta) return null;

  const sep = meta.indexOf(":");
  const sep2 = meta.indexOf(":", sep + 1);
  if (sep < 0 || sep2 < 0) return null;
  const expiresAt = Number(meta.slice(0, sep));
  const userId = meta.slice(sep + 1, sep2);
  const email = meta.slice(sep2 + 1);

  const fresh = accessToken && Number.isFinite(expiresAt) && expiresAt > Date.now() / 1000;
  if (fresh) return { accessToken, userId, email };

  const next = await refreshTokens(refreshToken);
  if (!next) return null;
  try {
    await writeSession(next);
  } catch {
    // Rendering a page, where cookies are read-only. The token below is still
    // good for this request; the next server action will persist it.
  }
  return { accessToken: next.accessToken, userId: next.userId, email: next.email };
}
