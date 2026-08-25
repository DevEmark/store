import Link from "next/link";
import { getSession } from "@/lib/session";
import { ROLE_COPY, ROLES, can, listStaff } from "@/lib/ops";
import PeopleEditor from "@/components/desk/PeopleEditor";

/**
 * People — who works here and what each of them can touch.
 *
 * The point of this screen is that onboarding a colleague is now typing an
 * email and pressing Add. It used to be editing `OPS_EMAILS` in the Vercel
 * dashboard and redeploying the storefront, which put an engineer in the middle
 * of hiring somebody.
 *
 * There is no invitation email and no separate staff password. Access is
 * attached to the email address: the person signs in at /signin exactly like a
 * customer, with their own password, and the desk appears because their address
 * is on this list. One account per human, one place to add them.
 */

export const dynamic = "force-dynamic";

export default async function DeskPeople() {
  const session = await getSession();
  const [staff, mayManage] = await Promise.all([
    listStaff(),
    can(session?.email, "people"),
  ]);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">People</h1>
        <p className="mt-2 max-w-[66ch] text-[14px] leading-relaxed text-ink-2">
          Everyone who can open the internal tools. Add someone by email and they&apos;re in
          straight away — they sign in at{" "}
          <Link href="/signin" className="font-semibold text-brand hover:underline">
            emarkzm.com/signin
          </Link>{" "}
          with their own password, same as any customer, and the desk appears for them. No invite to
          wait for, nothing to deploy.
        </p>
      </header>

      <section className="overflow-hidden rounded-md border border-line bg-white">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-bold tracking-[-0.02em]">What each role can do</h2>
        </div>
        <dl className="divide-y divide-line">
          {ROLES.map((r) => (
            <div key={r} className="flex flex-wrap gap-x-5 gap-y-1 px-5 py-3">
              <dt className="w-[110px] shrink-0 text-[13.5px] font-bold">{ROLE_COPY[r].label}</dt>
              <dd className="flex-1 text-[13px] leading-relaxed text-ink-3">{ROLE_COPY[r].blurb}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PeopleEditor staff={staff} me={session?.email ?? ""} mayManage={mayManage} />
    </div>
  );
}
