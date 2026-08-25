import Link from "next/link";

export const STORES = [
  { name: "Flagship — Lusaka CBD", detail: "Cairo Road, Lusaka", hours: "Mon–Sat 08:00–18:00" },
  { name: "East Park Mall", detail: "Great East Road, Lusaka", hours: "Mon–Sun 09:00–19:00" },
  { name: "Copperbelt", detail: "Kitwe", hours: "Mon–Sat 08:00–17:30" },
];

/** Shared shell for the informational pages. */
export default function InfoPage({
  eyebrow,
  title,
  lead,
  children,
  cta = true,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  children?: React.ReactNode;
  cta?: boolean;
}) {
  return (
    <div className="mx-auto max-w-[820px] px-6 py-14">
      <span className="label text-brand">{eyebrow}</span>
      <h1 className="mt-2 text-[clamp(30px,4.4vw,48px)] leading-[1.04] font-extrabold tracking-[-0.03em]">
        {title}
      </h1>
      <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">{lead}</p>
      {children && <div className="mt-9">{children}</div>}
      {cta && (
        <div className="mt-10 rounded-lg border border-line bg-paper-2 p-6">
          <b className="block text-[15px] font-bold">Talk to a person</b>
          <p className="mt-1.5 mb-4 max-w-[54ch] text-[13.5px] text-ink-3">
            Visit any E-MARK store, or send your details through and the team will come back to
            you — usually within 24 hours.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/checkout?method=quote" className="btn btn-brand">
              Send an enquiry
            </Link>
            <Link href="/stores" className="btn btn-ghost">
              Find a store
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export function InfoList({ items }: { items: [string, string][] }) {
  return (
    <div className="space-y-4">
      {items.map(([t, s]) => (
        <div key={t} className="flex gap-3.5">
          <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-brand" />
          <div>
            <b className="block text-[15px] font-bold">{t}</b>
            <span className="text-[13.5px] leading-relaxed text-ink-3">{s}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
