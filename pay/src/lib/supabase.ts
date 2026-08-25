import "server-only";

/**
 * Supabase, from the server only.
 *
 * Pay talks to the same project the rest of E-MARK runs on, and to the same
 * `shop_*` merchant OS that E-MARK Books is built on — Pay is that product
 * under a new brand, not a second system.
 *
 * The one rule that shapes this whole file: **`shop_record_sale` and friends
 * are written against `auth.uid()`**. Call them with the secret key and the
 * database answers "not a member of this store", because a secret key has no
 * user behind it. So every read and write that belongs to a merchant goes out
 * carrying *that merchant's* access token, and RLS decides what they can touch.
 * The secret key is used for exactly two things, both marked `admin` below:
 * creating a store for someone who has just signed up, and nothing else.
 *
 * No Supabase key ever reaches the browser. There is no `NEXT_PUBLIC_` variable
 * here on purpose — the app is server-rendered and every mutation is a server
 * action, so the client has no need of one.
 */

function base(): string {
  const url = process.env.SUPABASE_URL;
  if (!url) throw new Error("SUPABASE_URL is not set");
  return url.replace(/\/$/, "");
}

/** The service key. Bypasses RLS — never let this leave the server. */
function secret(): string {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return key;
}

export function supabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

/* ── auth ─────────────────────────────────────────────────────────────────── */

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  /** Unix seconds when the access token stops being accepted. */
  expiresAt: number;
  userId: string;
  email: string;
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
}

function toTokens(body: TokenResponse): Tokens | null {
  if (!body.access_token || !body.refresh_token || !body.user?.id) return null;
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    // 60s of slack so a request that starts just under the wire does not land
    // just over it.
    expiresAt: Math.floor(Date.now() / 1000) + (body.expires_in ?? 3600) - 60,
    userId: body.user.id,
    email: body.user.email ?? "",
  };
}

async function authFetch(path: string, body: unknown): Promise<Response> {
  return fetch(`${base()}/auth/v1/${path}`, {
    method: "POST",
    headers: {
      apikey: secret(),
      Authorization: `Bearer ${secret()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

export type AuthResult = { ok: true; tokens: Tokens } | { ok: false; message: string };

/**
 * Sign in with an email and a password.
 *
 * Deliberately not a mailed code. A code puts a shop's ability to open its till
 * behind somebody else's mail server — Supabase's built-in sender is rate
 * limited to a handful an hour, and the code only arrives at all if the Magic
 * Link template happens to contain `{{ .Token }}`. That is a fine trade for a
 * shopper signing in twice a year, and a terrible one for a counter that opens
 * every morning, sometimes on a phone with no inbox on it.
 */
export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  try {
    const res = await authFetch("token?grant_type=password", { email, password });
    if (res.ok) {
      const tokens = toTokens((await res.json()) as TokenResponse);
      if (tokens) return { ok: true, tokens };
      return { ok: false, message: "Could not start a session. Try again." };
    }

    const text = await res.text();
    if (res.status === 400 || res.status === 401) {
      // Supabase does not distinguish "no such account" from "wrong password",
      // and neither should we — saying which one it is tells an attacker
      // whether an email is registered.
      return { ok: false, message: "That email and password do not match." };
    }
    if (res.status === 429) {
      return { ok: false, message: "Too many attempts. Wait a minute and try again." };
    }
    console.error(`[pay] sign-in failed: ${res.status} ${text.slice(0, 300)}`);
    return { ok: false, message: "Could not sign in. Try again in a moment." };
  } catch (e) {
    console.error("[pay] Supabase Auth unreachable:", e);
    return { ok: false, message: "Could not sign in. Try again in a moment." };
  }
}

/**
 * Creates an account, then signs into it.
 *
 * The account is created through the **admin** endpoint with `email_confirm`
 * already set, rather than through public signup. That is what removes email
 * from the critical path entirely: whether the project has "Confirm email"
 * switched on, and whether its SMTP works at all, no longer decides if a
 * merchant can open their till. It is safe to do here because this runs in a
 * server action, never in the browser, and because verifying an inbox was never
 * what granted access to anything — `store_members` and RLS do that, and a
 * brand-new account is a member of nothing.
 *
 * What is genuinely lost is "forgot my password", which does need mail. Until
 * SMTP is configured, a reset is E-MARK setting a new password for them.
 */
export async function createAccount(email: string, password: string): Promise<AuthResult> {
  try {
    const res = await fetch(`${base()}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: secret(),
        Authorization: `Bearer ${secret()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password, email_confirm: true }),
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 422 || text.includes("already been registered")) {
        return { ok: false, message: "There is already an account with that email. Sign in." };
      }
      console.error(`[pay] account creation failed: ${res.status} ${text.slice(0, 300)}`);
      return { ok: false, message: "Could not create the account. Try again." };
    }

    return signInWithPassword(email, password);
  } catch (e) {
    console.error("[pay] Supabase Auth unreachable:", e);
    return { ok: false, message: "Could not create the account. Try again in a moment." };
  }
}

/** Trades a refresh token for a fresh access token. Null means signed out. */
export async function refreshTokens(refreshToken: string): Promise<Tokens | null> {
  try {
    const res = await authFetch("token?grant_type=refresh_token", {
      refresh_token: refreshToken,
    });
    if (!res.ok) return null;
    return toTokens((await res.json()) as TokenResponse);
  } catch {
    return null;
  }
}

/* ── the data api, as a person ────────────────────────────────────────────── */

interface RestInit {
  method?: string;
  body?: unknown;
  /** PostgREST `Prefer` header — e.g. "return=representation". */
  prefer?: string;
}

/**
 * A PostgREST call made **as the signed-in merchant**.
 *
 * The access token in `Authorization` is what PostgREST reads the role and
 * `auth.uid()` from, so RLS applies exactly as it would for that person in any
 * other client. `apikey` only gets the request through the gateway.
 */
export async function asUser(
  accessToken: string,
  path: string,
  init: RestInit = {},
): Promise<Response> {
  return fetch(`${base()}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: secret(),
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
}

/**
 * A PostgREST call that **bypasses RLS**.
 *
 * Only one caller is allowed: creating a merchant's first store, where the
 * chicken-and-egg is real — you cannot be a member of a store that does not
 * exist yet. Every other read and write goes through `asUser`.
 */
export async function asAdmin(path: string, init: RestInit = {}): Promise<Response> {
  return fetch(`${base()}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: secret(),
      Authorization: `Bearer ${secret()}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
}
