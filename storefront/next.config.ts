import type { NextConfig } from "next";

/**
 * Redirects preserve the URL structure of the previous emarkzm.com so
 * existing links, bookmarks and search results keep working after cutover.
 */
const nextConfig: NextConfig = {
  /**
   * Route changes animate rather than cut. See <PageTransition> for the wrapper
   * and the `::view-transition-*` block in globals.css for the choreography;
   * without this flag React's <ViewTransition> renders its children and nothing
   * else, so the site degrades to the hard swap it had before.
   */
  experimental: {
    viewTransition: true,
  },
  async redirects() {
    return [
      // old category URLs → new category pages
      { source: "/shop/phones", destination: "/category/phones", permanent: true },
      { source: "/shop/computers", destination: "/category/computers", permanent: true },
      { source: "/shop/enterprise", destination: "/category/enterprise", permanent: true },
      { source: "/shop/accessories", destination: "/category/accessories", permanent: true },
      { source: "/shop/electronics", destination: "/category/audio", permanent: true },
      { source: "/shop/lifestyle", destination: "/shop", permanent: true },
      { source: "/shop/all", destination: "/shop", permanent: true },
      { source: "/shop/best-sellers", destination: "/shop", permanent: true },
      // legacy product permalinks carried an opaque id we no longer resolve
      { source: "/product/default", destination: "/shop", permanent: false },
      // account URLs
      { source: "/login", destination: "/signin", permanent: true },
      { source: "/register", destination: "/signin", permanent: true },
      { source: "/my-account", destination: "/account", permanent: true },
      // informational
      { source: "/store-list", destination: "/stores", permanent: true },
      { source: "/faqs", destination: "/help", permanent: true },
    ];
  },
};

export default nextConfig;
