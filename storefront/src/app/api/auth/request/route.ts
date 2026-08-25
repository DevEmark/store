import { NextResponse } from "next/server";
import { createOtp } from "@/lib/session";
import { sendSigninCode, signinCodesConfigured } from "@/lib/signin-code";

/**
 * Sends a sign-in code.
 *
 * Supabase Auth delivers it (see @/lib/signin-code) — E-MARK already runs on
 * Supabase, so there is no second email service to configure or pay for.
 *
 * The local path below is for development with no Supabase configured: it mints
 * a code into a signed cookie and hands it straight back in the response so the
 * flow is testable offline. That only ever happens outside production, or with
 * ALLOW_DEV_OTP explicitly set — a code returned in an HTTP response is not a
 * code, and it must never be how the live store behaves.
 */
export async function POST(req: Request) {
  let email = "";
  try {
    ({ email } = await req.json());
  } catch {}
  email = String(email ?? "")
    .trim()
    .toLowerCase();
  if (!/.+@.+\..+/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  if (signinCodesConfigured()) {
    const { sent, message, retryAfter } = await sendSigninCode(email);
    if (sent) return NextResponse.json({ ok: true });

    if (retryAfter) {
      return NextResponse.json(
        { error: message ?? "A code was just sent — give it a moment and try again." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
    return NextResponse.json(
      { error: "We couldn't send your code just then. Try again in a moment." },
      { status: 503 }
    );
  }

  const code = await createOtp(email);
  console.log(`[emark] OTP for ${email}: ${code} (Supabase Auth not configured)`);

  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_DEV_OTP) {
    return NextResponse.json(
      { error: "We can't send sign-in codes just yet — please contact us and we'll help you in the meantime." },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, devCode: code });
}
