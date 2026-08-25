"use client";

import { useEffect, useRef } from "react";
import { identify, track, type AnalyticsEvent, type Props } from "@/lib/analytics";

/**
 * The two pieces of analytics glue that server components need.
 *
 * Most events are fired from the component that owns the interaction — the
 * basket, the checkout form, the trade-in flow. But the pages themselves are
 * server components, and a page view with meaning ("which product", "how many
 * results") can only be reported from the browser. These two render nothing;
 * they exist so a server page can hand a fact to the client without becoming a
 * client component itself.
 */

/**
 * Ties events to the signed-in person. Mounted once in the root layout, where
 * the server already knows who this is, so a returning shopper is identified on
 * their first page load rather than after their next sign-in.
 */
export function AnalyticsIdentity({
  email,
  business,
  tier,
}: {
  email: string | null;
  business?: string | null;
  tier: string;
}) {
  useEffect(() => {
    identify({ email, business, tier });
  }, [email, business, tier]);
  return null;
}

/**
 * Fires one event when the page it sits on is shown.
 *
 * Guarded against firing twice for the same payload: React re-runs effects in
 * development, and a double "Product Viewed" would quietly double every
 * view-to-basket rate in the dashboard.
 */
export function TrackView({ event, props }: { event: AnalyticsEvent; props?: Props }) {
  const payload = JSON.stringify(props ?? null);
  const fired = useRef<string | null>(null);

  useEffect(() => {
    const key = `${event}:${payload}`;
    if (fired.current === key) return;
    fired.current = key;
    track(event, payload === "null" ? undefined : (JSON.parse(payload) as Props));
  }, [event, payload]);

  return null;
}
