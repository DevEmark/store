import type { Metadata } from "next";
import InfoPage, { STORES } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Our stores",
  description: "E-MARK stores in Lusaka and on the Copperbelt — come in and see the range.",
};

export default function StoresPage() {
  return (
    <InfoPage
      eyebrow="Visit us"
      title="Our stores"
      lead="Come in, handle the devices, and talk to someone who knows them. Every store carries genuine stock with a 12-month international warranty."
      cta={false}
    >
      <div className="overflow-hidden rounded-lg border border-line">
        {STORES.map((s, i) => (
          <div key={s.name} className={`px-6 py-5 ${i % 2 === 0 ? "bg-paper-2" : "bg-white"}`}>
            <b className="block text-[15.5px] font-bold">{s.name}</b>
            <div className="mt-0.5 text-[13.5px] text-ink-2">{s.detail}</div>
            <div className="text-[13px] text-ink-3">{s.hours}</div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[13.5px] leading-relaxed text-ink-3">
        Not near a store? We deliver nationwide by courier — usually 1–3 days, same day within
        Lusaka. Delivery is confirmed with you before anything is dispatched.
      </p>
    </InfoPage>
  );
}
