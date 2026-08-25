import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Careers",
  description: "Work at E-MARK — Zambia's technology company.",
};

export default function CareersPage() {
  return (
    <InfoPage
      eyebrow="Careers"
      title="Work at E-MARK"
      lead="We're building the company that equips Zambian business with technology — retail, trade, enterprise and the software behind it. If that's work you want to do, we'd like to hear from you."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-3">
        There's no live vacancy list on this page yet. Send your CV and a note about the kind of
        role you're after through the enquiry form, or drop it at any store, and it reaches the
        team.
      </p>
    </InfoPage>
  );
}
