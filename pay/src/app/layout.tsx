import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "E-MARK Pay — take the money, the books do themselves",
    template: "%s · E-MARK Pay",
  },
  description:
    "Mobile money, card and cash on one screen, in one total. Every sale lands in E-MARK Books as it happens.",
  /**
   * Not indexed while the product is pre-launch — a search result for a shop
   * that cannot yet sign up is worse than no result.
   */
  robots: { index: false, follow: false },
};

/**
 * Nothing but the page itself.
 *
 * The two halves of Pay want different chrome — the product page wants a
 * masthead and a footer, the counter wants a rail and neither — so each route
 * group brings its own. See `(site)/layout` and `(counter)/layout`.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-paper">{children}</body>
    </html>
  );
}
