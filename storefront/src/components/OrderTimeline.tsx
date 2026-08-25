import { track } from "@/lib/tracking";
import type { OrderRecord } from "@/lib/store";

/**
 * Where the box is.
 *
 * Shows the stage the order is actually recorded at — no estimated dates, no
 * inferred progress. Until ops moves an order on (Books, phase 2) most orders
 * will sit at "placed", and this says so rather than animating a lie.
 */
export default function OrderTimeline({ order }: { order: OrderRecord }) {
  const { steps, ended } = track(order);

  if (ended) {
    return (
      <div className="rounded-lg border border-line bg-paper-2 px-5 py-6 text-center">
        <b className="text-[15px] font-extrabold">{ended.label}</b>
        <p className="mt-1 text-[13.5px] text-ink-3">{ended.blurb}</p>
      </div>
    );
  }

  return (
    <ol className="overflow-hidden rounded-lg border border-line bg-white">
      {steps.map((s, i) => {
        const done = s.state === "done";
        const now = s.state === "current";
        return (
          <li
            key={s.key}
            className={`relative flex gap-4 px-5 py-4 ${i > 0 ? "border-t border-line" : ""} ${
              now ? "bg-brand-wash" : ""
            }`}
          >
            {/* the rail */}
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={`absolute top-[38px] left-[31px] h-[calc(100%-22px)] w-[2px] ${
                  done ? "bg-brand" : "bg-line"
                }`}
              />
            )}
            <span
              className={`relative z-10 grid h-[26px] w-[26px] flex-none place-items-center rounded-full text-white ${
                done ? "bg-brand" : now ? "bg-brand" : "border border-line bg-white"
              }`}
            >
              {done ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              ) : now ? (
                <span className="h-2 w-2 rounded-full bg-white" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-line" />
              )}
            </span>
            <span className="min-w-0">
              <b className={`block text-[14px] font-bold ${now || done ? "text-ink" : "text-ink-4"}`}>
                {s.label}
                {now && (
                  <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold tracking-[0.05em] text-white uppercase">
                    Now
                  </span>
                )}
              </b>
              <span className={`text-[12.5px] ${now || done ? "text-ink-3" : "text-ink-4"}`}>
                {s.blurb}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
