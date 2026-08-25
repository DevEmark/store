import type { Metadata } from "next";
import InfoPage, { InfoList } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Device finance",
  description:
    "Flexible payment plans of up to 12 months on phones, laptops, tablets and more at E-MARK Zambia.",
};

/**
 * Device finance, announced on the landing page ("Apply now") and explained
 * here. Deliberately light on specifics: the up-to-12-months claim is the one
 * term the business has actually committed to, so rates, deposits and
 * qualifying criteria are the team's to quote, not this page's to invent.
 */
export default function FinancePage() {
  return (
    <InfoPage
      eyebrow="Device finance"
      title="Technology, made affordable."
      lead="Flexible payment plans for up to 12 months — so the right phone, laptop or tablet doesn't have to wait for the right month."
    >
      <InfoList
        items={[
          [
            "Choose your device",
            "Anything in the store qualifies for a conversation — new phones, computers, tablets, audio and gaming.",
          ],
          [
            "Apply in store or by enquiry",
            "Start at any E-MARK store, or send your details through and the team will take you through the options and what's needed.",
          ],
          [
            "Spread the cost",
            "Agree a plan that fits — monthly payments over a term of up to 12 months, in kwacha.",
          ],
        ]}
      />
      <p className="mt-8 text-[12.5px] leading-relaxed text-ink-4">
        Plans are subject to approval, and terms are confirmed with you in writing before anything
        is signed.
      </p>
    </InfoPage>
  );
}
