import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "E-Journal",
  description: "News, launches and technology writing from E-MARK Zambia.",
};

export default function EJournalPage() {
  return (
    <InfoPage
      eyebrow="E-Journal"
      title="News from E-MARK"
      lead="Launches, arrivals, events and the occasional opinion about where technology is going in Zambia."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-3">
        The journal is being moved across to the new store and articles will appear here shortly.
        In the meantime, new arrivals show up first on the shop, and E-MARK posts regularly on
        social.
      </p>
    </InfoPage>
  );
}
