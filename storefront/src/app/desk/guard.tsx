import Link from "next/link";
import { getSession } from "@/lib/session";
import { can, type Capability } from "@/lib/ops";

/**
 * The per-tab check.
 *
 * The layout hides tabs a role can't use, but a hidden tab is only a hidden
 * URL: a shop-floor account that types /desk/catalog would otherwise get the
 * whole price list. Each restricted page awaits this before rendering anything,
 * and the matching server actions repeat the same check — the two are
 * independent, because the page decides what is drawn and the action decides
 * what is written.
 */
export async function requireCapability(capability: Capability): Promise<React.ReactNode | null> {
  const session = await getSession();
  if (await can(session?.email, capability)) return null;

  return (
    <div className="max-w-[56ch]">
      <h1 className="text-[22px] font-extrabold tracking-[-0.03em]">Not for your role</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-2">
        Your account doesn&apos;t have access to this part of the desk. An owner can change that
        from the People tab.
      </p>
      <Link href="/desk" className="mt-5 inline-block text-[14px] font-semibold text-brand hover:underline">
        Back to Today
      </Link>
    </div>
  );
}
