/**
 * How a customer can hand over money, and what the merchant has to do about it.
 *
 * One source for the product page and the demo so the two can never advertise
 * different things. Order matters: this is the order the tender buttons appear
 * in on the app, which is the order Zambian counters actually use.
 */

export type MethodId = "mtn" | "airtel" | "card" | "cash";

export interface Method {
  id: MethodId;
  name: string;
  /** Second line on the tender button — what tapping it will do, in four words. */
  tile: string;
  /** What the merchant tells the customer to do. */
  instruction: string;
  /** One line on the product page. */
  blurb: string;
  /** Tailwind text colour for the tender button. */
  tone: string;
}

export const METHODS: Method[] = [
  {
    id: "mtn",
    name: "MTN Mobile Money",
    tile: "Request to their phone",
    instruction: "Push a request to the customer's phone. They approve with their PIN.",
    blurb:
      "The customer approves on their own handset. Nothing to key in, no number to read out across a counter, no wrong-till mistakes.",
    tone: "text-mango-bright",
  },
  {
    id: "airtel",
    name: "Airtel Money",
    tile: "Request to their phone",
    instruction: "Push a request to the customer's phone. They approve with their PIN.",
    blurb:
      "Same flow, same screen, same receipt. The merchant does not care which wallet the customer walked in with.",
    tone: "text-sale-bright",
  },
  {
    id: "card",
    name: "Card",
    tile: "Tap, chip or swipe",
    instruction: "Tap, insert or swipe on the reader.",
    blurb:
      "Chip, magstripe and contactless. All three still carry real volume here, so the reader takes all three.",
    tone: "text-cyan-bright",
  },
  {
    id: "cash",
    name: "Cash",
    tile: "Notes in the drawer",
    instruction: "Take the notes. The sale is recorded either way.",
    blurb:
      "Most counters still run on notes. Cash is a tender button like any other, so the day's takings are one number instead of two.",
    tone: "text-good-bright",
  },
];

/**
 * What a merchant gets that is not the payment itself. This is the part that
 * makes Pay worth more than a card machine: the sale lands in Books, which is
 * already running the shop.
 */
export const WITH_BOOKS = [
  {
    title: "The sale writes itself",
    body: "Take the payment and the sale, the line items and the stock movement are already in Books. No end-of-day retyping, no till roll to reconcile against a bank statement.",
  },
  {
    title: "Stock goes down as it sells",
    body: "Books knows what left the shelf the moment it is paid for, so what the app says you have is what you have.",
  },
  {
    title: "One number for the day",
    body: "Mobile money, card and cash in the same total. Most merchants here run three ledgers in their head; this is one.",
  },
  {
    title: "Receipts customers keep",
    body: "Printed from the reader or sent to the phone the payment came from. The receipt is what makes a payment trusted, and it costs nothing to send.",
  },
];
