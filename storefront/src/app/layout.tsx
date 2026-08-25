import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Assistant from "@/components/Assistant";
import PageTransition from "@/components/PageTransition";
import { AnalyticsIdentity } from "@/components/Analytics";
import { CartProvider } from "@/components/cart";
import { SavedProvider } from "@/components/saved";
import { toCartProduct } from "@/lib/catalog";
import { allProducts } from "@/lib/catalog-db";
import { currentTier, getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: {
    default: "E-MARK — Zambia's technology company",
    template: "%s · E-MARK",
  },
  description:
    "Genuine phones, computers, consoles and enterprise tech — trade pricing for Zambian business, delivered nationwide. Prices in kwacha.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [session, tier, products] = await Promise.all([getSession(), currentTier(), allProducts()]);
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {/* Amplitude itself is initialised in src/instrumentation-client.ts;
            this only tells it who is browsing. */}
        <AnalyticsIdentity
          email={session?.email ?? null}
          business={session?.business ?? null}
          tier={tier}
        />
        <CartProvider tier={tier} catalog={products.map(toCartProduct)}>
          <SavedProvider signedIn={Boolean(session)}>
            {/* Nav and Footer sit outside <PageTransition> on purpose: the
                chrome is the reader's fixed frame while the page moves inside
                it. The view-transition names are what actually pin them — see
                the `site-header` / `site-footer` rules in globals.css. */}
            <Nav signedInAs={session ? session.business || session.email : null} />
            <main className="flex-1">
              <PageTransition>{children}</PageTransition>
            </main>
            <div style={{ viewTransitionName: "site-footer" }}>
              <Footer />
            </div>
            {/* No key, no launcher — better absent than present and broken. */}
            {Boolean(process.env.ANTHROPIC_API_KEY) && <Assistant />}
          </SavedProvider>
        </CartProvider>
      </body>
    </html>
  );
}
