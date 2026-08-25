/**
 * Amplitude, from the app's side.
 *
 * The SDK itself is loaded and initialised exactly once, in
 * `src/instrumentation-client.ts`, which Next runs in the browser before React
 * hydrates. Everything else in the app talks to it through this module, never
 * through the package, for three reasons:
 *
 *   - Nothing here imports `@amplitude/unified` at runtime (the only import is
 *     `import type`, which the compiler erases). A server component that pulls
 *     this file in by accident gets a set of no-ops, not a browser SDK
 *     evaluated on the server.
 *   - Event names live in one union type, so a typo is a build error rather
 *     than a second, near-identical event sitting in the dashboard.
 *   - Analytics never breaks the store. Every call is wrapped: if the SDK
 *     failed to load, was blocked by an ad blocker, or throws, the shopper
 *     still checks out.
 *
 * Page views, sessions, referrers, UTM/click-id attribution and element clicks
 * are captured automatically by the SDK — see instrumentation-client.ts. What
 * is tracked here is what autocapture cannot know: the meaning of the click.
 */

type SDK = typeof import("@amplitude/unified");

let sdk: SDK | null = null;

/**
 * Calls made before the SDK finished loading. In practice this is close to
 * empty — instrumentation-client runs before hydration — but a shopper who
 * clicks during a slow load should not lose the event. Capped so a permanently
 * failed load leaks nothing.
 */
const queued: ((s: SDK) => void)[] = [];
const QUEUE_LIMIT = 100;

/** Called once, by instrumentation-client.ts, after `initAll()` resolves. */
export function attachAmplitude(mod: SDK): void {
  sdk = mod;
  for (const run of queued.splice(0)) attempt(() => run(mod));
}

function attempt(fn: () => void): void {
  try {
    fn();
  } catch {
    // An analytics failure is never worth a broken page.
  }
}

function withSdk(fn: (s: SDK) => void): void {
  if (typeof window === "undefined") return; // never on the server
  if (sdk) {
    const ready = sdk;
    attempt(() => fn(ready));
    return;
  }
  if (queued.length < QUEUE_LIMIT) queued.push(fn);
}

/* ── the event vocabulary ─────────────────────────────────────────────────── */

/**
 * Every custom event the storefront sends. Adding one means adding it here
 * first; renaming one means renaming it here, and the compiler finds the call
 * sites. Amplitude's own naming convention — Title Case, object then past-tense
 * verb — so these sort sensibly beside the autocaptured `[Amplitude] …` events.
 */
export type AnalyticsEvent =
  // browsing
  | "Product Viewed"
  | "Product List Viewed"
  | "Search Performed"
  // basket
  | "Product Added to Cart"
  | "Product Removed from Cart"
  | "Cart Quantity Changed"
  | "Cart Viewed"
  | "Product Saved"
  | "Product Unsaved"
  // buying
  | "Checkout Started"
  | "Checkout Failed"
  | "Order Placed"
  | "Quote Requested"
  // trade-in
  | "Trade-in Started"
  | "Trade-in Step Completed"
  | "Trade-in Submitted"
  // the lines without a basket
  | "Enquiry Submitted"
  // account
  | "Sign-in Code Requested"
  | "Signed In"
  | "Signed Out"
  // assistant
  | "Assistant Opened"
  | "Assistant Message Sent"
  | "Assistant Added to Cart"
  | "Assistant Task Clicked"
  | "Assistant Dismissed";

export type Props = Record<string, unknown>;

/** Drops empty values so charts group on "absent", not on "" vs null vs 0. */
function clean(props?: Props): Props | undefined {
  if (!props) return undefined;
  const out: Props = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function track(event: AnalyticsEvent, props?: Props): void {
  withSdk((a) => a.track(event, clean(props)));
}

/* ── identity ─────────────────────────────────────────────────────────────── */

export interface Identity {
  /** The signed-in email, or null when browsing signed out. */
  email: string | null;
  /** Business name on the account, when there is one. */
  business?: string | null;
  /** "retail" or "trade" — which price list this person is being shown. */
  tier: string;
}

/**
 * Ties the events to the person. Called from the root layout, where the server
 * already knows who is signed in, so a returning shopper is identified on the
 * first page load rather than after their next sign-in.
 */
export function identify({ email, business, tier }: Identity): void {
  withSdk((a) => {
    if (email && a.getUserId() !== email) a.setUserId(email);
    const id = new a.Identify().set("tier", tier).set("signed_in", Boolean(email));
    if (business) id.set("business", business);
    a.identify(id);
  });
}

/** Signing out ends the identity — the next events belong to an anonymous device. */
export function resetIdentity(): void {
  withSdk((a) => a.reset());
}

/* ── revenue ──────────────────────────────────────────────────────────────── */

export interface RevenueLine {
  sku: string;
  name: string;
  category?: string;
  brand?: string;
  /** Unit price actually charged, in kwacha. */
  price: number;
  qty: number;
}

/**
 * Sends one revenue event per line, which is what Amplitude's revenue charts
 * expect. Quotes are deliberately excluded at the call site: a quote request is
 * not money, and counting it as money would flatter every funnel it appears in.
 *
 * Amplitude holds revenue in a single currency per project, so the kwacha
 * amount is sent as-is and the currency is stamped on the event for whoever
 * reads it later.
 */
export function trackRevenue(lines: RevenueLine[], order: { orderId: string; method: string; tier: string }): void {
  withSdk((a) => {
    for (const l of lines) {
      const r = new a.Revenue()
        .setProductId(l.sku)
        .setPrice(l.price)
        .setQuantity(l.qty)
        .setRevenueType("purchase")
        .setCurrency("ZMW")
        .setEventProperties({
          order_id: order.orderId,
          payment_method: order.method,
          tier: order.tier,
          product_name: l.name,
          ...(l.category ? { category: l.category } : {}),
          ...(l.brand ? { brand: l.brand } : {}),
        });
      a.revenue(r);
    }
  });
}

/* ── session handles ──────────────────────────────────────────────────────── */

/**
 * The Amplitude session and device ids, for stitching a replay to a support
 * conversation or an order record. Null until the SDK is up.
 */
export function sessionHandles(): { sessionId: number | null; deviceId: string | null } {
  if (!sdk) return { sessionId: null, deviceId: null };
  try {
    return { sessionId: sdk.getSessionId() ?? null, deviceId: sdk.getDeviceId() ?? null };
  } catch {
    return { sessionId: null, deviceId: null };
  }
}
