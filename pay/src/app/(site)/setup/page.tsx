import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { SetupForm } from "@/components/SetupForm";

export const metadata: Metadata = { title: "Set up your shop" };

export default async function SetupPage() {
  const session = await getSession();
  if (!session) redirect("/signin");
  // Someone who already has a counter does not need this screen.
  if (await currentStore(session.accessToken)) redirect("/till");

  return (
    <div className="relative overflow-hidden">
      <span className="blob -top-40 -right-32 h-[480px] w-[480px] bg-brand opacity-[0.07]" />
      <div className="relative mx-auto max-w-[440px] px-6 py-20">
        <span className="label text-ink-3">One step</span>
        <h1 className="mt-3 text-[34px] leading-[1.05] font-extrabold tracking-[-0.035em]">
          Name your shop.
        </h1>
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
          That is all we need to open the till. Products, staff and stock can wait until you have
          taken your first payment.
        </p>
        <div className="mt-9">
          <SetupForm />
        </div>
        <p className="mt-8 text-[13px] leading-relaxed text-ink-3">
          Prices are in kwacha and tax is off until you turn it on. Whether this shop charges VAT,
          and on what, is for whoever files its return.
        </p>
      </div>
    </div>
  );
}
