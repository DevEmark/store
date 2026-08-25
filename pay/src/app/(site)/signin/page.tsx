import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SigninForm } from "@/components/SigninForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function SigninPage() {
  if (await getSession()) redirect("/till");

  return (
    <div className="relative overflow-hidden">
      <span className="blob -top-40 -left-32 h-[480px] w-[480px] bg-brand opacity-[0.07]" />
      <div className="relative mx-auto max-w-[420px] px-6 py-20">
        <h1 className="text-[34px] leading-[1.05] font-extrabold tracking-[-0.035em]">
          Open the till.
        </h1>
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
          Email and password. Nothing to wait for in an inbox before the counter can open.
        </p>
        <div className="mt-9">
          <SigninForm />
        </div>
      </div>
    </div>
  );
}
