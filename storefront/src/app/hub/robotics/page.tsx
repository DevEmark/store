import type { Metadata } from "next";
import Image from "next/image";
import EnquiryForm from "@/components/EnquiryForm";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "AI for Good & Robotics for Good Youth Challenge — E-MARK Innovation Hub",
  description:
    "Zambia's national participation in the 2025–2026 Robotics for Good Youth Challenge, part of ITU's AI for Good initiative — more than 800 learners across all ten provinces, and Team Zambia in Geneva.",
};

/**
 * The Robotics for Good Youth Challenge, written up properly.
 *
 * The copy on this page is the CEO's, supplied 2026-08-19, and is reproduced as
 * written — figures, place names and the standing of the team included. DO NOT
 * PARAPHRASE IT. Everything claimed here is a matter of record for the
 * programme; if a number changes, it changes because the programme office says
 * so, not because a page needed a rounder one.
 *
 * It lives here rather than on the landing page because it is an article with
 * its own ask at the end. The landing screen carries the name of the challenge,
 * the years and the photograph, and its button lands here — which is what
 * "Explore the Journey" was always promising and, until now, did not deliver:
 * it pointed at /hub#ai, a four-line summary of the AI programme in general.
 *
 * The partner form runs on the `donate` enquiry channel. That is deliberate and
 * not a shortcut: it is the same programme-support inbox the donate page feeds,
 * and partnership on this challenge is that conversation. Give it its own
 * EnquiryKind the day partnerships need routing somewhere else.
 */
export default function RoboticsChallengePage() {
  return (
    <InfoPage
      eyebrow="2025 – 2026"
      title="AI for Good & Robotics for Good Youth Challenge"
      lead="The Robotics for Good Youth Challenge, part of ITU's AI for Good initiative, brings young people together to use Artificial Intelligence, coding and robotics to solve real-world problems."
      cta={false}
    >
      <Image
        src="/landing/robotics-youth-challenge.webp"
        alt="A young man in an E-MARK tracksuit standing beside a humanoid robot at the AI for Good & Robotics for Good Youth Challenge"
        width={1400}
        height={2099}
        sizes="(max-width: 820px) 100vw, 820px"
        className="mb-10 h-[clamp(260px,44svh,460px)] w-full rounded-lg object-cover object-[50%_28%]"
      />

      <div className="space-y-5 text-[16px] leading-relaxed text-ink-2">
        <p>
          The E-MARK Innovation Hub, with support from strategic partners, led Zambia&apos;s
          national participation in the 2025–2026 Robotics for Good Youth Challenge, part of
          ITU&apos;s AI for Good initiative. The programme gave young people practical exposure to
          Artificial Intelligence, coding and robotics while challenging them to develop solutions
          to real-world problems.
        </p>
        <p>
          Across all ten provinces, the programme reached more than 800 learners through hands-on
          innovation sessions, technical mentorship and access to AI and robotics learning kits.
          Participating teams developed and tested their ideas over several months before coming
          together for the Zambia National Finals, where Team Zambia was selected to represent the
          country at the AI for Good Global Summit and Robotics for Good Youth Challenge in Geneva,
          Switzerland.
        </p>
        <p>
          In Geneva, Team Zambia competed alongside young innovators from around the world,
          progressing through the Challenge and finishing among the finalist teams. The experience
          gave the team international exposure, an opportunity to exchange ideas with other young
          innovators and first-hand access to one of the world&apos;s leading platforms for
          Artificial Intelligence and emerging technologies.
        </p>
        <p>
          The journey also went beyond the competition. Through industry exposure, mentorship and
          partnerships, young participants were able to see how AI and technology are already being
          used to solve practical challenges in sectors such as mining, education and innovation.
        </p>
      </div>

      <h2 className="mt-12 text-[clamp(22px,3vw,30px)] leading-[1.1] font-bold tracking-[-0.03em]">
        Looking Ahead
      </h2>
      <div className="mt-4 space-y-5 text-[16px] leading-relaxed text-ink-2">
        <p>
          The next edition of the Robotics for Good Youth Challenge will focus on health
          emergencies, giving young innovators another opportunity to develop AI and robotics
          solutions around real-world challenges that affect communities.
        </p>
        <p>
          We are building on the success of the 2025–2026 programme by reaching more learners,
          strengthening technical skills, expanding access to AI and robotics, and creating more
          opportunities for young people to participate in national and global innovation
          programmes.
        </p>
      </div>

      <h2 className="mt-12 text-[clamp(22px,3vw,30px)] leading-[1.1] font-bold tracking-[-0.03em]">
        Be Part of the Next Journey
      </h2>
      <p className="mt-4 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">
        Partners play an important role in making these opportunities possible — from supporting
        learning kits and technical training to national activities and Team Zambia&apos;s
        participation on the global stage.
      </p>

      <div className="mt-8">
        <EnquiryForm
          kind="donate"
          accent="acc-brand"
          heading="Become A Partner"
          blurb="Leave your details and the programme team will come back to you with the ways to support the next edition — learning kits, technical training, national activities, or Team Zambia's participation on the global stage."
          placeholder="What you would like to support, and anything we should know — a programme in particular, a budget, a timeline."
          cta="Become A Partner"
        />
      </div>
    </InfoPage>
  );
}
