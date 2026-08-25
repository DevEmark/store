import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "E-waste recycling",
  description: "Responsible disposal of old electronics with E-MARK Zambia.",
};

export default function EwastePage() {
  return (
    <InfoPage
      eyebrow="Responsibility"
      title="E-waste recycling"
      lead="Old electronics shouldn't end up in a landfill or a drawer. Drop redundant devices at any E-MARK store and we'll route them into responsible recycling — batteries, boards and screens handled properly."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-3">
        Organisations decommissioning equipment at scale can arrange collection, and where data
        security matters we can cover secure wiping as part of the process. Send an enquiry with
        what you need cleared.
      </p>
    </InfoPage>
  );
}
