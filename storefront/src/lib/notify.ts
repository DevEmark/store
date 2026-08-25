import type { OrderRecord } from "./store";
import type { TradeInEnquiry } from "./tradein-store";
import type { Enquiry } from "./enquiry";
import { K } from "./pricing";

/**
 * Sender for everything the store emails.
 *
 * MAIL_FROM must be an address on a domain verified with Resend. The old
 * default was Resend's shared onboarding sender, which is fine for a smoke
 * test and wrong for customers: it is not E-MARK, and mail from it lands in
 * spam. Sending nothing beats sending a sign-in code that never arrives, so a
 * missing MAIL_FROM is a hard error rather than a silent fallback.
 */
function mailFrom(): string {
  const from = process.env.MAIL_FROM;
  if (!from) throw new Error("MAIL_FROM is not set — refusing to send from an unverified sender.");
  return from;
}

/**
 * Ops notification — "order/quote lands, the trade desk knows".
 * Email via Resend when RESEND_API_KEY is set; always logged.
 * WhatsApp Business API can slot in here later (spec C3).
 */
export async function notifyOps(order: OrderRecord): Promise<void> {
  const lines = order.items
    .map((i) => `• ${i.qty} × ${i.name} (${i.variantLabel}) — ${K(i.unitPrice)} each`)
    .join("\n");
  const summary =
    `${order.kind === "quote" ? "QUOTE REQUEST" : "ORDER"} ${order.id}\n` +
    `${order.customer.business ? order.customer.business + " · " : ""}${order.customer.name}\n` +
    `${order.customer.email} · ${order.customer.phone}\n` +
    `${order.customer.delivery === "pickup" ? "Store pickup" : "Delivery: " + (order.customer.address || "—")}\n` +
    `Payment: ${order.paymentMethod}\n\n${lines}\n\nSubtotal: ${K(order.subtotal)}` +
    (order.customer.notes ? `\n\nNotes: ${order.customer.notes}` : "");

  console.log(`[emark ops]\n${summary}`);

  const key = process.env.RESEND_API_KEY;
  const to = process.env.OPS_EMAIL;
  if (!key || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        subject: `${order.kind === "quote" ? "Quote request" : "New order"} ${order.id} — ${K(order.subtotal)}`,
        text: summary,
      }),
    });
  } catch (e) {
    console.error("[emark] ops email failed", e);
  }
}

/**
 * Trade-in enquiry notification. Carries the condition answers verbatim so the
 * desk can price the device from the email, without phoning the customer back
 * to ask the same five questions.
 */
export async function notifyTradeIn(e: TradeInEnquiry): Promise<void> {
  const c = e.condition;
  const spec = [
    e.model && `Model: ${e.model}${e.specsVerified ? " (read off the device)" : " (as stated)"}`,
    e.storage && `Storage: ${e.storage}`,
    typeof e.batteryHealth === "number" && `Battery health: ${e.batteryHealth}%`,
    e.serial && `Serial/IMEI: ${e.serial}`,
    e.ageBand && `Owned for: ${e.ageBand}`,
    // First thing the desk wants to know: if we sold it, the original sale
    // answers half the assessment.
    typeof e.purchasedFromEmark === "boolean" &&
      `Bought from E-MARK: ${e.purchasedFromEmark ? "YES — look up the sale" : "no"}`,
    e.photoCount ? `Photos supplied: ${e.photoCount}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");

  // What they want to move to. This is the sale attached to the trade-in, so it
  // goes in the email rather than waiting to be asked on the phone.
  const wants = [e.wantsModel, e.wantsStorage].filter(Boolean).join(" · ");

  const summary =
    `TRADE-IN ENQUIRY ${e.id}\n` +
    `${e.name}\n${e.email} · ${e.phone}\n\n` +
    (spec ? `${spec}\n\n` : `Device: ${e.family} — ${e.ageBand}\n\n`) +
    `Graded: ${e.grade}\n` +
    `Powers on: ${c.powersOn ? "yes" : "NO"}\n` +
    `Screen intact: ${c.screenIntact ? "yes" : "no"}\n` +
    `Unlocked: ${c.unlocked ? "yes" : "NO"}\n` +
    `Body: ${c.cosmetic}` +
    (wants ? `\n\nWants: ${wants}` : "") +
    (e.observations ? `\n\nSeen in the photos: ${e.observations}` : "") +
    // Put the contradiction where it cannot be skimmed past: the desk finding a
    // crack the customer denied, at the counter, is the worst place to find it.
    (e.disputed ? `\n\n⚠ DISPUTED — ${e.disputed}` : "") +
    (e.notes ? `\n\nNotes: ${e.notes}` : "") +
    `\n\nNo figure was quoted to the customer — see src/lib/tradein.ts.` +
    `\n\nWhen this is settled, record it so the estimate can learn from it:\n` +
    `  POST /api/trade-in/${e.id}/outcome  {"settled": <kwacha>, "grade_on_inspection": "<grade>"}`;

  console.log(`[emark ops]\n${summary}`);

  const key = process.env.RESEND_API_KEY;
  const to = process.env.OPS_EMAIL;
  if (!key || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        subject: `Trade-in ${e.id} — ${e.model || e.family} (${e.grade})`,
        text: summary,
      }),
    });
  } catch (err) {
    console.error("[emark] trade-in email failed", err);
  }
}

/** the subject line and the banner, per kind */
const ENQUIRY_LABEL: Record<Enquiry["kind"], [banner: string, subject: string]> = {
  enterprise: ["ENTERPRISE SOFTWARE", "Enterprise"],
  books: ["BOOKS", "Books"],
  // Not a lead and should not be worked like one: someone is offering the
  // digital inclusion programme money and the site cannot take it yet.
  donate: ["DIGITAL INCLUSION — DONATION OFFER", "Donation offer"],
};

/** Enterprise-software, Books and donation enquiries. */
export async function notifyEnquiry(e: Enquiry): Promise<void> {
  const [banner, subject] = ENQUIRY_LABEL[e.kind];
  const summary =
    `${banner} ENQUIRY ${e.id}\n` +
    `${e.organisation ? e.organisation + " · " : ""}${e.name}\n` +
    `${e.email} · ${e.phone}` +
    (e.message ? `\n\n${e.message}` : "");

  console.log(`[emark ops]\n${summary}`);

  const key = process.env.RESEND_API_KEY;
  const to = process.env.OPS_EMAIL;
  if (!key || !to) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: mailFrom(),
        to: [to],
        subject: `${subject} ${e.id} — ${e.organisation || e.name}`,
        text: summary,
      }),
    });
  } catch (err) {
    console.error("[emark] enquiry email failed", err);
  }
}

/** OTP delivery — Resend when configured; dev fallback returns the code to show in the UI. */
/*
 * Sign-in codes used to be sent from here, via Resend. They now come from
 * Supabase Auth — see ./signin-code. E-MARK already runs on Supabase, so that
 * removed an API key, a paid account and a domain to verify, and moved
 * deliverability into a dashboard we already own.
 *
 * What is left in this file is the mail Supabase cannot send: Auth only ever
 * sends its own templates to the person signing in, so order confirmations and
 * ops alerts still need a general-purpose sender. If RESEND_API_KEY is unset
 * those are logged and skipped — the order is safely in the database and shows
 * on /trade-desk regardless, and /api/health warns about it.
 */
