import type { Metadata } from "next";
import Link from "next/link";
import { checkSetupToken } from "@/lib/staff-setup";
import SetupForm from "@/components/desk/SetupForm";

export const metadata: Metadata = {
  title: "Set your E-MARK password",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Choose a staff password from a one-time link.
 *
 * Lives at /staff-setup rather than under /desk on purpose: this is the way
 * *in*, and the desk's layout redirects anyone without a session to sign-in —
 * which is exactly the person holding one of these links. The token is the
 * credential here; a session is what this produces, not what it requires.
 *
 * Every rejection reads the same to a stranger and specific to a colleague: an
 * unknown token and a revoked one are different sentences because the person
 * holding a revoked one needs to know to ask someone, while an unknown one is
 * almost always a mistyped URL. Neither reveals whether the email exists.
 */
export default async function DeskSetup({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const { t = "" } = await searchParams;
  const check = await checkSetupToken(t);

  if (!check.ok) {
    const message = {
      unknown: "This link isn't valid. Check you copied the whole thing, including everything after the “=”.",
      expired: "This link has expired. Ask for a new one — they last an hour.",
      used: "This link has already been used. If that wasn't you, tell someone now.",
      revoked: "This link was issued for an account that no longer has access.",
      unavailable: "We couldn't check that link just now. Try again in a moment.",
    }[check.reason];

    return (
      <Shell>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">That link won&apos;t work</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">{message}</p>
        <Link href="/signin" className="mt-6 inline-block text-[14px] font-semibold text-brand hover:underline">
          Go to sign in
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <span className="label text-brand">Staff</span>
      <h1 className="mt-2 text-[26px] font-extrabold tracking-[-0.03em]">Choose your password</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
        For <b className="text-ink">{check.email}</b>. This is what you&apos;ll sign in with from now
        on — no emailed code, nothing to wait for.
      </p>
      <SetupForm token={t} email={check.email} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[460px] px-6 py-16">{children}</div>;
}
