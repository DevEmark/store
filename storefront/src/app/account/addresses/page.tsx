import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountNav from "@/components/AccountNav";
import AddressBook from "@/components/AddressBook";
import { listAddresses } from "@/lib/customer";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Addresses" };

export default async function AddressesPage() {
  const session = await getSession();
  if (!session) redirect("/signin");
  const addresses = await listAddresses(session.email);

  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <span className="label text-cyan">Addresses</span>
      <h1 className="mt-2 text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em]">
        Where we deliver
      </h1>
      <p className="mt-2 mb-8 max-w-[52ch] text-[14px] text-ink-3">
        Save the places you actually get things sent, and checkout stops asking you to type them
        out.
      </p>
      <AccountNav active="/account/addresses" />
      <AddressBook initial={addresses} />
    </div>
  );
}
