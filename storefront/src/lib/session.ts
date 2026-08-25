import { cookies } from "next/headers";
import { cache } from "react";
import { createHmac, createHash, randomInt, timingSafeEqual } from "crypto";
import { resolveAccount, type AccountResolution } from "./accounts";
import type { Tier } from "./pricing";

/**
 * Stateless auth for v1: HMAC-signed cookies, email OTP.
 * The OTP challenge itself travels in a signed, httpOnly cookie (hash of the
 * code, never the code).
 *
 * The cookie says who you are, never what you pay. Pricing tier is resolved
 * from the account record on every request (see ./accounts), so suspending an
 * account takes effect immediately instead of whenever a 30-day cookie happens
 * to expire.
 */

const SESSION_COOKIE = "emark_session";
const OTP_COOKIE = "emark_otp";
const OTP_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_S = 60 * 60 * 24 * 30; // 30 days

export interface Session {
  email: string;
  business?: string;
  iat: number;
}

const DEV_SECRET = "emark-dev-secret-change-in-prod";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  // This constant is in a public repo: with it, anyone can mint a session
  // cookie for any email. Never let it be what protects a real customer.
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not set — refusing to sign sessions with the development secret.");
  }
  return DEV_SECRET;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function seal(obj: unknown): string {
  const payload = Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function unseal<T>(token: string | undefined): T | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const payload = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = sign(payload);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()) as T;
  } catch {
    return null;
  }
}

/* ---------- session ---------- */

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  return unseal<Session>(jar.get(SESSION_COOKIE)?.value);
}

export async function setSession(s: Omit<Session, "iat">): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, seal({ ...s, iat: Date.now() }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_S,
    path: "/",
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/**
 * The account behind this request, resolved fresh from the commerce core.
 * Cached per request, so the many components that ask about pricing cost one
 * lookup, not one each.
 */
export const currentAccount = cache(async (): Promise<AccountResolution> => {
  const s = await getSession();
  if (!s?.email) return { tier: "retail" };
  return resolveAccount(s.email);
});

/** The tier used for all price rendering — trade only for an active trade account. */
export async function currentTier(): Promise<Tier> {
  return (await currentAccount()).tier;
}

/* ---------- OTP ---------- */

interface OtpChallenge {
  email: string;
  codeHash: string;
  exp: number;
}

function hashCode(email: string, code: string): string {
  return createHash("sha256").update(`${email.toLowerCase()}:${code}:${secret()}`).digest("hex");
}

/** Creates a 6-digit code, stores its hash in a signed cookie, returns the code for delivery. */
export async function createOtp(email: string): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const jar = await cookies();
  jar.set(
    OTP_COOKIE,
    seal({ email: email.toLowerCase(), codeHash: hashCode(email, code), exp: Date.now() + OTP_TTL_MS } satisfies OtpChallenge),
    { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" }
  );
  return code;
}

export async function verifyOtp(email: string, code: string): Promise<boolean> {
  const jar = await cookies();
  const ch = unseal<OtpChallenge>(jar.get(OTP_COOKIE)?.value);
  if (!ch) return false;
  if (ch.exp < Date.now()) return false;
  if (ch.email !== email.toLowerCase()) return false;
  const ok = ch.codeHash === hashCode(email, code);
  if (ok) jar.delete(OTP_COOKIE);
  return ok;
}
