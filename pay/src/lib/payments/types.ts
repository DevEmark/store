import type { Ngwee } from "@/lib/money";
import type { MethodId } from "@/lib/shop";

/**
 * The contract every payment provider is squeezed into.
 *
 * There is no signed aggregator yet, and the whole point of this file is that
 * there does not have to be one before the rest of the app can be built. MTN,
 * Airtel and whichever aggregator gets picked all do the same three things —
 * push a request, tell us later whether it worked, and let us ask again if we
 * missed the telling. Everything above this line is written against those three
 * verbs, so adopting a provider is writing one driver, not touching the till.
 *
 * Cash has no driver on purpose. Money already in the drawer has nothing to
 * wait for, and giving it a fake pending state would be a lie the cashier has
 * to click through.
 */

export interface CollectRequest {
  /** Our id for the collection. Given to the provider so callbacks can be tied back. */
  intentId: string;
  amount: Ngwee;
  currency: string;
  method: MethodId;
  /** The customer's phone, normalised to 2609XXXXXXXX. */
  msisdn: string;
  /** What the customer sees in the approval prompt. */
  narrative: string;
}

export type CollectResult =
  | {
      ok: true;
      providerRef: string;
      /**
       * Almost always "pending" — the customer has to approve on their handset.
       * A provider that settles inside the request may say so, and the till
       * will skip the waiting screen.
       */
      status: "pending" | "succeeded";
    }
  | { ok: false; message: string };

/** What a callback, or a poll, tells us about a collection we already know of. */
export interface ProviderEvent {
  /** The provider's own id for this notification, for dedupe. Null if it sends none. */
  eventId: string | null;
  providerRef: string;
  status: "succeeded" | "failed" | "expired";
  /** Shown to the cashier, so it has to read like a sentence. */
  failureReason?: string;
  raw: unknown;
}

export type ParsedWebhook =
  | { ok: true; event: ProviderEvent }
  | { ok: false; reason: string; raw: unknown };

export interface PaymentDriver {
  /** Stored on every intent, so a reconciliation query never has to guess. */
  id: string;

  /** Which tenders this driver handles. */
  methods: readonly MethodId[];

  /** Push a request to the customer's phone. */
  collect(req: CollectRequest): Promise<CollectResult>;

  /**
   * Verify and read a callback.
   *
   * Takes the **raw** body, not a parsed object: every provider signs the exact
   * bytes it sent, and `JSON.parse` followed by `JSON.stringify` does not
   * reliably reproduce them. A driver that cannot verify the signature must
   * return `ok: false` — an unverified callback is an instruction from a
   * stranger to write a sale, and it is treated as such.
   */
  parseWebhook(raw: string, headers: Headers): Promise<ParsedWebhook>;

  /**
   * Ask about a collection we have heard nothing about.
   *
   * Callbacks get lost, and a counter in Lusaka with an intermittent connection
   * loses more of them than a test environment ever will. Polling is the
   * backstop that keeps a paid sale from sitting unrecorded.
   */
  poll?(providerRef: string): Promise<ProviderEvent | null>;
}
