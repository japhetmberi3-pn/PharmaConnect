import type { MetadataRoute } from "next";
import { pharmacyHref, productHref } from "@/lib/links";
import { getSiteContent, getSitemapEntries, SITE_URL } from "@/lib/seo";

/** Pages publiques : accueil, listes, chaque médicament et chaque pharmacie visible. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, site] = await Promise.all([getSitemapEntries(), getSiteContent()]);
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/produits`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/pharmacies`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/inscription`, changeFrequency: "monthly", priority: 0.4 },
  ];
  return [
    ...fixed,
    ...(site?.faq.length ? [{ url: `${SITE_URL}/faq`, changeFrequency: "monthly" as const, priority: 0.5 }] : []),
    ...(site?.pages ?? []).map((p) => ({ url: `${SITE_URL}/pages/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    ...(data?.pharmacies ?? []).map((p) => ({ url: SITE_URL + pharmacyHref(p), lastModified: p.updated_at, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...(data?.products ?? []).map((p) => ({ url: SITE_URL + productHref(p), lastModified: p.updated_at, changeFrequency: "daily" as const, priority: 0.6 })),
  ];
}
