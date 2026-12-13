import type { MetadataRoute } from "next";

/** PharmaConnect est réservé aux comptes connectés : rien à indexer. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
