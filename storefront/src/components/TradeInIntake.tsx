"use client";

import { useState } from "react";
import TradeInFlow from "./TradeInFlow";
import TradeInAssistant from "./TradeInAssistant";

/**
 * Which way someone starts a trade-in.
 *
 * The page used to pick for them: if ANTHROPIC_API_KEY was set it rendered the
 * photo assistant and the form did not exist, and in production the key is
 * always set — so the form had effectively been switched off. Njavwa,
 * 2026-08-05: "Trade In Page to be active with fields to fill in."
 *
 * So the form leads now, and it is what you get with no JavaScript, no API key
 * and no choice made. The photo route is not gone — it was a deliberate call
 * (Claude grades from photos, a person prices) and it is genuinely faster for
 * someone who does not know their model number.
 *
 * What changed on 2026-08-17 is that it is no longer a *tab*. Two tabs at the
 * top asked a question before the shopper had done anything — pick your intake
 * method — which is not a question they came here to answer. Now the form
 * simply starts, and the photo route is offered inside it at the one moment it
 * actually helps: being asked which model it is. Same two intakes, one fewer
 * decision.
 *
 * Both post to the same place and produce the same kind of record; the
 * difference is only how the device gets described. Neither quotes a figure —
 * see src/lib/tradein.ts for why that is not negotiable.
 */
export default function TradeInIntake({ assisted }: { assisted: boolean }) {
  const [photos, setPhotos] = useState(false);

  if (!assisted) return <TradeInFlow />;

  if (photos) {
    return (
      <div className="rounded-md border border-line bg-white p-5 sm:p-6">
        <button
          onClick={() => setPhotos(false)}
          className="mb-5 text-[14px] font-semibold text-ink-3 transition-colors hover:text-ink"
        >
          ← Fill in the details instead
        </button>
        <TradeInAssistant />
      </div>
    );
  }

  return <TradeInFlow onSendPhotos={() => setPhotos(true)} />;
}
