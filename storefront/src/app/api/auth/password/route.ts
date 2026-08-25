import { NextResponse } from "next/server";
import { resolveAccount, withheldMessage } from "@/lib/accounts";
import { checkPassword } from "@/lib/credentials";
import { setSession } from "@/lib/session";

/**
 * Signing in with a password — the everyday path.
 *
 * The one-time code still exists, but only for the two moments a password
 * cannot cover: choosing one for the first time, and replacing a forgotten one.
 * Both live in ../verify.
 *
 * Two things this route deliberately does not do:
 *
 *   - It never says whether an email is known. "Email or password didn't match"
 *     is the answer to a wrong password and to an email that has never shopped
 *     here, because anything else turns this endpoint into a way to ask which of
 *     your customers exist.
 *   - It never lets an unreachable database mean "come in". `checkPassword`
 *     throws rather than returning false, and that becomes a 503.
 */

/**
 * A password is guessable in a way a six-digit code sent to an inbox is not, so
 * this endpoint needs a lock on the door. Per-process and in-memory: it costs
 * nothing, and it is a speed bump for the credential-stuffing traffic every
 * public login sees rather than a defence against a determined attacker. Real
 * protection belongs at the edge.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { n: number; until: number }>();

function tooMany(key: string): number | null {
  const rec = attempts.get(key);
  if (!rec || rec.until < Date.now()) return null;
  return rec.n >= MAX_ATTEMPTS ? Math.ceil((rec.until - Date.now()) / 1000) : null;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || rec.until < now) attempts.set(key, { n: 1, until: now + WINDOW_MS });
  else rec.n += 1;

  // Unbounded growth is a memory leak with a public trigger.
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  }
}

export async function POST(req: Request) {
  let email = "";
  let password = "";
  let business = "";
  try {
    ({ email = "", password = "", business = "" } = await req.json());
  } catch {}
  email = String(email).trim().toLowerCase();
  password = String(password);

  if (!/.+@.+\..+/.test(email) || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }

  const key = `${email}|${req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?"}`;
  const wait = tooMany(key);
  if (wait) {
    return NextResponse.json(
      { error: "Too many attempts. Wait a few minutes, or sign in with an emailed code instead." },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );
  }

  let ok: boolean;
  try {
    ok = await checkPassword(email, password);
  } catch (err) {
    console.error("[emark] password check unavailable:", err);
    return NextResponse.json(
      { error: "We couldn't check that just now. Try again, or use an emailed code." },
      { status: 503 }
    );
  }

  if (!ok) {
    recordFailure(key);
    return NextResponse.json({ error: "Email or password didn't match." }, { status: 401 });
  }

  attempts.delete(key);

  // Who they are, never what they pay: the price list is resolved from the
  // account record on every request (spec C4).
  await setSession({ email, business: String(business).trim().slice(0, 120) || undefined });

  const account = await resolveAccount(email);
  return NextResponse.json({
    ok: true,
    tier: account.tier,
    account: account.account?.name,
    notice: withheldMessage(account.withheld),
  });
}
