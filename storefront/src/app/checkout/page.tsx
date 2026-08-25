import { Suspense } from "react";
import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import { listAddresses } from "@/lib/customer";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = { title: "Checkout" };

/**
 * Server shell. Checkout used to be a client component that asked every
 * shopper to type their name, email, phone and address — including the ones
 * who had already told us all four. The session and address book are resolved
 * here and handed down, so a returning customer picks a saved address instead
 * of retyping it.
 */
export default async function CheckoutPage() {
  const session = await getSession();
  const addresses = session ? await listAddresses(session.email) : [];

  return (
    <Suspense>
      <CheckoutForm
        signedInEmail={session?.email ?? null}
        business={session?.business ?? null}
        addresses={addresses}
      />
    </Suspense>
  );
}
