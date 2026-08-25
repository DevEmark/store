import type { Metadata } from "next";
import AccountNav from "@/components/AccountNav";
import SavedGrid from "@/components/SavedGrid";

export const metadata: Metadata = { title: "Saved" };

/**
 * Deliberately not behind the sign-in redirect the rest of /account uses: the
 * saved list works signed out, held on the device, and sending someone to a
 * sign-in wall to look at what they just saved is the fastest way to lose them.
 */
export default function SavedPage() {
  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <span className="label text-pink">Saved</span>
      <h1 className="mt-2 mb-8 text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em]">
        Things you&apos;re thinking about
      </h1>
      <AccountNav active="/account/saved" />
      <SavedGrid />
    </div>
  );
}
