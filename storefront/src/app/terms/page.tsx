import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Terms of use for the E-MARK Zambia store.",
};

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms of use"
      lead="E-MARK's full terms of sale and terms of use are issued by the company and are being published to this new store."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-3">
        Until they appear here, request a copy from any E-MARK store or through the enquiry form
        and the current terms will be sent to you in full. Every order and quote issued through
        this store is confirmed in writing with the applicable terms attached.
      </p>
    </InfoPage>
  );
}
