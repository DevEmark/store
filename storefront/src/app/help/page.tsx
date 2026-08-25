import type { Metadata } from "next";
import InfoPage, { InfoList } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Help & support",
  description: "Delivery, warranty, payment and trade accounts at E-MARK Zambia.",
};

export default function HelpPage() {
  return (
    <InfoPage
      eyebrow="Support"
      title="Help & support"
      lead="The short answers. For anything specific to your order or account, send an enquiry and a person will pick it up."
    >
      <InfoList
        items={[
          ["Delivery", "Same-day within Lusaka where stock allows, 1–3 days nationwide by courier. We confirm delivery with you before dispatch."],
          ["Payment", "Mobile money (MTN, Airtel, Zamtel), bank transfer, and card. Business accounts can request terms at checkout instead of paying up front."],
          ["Warranty", "Devices carry a 12-month international warranty through E-MARK. Bring the device and your receipt to any store to start a claim."],
          ["Business accounts", "Sign in with your business email to see your business pricing. For fleet or enterprise volumes, use Request best price and we'll quote you by hand. (Looking to put an old device towards a new one? That's Trade-in.)"],
          ["Quotes", "Build a basket and hit Request best price. Quotes are typically back within 24 hours, and the receipt is kept on both sides."],
        ]}
      />
    </InfoPage>
  );
}
