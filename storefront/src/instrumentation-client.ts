import * as amplitude from "@amplitude/unified";
import { attachAmplitude } from "@/lib/analytics";

/**
 * Amplitude — the one place it is initialised.
 *
 * Next runs `instrumentation-client` in the browser only, once per page load,
 * after the document is loaded and before React hydrates. That timing is the
 * whole reason this lives here rather than in a component: the SDK is up before
 * the first click is possible, so no first-session event is lost, and there is
 * no render path that could initialise it twice.
 *
 * Nothing in here runs on the server. Nothing else in the app imports the SDK —
 * see src/lib/analytics.ts.
 */

/**
 * The E-MARK project key. Public by design: it identifies where events are
 * sent, it grants nothing. Overridable so a staging deploy can point at a
 * separate project instead of polluting the production one.
 */
const API_KEY = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY || "8cdb916d29bd836c6bb6dd33b266f38f";

/**
 * Routes whose text is masked wholesale in session replay.
 *
 * Session replay masks form inputs everywhere by default, which covers most of
 * it. These are the pages that also *render* a person's details back at them —
 * a delivery address on the order page, a customer's name at the till — where
 * the masking has to cover the text as well, not just the fields. Replays there
 * still show the shape of what happened, which is what a replay is for.
 */
const PRIVATE_ROUTES = [
  "*/checkout*",
  "*/signin*",
  "*/account*",
  "*/order/*",
  "*/trade-in*",
  "*/till*",
  "*/trade-desk*",
  // the internal desk renders customer names, order lines and the whole price
  // list on one screen
  "*/desk*",
];

try {
  amplitude
    .initAll(API_KEY, {
      analytics: {
        // Set NEXT_PUBLIC_AMPLITUDE_DEBUG=1 to print every event to the console
        // and check what is being sent without opening the dashboard. It is
        // genuinely a firehose, so it is opt-in rather than on in development.
        logLevel: process.env.NEXT_PUBLIC_AMPLITUDE_DEBUG === "1" ? 4 : 2,
        // Everything the SDK can capture on its own: page views (including
        // client-side route changes), sessions, marketing attribution, form
        // and element interactions, rage/dead clicks, file downloads, web
        // vitals, and failed network requests.
        autocapture: {
          attribution: {
            // A shopper who comes back from a new campaign starts a new
            // session, so the campaign gets credit for what follows it.
            resetSessionOnNewCampaign: true,
            // Our own pages are not a traffic source. Without this, an
            // internal navigation can overwrite the referrer that actually
            // brought someone here.
            excludeInternalReferrers: true,
          },
          pageViews: true,
          sessions: true,
          formInteractions: true,
          fileDownloads: true,
          elementInteractions: true,
          frustrationInteractions: true,
          webVitals: true,
          networkTracking: true,
        },
      },
      sessionReplay: {
        /**
         * Record every session — but read this before believing it.
         *
         * Amplitude fetches a sampling config per project from
         * sr-client-cfg.amplitude.com, and where that config sets a rate it
         * *overwrites* this one (config/joined-config.js: `config.sampleRate =
         * samplingConfig.sample_rate`). This value only applies when the
         * project has no sampling config of its own.
         *
         * So if replays are missing, the number to change is in the Amplitude
         * dashboard under Session Replay, not here.
         */
        sampleRate: 1,
        privacyConfig: {
          urlMaskLevels: PRIVATE_ROUTES.map((match) => ({ match, maskLevel: "conservative" as const })),
        },
      },
    })
    .then(() => attachAmplitude(amplitude))
    .catch(() => {
      // Blocked, offline, or a bad key. The store does not care.
    });
} catch {
  // Same: analytics must never be the reason a page fails to start.
}
