"use client";

import { useActionState, useState } from "react";
import { completeSetup, type SetupResult } from "@/app/staff-setup/actions";
import { MIN_PASSWORD } from "@/lib/password-rules";

/**
 * Two boxes and a button.
 *
 * The mismatch is checked here as you type as well as on the server, because
 * "the two passwords don't match" arriving after a round-trip means retyping
 * both. The length rule comes from ./password-rules, which the server enforces
 * from the same constant — the one thing worse than a password rule is two
 * that disagree.
 */
export default function SetupForm({ token, email }: { token: string; email: string }) {
  const [state, act, busy] = useActionState<SetupResult | null, FormData>(completeSetup, null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const short = password.length > 0 && password.length < MIN_PASSWORD;
  const mismatch = confirm.length > 0 && password !== confirm;
  const ready = password.length >= MIN_PASSWORD && password === confirm;

  return (
    <form action={act} className="mt-7">
      <input type="hidden" name="token" value={token} />
      {/* Not a decoration: password managers key on the username field, and
          without one they offer to save the password against no account. */}
      <input type="hidden" name="email" value={email} autoComplete="username" readOnly />

      <label className="block">
        <span className="block text-[13px] font-semibold">New password</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field mt-1.5 w-full"
        />
        <span className={`mt-1 block text-[12px] ${short ? "text-[#8a4b00]" : "text-ink-3"}`}>
          At least {MIN_PASSWORD} characters. Length is the only rule.
        </span>
      </label>

      <label className="mt-4 block">
        <span className="block text-[13px] font-semibold">Type it again</span>
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="field mt-1.5 w-full"
        />
        {mismatch && (
          <span className="mt-1 block text-[12px] text-[#8a4b00]">These don&apos;t match yet.</span>
        )}
      </label>

      <button
        type="submit"
        disabled={!ready || busy}
        className="btn btn-brand mt-6 w-full disabled:opacity-40"
      >
        {busy ? "Saving…" : "Save and open the desk"}
      </button>

      {state && !state.ok && (
        <p className="mt-3 text-[13px] text-[#8a4b00]">{state.message}</p>
      )}
    </form>
  );
}
