"use server";

import { redirect } from "next/navigation";
import { setPassword } from "@/lib/credentials";
import { passwordProblem } from "@/lib/password";
import { setSession } from "@/lib/session";
import { checkSetupToken, consumeSetupToken } from "@/lib/staff-setup";

/**
 * Redeem a setup link: store the password, spend the token, sign them in.
 *
 * The token is re-validated here rather than trusted from the form. The page
 * checked it to decide what to render; this checks it to decide what to write,
 * and a Server Action is a public POST endpoint that never saw that page.
 *
 * Ordering matters and is deliberate. The password is stored first, then the
 * token is spent, then the session is set. If the token write fails after the
 * password succeeded, the worst case is a link that could be used twice — which
 * is recoverable. Spending it first would risk the opposite: a burnt link and no
 * password, locking out the person it was issued for, which is not.
 */

export interface SetupResult {
  ok: boolean;
  message: string;
}

export async function completeSetup(
  _prev: SetupResult | null,
  form: FormData
): Promise<SetupResult> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  const check = await checkSetupToken(token);
  if (!check.ok) {
    return { ok: false, message: "This link is no longer valid. Ask for a new one." };
  }

  const problem = passwordProblem(password);
  if (problem) return { ok: false, message: problem };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };

  try {
    await setPassword(check.email, password);
  } catch (e) {
    console.error("[emark] staff password write failed:", e);
    return { ok: false, message: "Couldn't save that just now. Try again in a moment." };
  }

  await consumeSetupToken(token);
  await setSession({ email: check.email });

  // Straight to the desk: they set this password in order to do a job, and a
  // "now go and sign in" screen after proving who they are is a step for its
  // own sake.
  redirect("/desk");
}
