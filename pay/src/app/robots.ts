import type { MetadataRoute } from "next";

/**
 * Closed to crawlers while Pay is pre-launch on a preview domain. Open this up
 * on the day merchants can actually sign up.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
