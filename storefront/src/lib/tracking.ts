import type { OrderRecord } from "./store";

/**
 * Order tracking — turning `orders.status` into something a shopper can read.
 *
 * A business buyer chases an order by phoning their account manager. A
 * consumer expects the page to tell them. This module is the single reader of
 * the status vocabulary (documented on the column in 0004_consumer.sql).
 *
 * Two rules it will not break:
 *
 *   - It never invents progress. A status of `placed` renders as placed, even
 *     three days later. The dates shown are the ones actually recorded.
 *   - It never dead-ends on a status it does not know. Ops writes these values
 *     from outside this app, so an unrecognised one is shown as in-progress
 *     rather than swallowed.
 */

export type StepState = "done" | "current" | "todo";

export interface Step {
  key: string;
  label: string;
  blurb: string;
  state: StepState;
}

export interface Tracking {
  steps: Step[];
  /** Set when the order ended somewhere other than the happy path. */
  ended?: { label: string; blurb: string };
  /** Plain-language summary of where things stand right now. */
  headline: string;
}

/** Delivery wording differs from collection wording at the last two stages. */
function orderStages(pickup: boolean) {
  return [
    { key: "placed", label: "Order placed", blurb: "We have your order and the reference above." },
    { key: "confirmed", label: "Confirmed", blurb: "Payment and stock confirmed with you." },
    { key: "packed", label: "Packed", blurb: "Checked, boxed and labelled." },
    pickup
      ? { key: "dispatched", label: "Ready to collect", blurb: "Waiting for you at the store." }
      : { key: "dispatched", label: "On the way", blurb: "With the courier, heading to you." },
    pickup
      ? { key: "delivered", label: "Collected", blurb: "Picked up — warranty runs from here." }
      : { key: "delivered", label: "Delivered", blurb: "Handed over — warranty runs from here." },
  ];
}

const QUOTE_STAGES = [
  { key: "quote_requested", label: "Request sent", blurb: "Your list is with the trade desk." },
  { key: "quoted", label: "Price quoted", blurb: "A real person has priced it and replied." },
  { key: "accepted", label: "Accepted", blurb: "Turned into an order for fulfilment." },
];

const ENDINGS: Record<string, { label: string; blurb: string }> = {
  cancelled: { label: "Cancelled", blurb: "This order was cancelled. Nothing is owed." },
  declined: { label: "Closed", blurb: "This quote was closed without an order." },
};

export function track(order: OrderRecord): Tracking {
  const isQuote = order.kind === "quote";
  const stages = isQuote ? QUOTE_STAGES : orderStages(order.customer.delivery === "pickup");
  const status = (order.status || "").toLowerCase();

  const ended = ENDINGS[status];
  if (ended) {
    return {
      ended,
      headline: ended.label,
      steps: stages.map((s) => ({ ...s, state: "todo" as StepState })),
    };
  }

  let at = stages.findIndex((s) => s.key === status);
  // An unknown status means ops moved it somewhere this build has no name for.
  // Showing the first stage as current is honest — it says "under way" without
  // claiming a milestone that may not have happened.
  if (at < 0) at = 0;

  const steps: Step[] = stages.map((s, i) => ({
    ...s,
    state: i < at ? "done" : i === at ? "current" : "todo",
  }));

  const last = at === stages.length - 1;
  return {
    steps,
    headline: last ? stages[at].label : stages[at].label,
  };
}

/** Short status word for order lists — the account page and elsewhere. */
export function statusLabel(order: OrderRecord): string {
  const t = track(order);
  if (t.ended) return t.ended.label;
  const current = t.steps.find((s) => s.state === "current");
  return current?.label ?? order.status;
}
