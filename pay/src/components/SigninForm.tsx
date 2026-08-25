"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { authenticate, type SigninState } from "@/app/actions";

/**
 * Email and password, in one form that switches between signing in and opening
 * an account. No mailed code: a till has to open on the first try, every
 * morning, sometimes on a phone with no inbox on it.
 */
export function SigninForm() {
  const [state, action] = useActionState<SigninState, FormData>(authenticate, { mode: "in" });
  const [mode, setMode] = useState<"in" | "up">(state.mode);
  const up = mode === "up";

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="mode" value={mode} />

        <label className="block">
          <span className="label">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            autoFocus
            required
            defaultValue={state.email}
            placeholder="you@shop.co.zm"
            className="field mt-2"
          />
        </label>

        <label className="block">
          <span className="label">Password</span>
          <input
            name="password"
            type="password"
            autoComplete={up ? "new-password" : "current-password"}
            required
            minLength={up ? 8 : undefined}
            placeholder={up ? "At least 8 characters" : "Your password"}
            className="field mt-2"
          />
        </label>

        {state.error && (
          <p className="rounded-xl border border-sale/30 bg-sale-wash px-4 py-3 text-[13.5px] text-sale">
            {state.error}
          </p>
        )}

        <Submit>{up ? "Create account" : "Sign in"}</Submit>
      </form>

      <p className="mt-6 text-[14px] text-ink-3">
        {up ? "Already have an account?" : "New to E-MARK Pay?"}{" "}
        <button
          type="button"
          onClick={() => setMode(up ? "in" : "up")}
          className="font-semibold text-brand underline underline-offset-4 hover:text-brand-dark"
        >
          {up ? "Sign in" : "Open an account"}
        </button>
      </p>
    </>
  );
}

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-brand w-full">
      {pending ? "One moment…" : children}
    </button>
  );
}
