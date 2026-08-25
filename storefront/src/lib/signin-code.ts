/**
 * Sign-in codes, delivered by Supabase Auth. Server-only.
 *
 * E-MARK already runs on Supabase, so sending the code from there means one less
 * service to sign up for, one less API key in Vercel, and one less domain to
 * verify. Deliverability becomes a setting in a dashboard we already own
 * (Authentication → Emails → SMTP) rather than application code.
 *
 * What this replaces: a locally generated OTP posted to Resend. That path is
 * still here as a fallback for local development with no Supabase configured —
 * see ./session — but it is no longer what production depends on.
 *
 * Two things about Supabase's side of this, both real:
 *
 *   1. **The Magic Link email template must contain `{{ .Token }}`.** Supabase
 *      sends a magic *link* by default and a six-digit *code* only when that
 *      variable is in the template. Get this wrong and customers receive a link
 *      while the app asks them for a code, which looks exactly like a broken
 *      sign-in. Template lives at Authentication → Email Templates.
 *
 *   2. **The built-in sender is rate limited and best-effort.** Supabase's own
 *      docs say to configure custom SMTP for production. That is a dashboard
 *      setting, not a code change — but it does need doing before real volume,
 *      or codes will silently stop going out once the hourly limit is hit.
 */

function authUrl(): string | undefined {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url ? url.replace(/\/$/, "") : undefined;
}

/**
 * Prefer a publishable key: these are the endpoints a browser would normally
 * call, and the secret key carries far more authority than sending an email
 * needs. Falls back to the secret key so an existing deployment works without
 * anyone having to add a new variable first.
 */
function authKey(): string | undefined {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    undefined
  );
}

export function signinCodesConfigured(): boolean {
  return Boolean(authUrl() && authKey());
}

async function auth(path: string, body: unknown): Promise<Response> {
  const url = authUrl();
  const key = authKey();
  if (!url || !key) throw new Error("Supabase Auth is not configured");
  return fetch(`${url}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}

export interface SendResult {
  sent: boolean;
  /** Safe to show a customer. */
  message?: string;
  /** Seconds to wait, when Supabase rate-limited the request. */
  retryAfter?: number;
}

/**
 * Emails a six-digit code. `create_user` is true because the storefront is
 * consumer-first: anyone who can receive mail may sign in and see retail
 * prices. Verifying an inbox proves who you are, never what you pay — the price
 * list still comes from the account record on every request (spec C4).
 */
export async function sendSigninCode(email: string): Promise<SendResult> {
  try {
    const res = await auth("otp", { email, create_user: true });
    if (res.ok) return { sent: true };

    const text = await res.text();

    if (res.status === 429) {
      const after = Number(res.headers.get("retry-after")) || 60;
      console.warn(`[emark] sign-in code rate limited for ${email}: ${text.slice(0, 200)}`);
      return {
        sent: false,
        retryAfter: after,
        message: `A code was just sent. Wait ${after} seconds and try again.`,
      };
    }

    // Anything else is ours to fix, not the customer's — the message they see
    // stays generic, the detail goes to the log.
    console.error(`[emark] sign-in code failed for ${email}: ${res.status} ${text.slice(0, 300)}`);
    return { sent: false };
  } catch (e) {
    console.error("[emark] sign-in code: Supabase Auth unreachable:", e);
    return { sent: false };
  }
}

/**
 * Checks the code. True only when Supabase says the code is genuine and current.
 *
 * The Supabase session that comes back is deliberately discarded: E-MARK's own
 * HMAC cookie remains the session of record, so pricing, the ops allowlist and
 * every existing route keep working exactly as they did. Supabase is doing one
 * job here — proving the person reads that inbox.
 */
export async function verifySigninCode(email: string, token: string): Promise<boolean> {
  try {
    const res = await auth("verify", { type: "email", email, token });
    if (res.ok) return true;
    if (res.status !== 400 && res.status !== 401 && res.status !== 403) {
      console.error(`[emark] code verification failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    return false;
  } catch (e) {
    console.error("[emark] code verification: Supabase Auth unreachable:", e);
    return false;
  }
}
