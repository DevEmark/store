"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { MIN_PASSWORD } from "@/lib/password-rules";

/**
 * Sign in.
 *
 * Email and password, the way people expect. The one-time code has not gone —
 * it has moved to the two moments a password can't cover: choosing one for the
 * first time, and replacing one that's been forgotten. Both run through the
 * same three steps below, because "I've never set a password" and "I've
 * forgotten mine" want identical treatment.
 *
 * The page never says whether an email is known to us. There is one form for
 * everyone and one failure message, so this cannot be used to ask which of
 * E-MARK's customers exist.
 */

type Step = "password" | "code" | "choose";

export default function SignInPage() {
  const [step, setStep] = useState<Step>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Buying for a business is the minority case, so it's disclosed rather than
  // asked: leading with it tells the ordinary shopper they're in the wrong place.
  const [forBusiness, setForBusiness] = useState(false);
  const [business, setBusiness] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  /** Where a successful sign-in lands, whichever route got us there. */
  const arrive = (data: { tier?: string }) => {
    track("Signed In", { tier: data.tier, for_business: forBusiness, method: step === "password" ? "password" : "code" });
    router.push(data.tier === "trade" ? "/" : "/account");
    router.refresh();
  };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, business }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Email or password didn't match.");
      arrive(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email or password didn't match.");
      setBusy(false);
    }
  };

  /** Used both by "forgot" and by "never had one" — they are the same request. */
  const sendCode = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't send the code");
      // The gap between this and "Signed In" is how many codes never arrive.
      track("Sign-in Code Requested", { for_business: forBusiness, reason: "password-reset" });
      setDevCode(data.devCode ?? null);
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the code");
    } finally {
      setBusy(false);
    }
  };

  const checkCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    // The code isn't spent here — it's spent once, together with the new
    // password, so a typo in the password doesn't cost a fresh code.
    setStep("choose");
  };

  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, business, password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "That code didn't match");
      arrive(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "That code didn't match";
      setError(message);
      // A bad code sends them back a step; a bad password keeps them here.
      if (/code/i.test(message)) setStep("code");
      setBusy(false);
    }
  };

  const emailField = (
    <input
      required
      type="email"
      autoComplete="email"
      placeholder="you@email.com"
      aria-label="Email address"
      className="field"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
    />
  );

  const businessCheck = (
    <>
      <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-ink-2">
        <input
          type="checkbox"
          checked={forBusiness}
          onChange={(e) => {
            setForBusiness(e.target.checked);
            if (!e.target.checked) setBusiness("");
          }}
        />
        I&apos;m buying for a business
      </label>
      {forBusiness && (
        <input
          placeholder="Business name"
          aria-label="Business name"
          className="field"
          value={business}
          onChange={(e) => setBusiness(e.target.value)}
        />
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-[460px] px-6 py-16">
      <span className="label text-brand">Your account</span>
      <h1 className="mt-2 text-[clamp(28px,4vw,40px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
        Sign in to E-MARK.
      </h1>
      <p className="mt-3 mb-8 text-sm text-ink-2">
        {step === "password"
          ? "Track orders, follow a trade-in, and keep your saved items and addresses."
          : step === "code"
            ? "One code, once — then a password you'll use from now on."
            : "Choose the password you'll sign in with from now on."}
      </p>

      {step === "password" && (
        <form onSubmit={signIn} className="space-y-3">
          {emailField}
          <input
            required
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            aria-label="Password"
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {businessCheck}
          <button disabled={busy} className="btn btn-brand w-full">
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p className="pt-1 text-[13px] text-ink-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!/.+@.+\..+/.test(email)) {
                  setError("Enter your email first and we'll send a code to it.");
                  return;
                }
                sendCode();
              }}
              className="font-semibold text-brand hover:underline"
            >
              Forgot it, or never set one?
            </button>{" "}
            We&apos;ll email you a code.
          </p>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={checkCode} className="space-y-3">
          <p className="text-[13px] text-ink-3">
            Code sent to <b className="text-ink">{email}</b>{" "}
            <button
              type="button"
              onClick={() => {
                setStep("password");
                setCode("");
              }}
              className="font-semibold underline underline-offset-2"
            >
              change
            </button>
          </p>
          {devCode && (
            <p className="rounded-sm border border-line bg-paper-2 px-3 py-2.5 text-[12.5px] text-ink-2">
              Dev mode — your code is <b className="tracking-[0.2em]">{devCode}</b>.
            </p>
          )}
          <input
            required
            autoFocus
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="6-digit code"
            aria-label="One-time code"
            className="field text-center text-lg font-bold tracking-[0.4em]"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          <button disabled={busy || code.length !== 6} className="btn btn-brand w-full">
            Continue
          </button>
          <p className="pt-1 text-[13px] text-ink-3">
            Nothing arrived?{" "}
            <button type="button" disabled={busy} onClick={sendCode} className="font-semibold text-brand hover:underline">
              Send another
            </button>
          </p>
        </form>
      )}

      {step === "choose" && (
        <form onSubmit={finish} className="space-y-3">
          <input
            required
            autoFocus
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            placeholder={`New password — at least ${MIN_PASSWORD} characters`}
            aria-label="New password"
            className="field"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          {businessCheck}
          <button disabled={busy || newPassword.length < MIN_PASSWORD} className="btn btn-brand w-full">
            {busy ? "Saving…" : "Save password and sign in"}
          </button>
          <p className="pt-1 text-[12.5px] text-ink-3">
            Length is the only rule — a phrase you&apos;ll remember beats a short one with a symbol in it.
          </p>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-sm border border-brand/30 bg-brand-wash px-3 py-2.5 text-[13px] font-semibold text-brand">
          {error}
        </p>
      )}

      <p className="mt-8 text-[12.5px] leading-relaxed text-ink-3">
        New to E-MARK? There&apos;s nothing to set up — enter your email above, ask for a code, and
        the password you choose creates your account.
      </p>
      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
        Buying for a company? If your business has an account with us, its agreed rates apply
        automatically once you sign in. Business rates are opened by our sales team — you can{" "}
        <a href="/checkout?method=quote" className="font-semibold underline underline-offset-2">request a best price</a>{" "}
        on anything in the cart, or{" "}
        <a href="/business" className="font-semibold underline underline-offset-2">talk to the business desk</a>{" "}
        about fleets and negotiated pricing.
      </p>
    </div>
  );
}
