import Link from "next/link";

/**
 * The account is no longer one page. A business buyer needed orders and a
 * pricing status; a consumer also has a saved list and somewhere to put their
 * addresses, and those do not belong stacked on one scroll.
 */

const TABS = [
  { href: "/account", label: "Overview" },
  { href: "/account/saved", label: "Saved" },
  { href: "/account/addresses", label: "Addresses" },
];

export default function AccountNav({ active }: { active: string }) {
  return (
    <nav aria-label="Account" className="mb-8 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {TABS.map((t) => {
        const on = t.href === active;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors ${
              on ? "bg-ink text-white" : "border border-line bg-white text-ink-2 hover:border-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
