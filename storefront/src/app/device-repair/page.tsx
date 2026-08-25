import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Device repair",
  description: "Screen, battery and board-level device repair at E-MARK Zambia.",
};

export default function DeviceRepairPage() {
  return (
    <InfoPage
      eyebrow="Service"
      title="Device repair"
      lead="Screens, batteries, charging ports and board-level work — on phones, tablets and laptops, whether you bought them from us or not. Bring the device to any E-MARK store for a diagnosis and a quote before any work starts."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-3">
        Business customers with device fleets can arrange collection and a standing repair
        agreement — send an enquiry and the team will set it up.
      </p>
    </InfoPage>
  );
}
