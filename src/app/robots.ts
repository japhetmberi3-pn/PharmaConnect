import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Pages publiques ouvertes aux moteurs ; espaces privés et résultats de recherche exclus. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/auth/", "/avis", "/commandes", "/connexion", "/messages", "/notifications", "/panier", "/pharmacie/", "/pharmacie$", "/profil", "/recus", "/retours", "/recherche"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
