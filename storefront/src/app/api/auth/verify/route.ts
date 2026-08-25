import { NextResponse } from "next/server";
import { resolveAccount, withheldMessage } from "@/lib/accounts";
import { setPassword } from "@/lib/credentials";
import { passwordProblem } from "@/lib/password";
import { setSession, verifyOtp } from "@/lib/session";
import { signinCodesConfigured, verifySigninCode } from "@/lib/signin-code";

/**
 * Checking a one-time code — now the way a password is set, not the way people
 * sign in day to day (that is ../password).
 *
 * The optional `password` is why this route matters more than it used to. A
 * password may only be chosen at the end of a verified code, because accounts
 * here predate passwords: without that gate, anyone who knew a customer's email
 * could pick a password for it and inherit their address book and order
 * history. The code proves the inbox once; the password saves them from proving
 * it again tomorrow.
 *
 * Setting one is optional. A customer who ignores it is signed in exactly as
 * before, and can set a password later from their account.
 */
export async function POST(req: Request) {
  let email = "";
  let code = "";
  let business = "";
  let password = "";
  try {
    ({ email = "", code = "", business = "", password = "" } = await req.json());
  } catch {}
  email = String(email).trim().toLowerCase();
  code = String(code).trim();
  password = String(password ?? "");

  // Reject a password we can't accept before burning the code on it — otherwise
  // "too short" costs the customer a fresh code and another wait.
  if (password) {
    const problem = passwordProblem(password);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  // Whoever sent the code checks it. In production that is Supabase Auth; the
  // local cookie OTP is only reachable when Supabase isn't configured, which
  // outside development it never is.
  const ok = signinCodesConfigured()
    ? await verifySigninCode(email, code)
    : await verifyOtp(email, code);

  if (!ok) {
    return NextResponse.json({ error: "That code didn't match — try again or request a new one." }, { status: 401 });
  }

  // The code has been proved; from here the customer is signed in whatever
  // happens to the password.
  let passwordSaved = false;
  let passwordError: string | undefined;
  if (password) {
    try {
      await setPassword(email, password);
      passwordSaved = true;
    } catch (err) {
      console.error("[emark] setting password failed:", err);
      passwordError = "You're signed in, but we couldn't save that password. Try again from your account.";
    }
  }

  // Verifying an email proves someone reads that inbox — not that E-MARK sells
  // to them on trade terms. The session records who they are; the price list
  // comes from their account record on every request (spec C4).
  await setSession({ email, business: String(business).trim().slice(0, 120) || undefined });

  const account = await resolveAccount(email);
  return NextResponse.json({
    ok: true,
    tier: account.tier,
    account: account.account?.name,
    notice: withheldMessage(account.withheld) ?? passwordError,
    passwordSaved,
  });
}
