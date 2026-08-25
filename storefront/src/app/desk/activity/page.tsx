import { recentEvents, type OpsAction } from "@/lib/audit";
import { K } from "@/lib/pricing";

/**
 * Activity — every change anyone has made through the desk, newest first.
 *
 * The point of showing `before` next to `after` is that a wrong edit is fixed
 * by reading this page and typing the old value back, by the person who noticed
 * rather than by whoever has database access. That is the whole reason the
 * audit table stores the previous value instead of just the new one.
 */

export const dynamic = "force-dynamic";

const ACTION_LABEL: Record<OpsAction, string> = {
  "copy.update": "edited website copy",
  "copy.reset": "restored original wording",
  "price.update": "changed a price",
  "stock.update": "corrected stock",
  "product.status": "changed listing",
  "staff.add": "added a colleague",
  "staff.role": "changed a role",
  "staff.status": "changed someone's access",
};

/** Prices and stock are stored as plain integers; copy is stored as prose. */
function show(action: OpsAction, value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  if (action === "price.update") return K(Number(value));
  if (action === "stock.update") return `${value} on the shelf`;
  return value;
}

export default async function DeskActivity() {
  const events = await recentEvents(120).catch(() => []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">Activity</h1>
        <p className="mt-2 max-w-[64ch] text-[14px] leading-relaxed text-ink-2">
          Everything changed through the desk. If something on the site looks wrong, the previous
          value is here — put it back the same way it was changed.
        </p>
      </header>

      {events.length === 0 ? (
        <p className="rounded-md border border-line bg-white p-5 text-[13.5px] text-ink-3">
          Nothing has been changed yet.
        </p>
      ) : (
        <div className="overflow-hidden rounded-md border border-line bg-white divide-y divide-line">
          {events.map((e, i) => (
            <article key={e.id ?? `${e.at}-${i}`} className="px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <b className="text-[13.5px] font-semibold">
                  {e.actor} {ACTION_LABEL[e.action] ?? e.action}
                </b>
                <span className="text-[12px] text-ink-3">
                  {new Date(e.at).toLocaleString("en-ZM", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink-3">
                {e.label || e.target}
                {e.label && e.label !== e.target && (
                  <span className="ml-1.5 font-mono text-[11.5px]">{e.target}</span>
                )}
              </p>
              <div className="mt-2 grid gap-1 text-[12.5px] min-[601px]:grid-cols-2">
                <p className="text-ink-3">
                  <span className="font-semibold">Was:</span>{" "}
                  <span className="line-through decoration-ink-3/40">{show(e.action, e.before)}</span>
                </p>
                <p className="text-ink-2">
                  <span className="font-semibold">Now:</span> {show(e.action, e.after)}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
