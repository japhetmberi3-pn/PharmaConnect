import { cacheLife } from "next/cache";
import { parseDetails } from "./format";
import { splitCategory } from "./categories";
import { pharmacyHref, productHref } from "./links";
import type { Medicine, Pharmacy } from "./types";

/*
 * Référencement : données lues côté serveur (titres, descriptions, Open Graph,
 * données structurées), pour que les robots les trouvent sans exécuter le JavaScript.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
export const SITE_NAME = "PharmaConnect";
export const SITE_DESCRIPTION =
  "Trouvez un médicament au Congo-Brazzaville : comparez les prix des pharmacies agréées, vérifiez la disponibilité et réservez en ligne.";

// Côté serveur, l'API peut avoir une adresse interne différente de celle du navigateur.
const API = (process.env.API_URL_INTERNAL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8001/api").replace(/\/$/, "");

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API}${path}`, { headers: { Accept: "application/json", "X-App": "pharmaconnect" } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null; // backend indisponible : métadonnées par défaut plutôt qu'une page en erreur
  }
}

export async function getProduct(id: number) {
  "use cache";
  cacheLife("minutes");
  return get<Medicine>(`/products/${id}`);
}

export async function getPharmacy(id: number) {
  "use cache";
  cacheLife("minutes");
  return get<Pharmacy>(`/shops/${id}`);
}

export async function getPage(slug: string) {
  "use cache";
  cacheLife("minutes");
  return get<{ slug: string; title: string; body: string | null; updated_at: string }>(`/pages/${encodeURIComponent(slug)}`);
}

export async function getSiteContent() {
  "use cache";
  cacheLife("minutes");
  return get<{ pages: { slug: string; title: string }[]; faq: { slug: string; title: string; body: string | null }[] }>("/site");
}

export async function getSitemapEntries() {
  "use cache";
  cacheLife("hours");
  return get<{ products: { id: number; name: string; updated_at: string }[]; pharmacies: { id: number; name: string; updated_at: string }[] }>("/seo/sitemap");
}

/** Texte court pour <meta name="description"> (≈ 155 caractères, sans couper un mot). */
export function clip(text: string, max = 155) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(" ", max - 1)).replace(/[,;:.\s]+$/, "") + "…";
}

const price = (v: number | string) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(v)).replace(/ /g, " ")} FCFA`;

export function productSeo(m: Medicine) {
  const shop = m.shop?.name;
  const strength = [m.dosage, m.form].filter(Boolean).join(", ");
  const title = [m.name, strength].filter(Boolean).join(" — ");
  const text = splitCategory(m.description).text;
  const availability = m.stock > 0 ? "disponible" : "en rupture";
  const description = clip(
    [`${m.name}${m.dci ? ` (${m.dci})` : ""} à ${price(m.price)}${shop ? ` chez ${shop}` : ""}, ${availability}.`, m.prescription_required ? "Sur ordonnance." : null, text, "Réservez en ligne sur PharmaConnect."]
      .filter(Boolean)
      .join(" "),
  );
  return { title, description, url: `${SITE_URL}${productHref(m)}` };
}

export function pharmacySeo(p: Pharmacy) {
  const { fields, text } = parseDetails(p.description);
  const get = (k: string) => fields.find(([key]) => key.toLowerCase() === k)?.[1];
  const address = get("adresse");
  const count = p.products?.length ?? 0;
  const description = clip(
    [`${p.name}${address ? `, ${address}` : ""}.`, get("horaires") ? `Horaires : ${get("horaires")}.` : null, `${count} médicament${count > 1 ? "s" : ""} avec prix et disponibilité.`, text]
      .filter(Boolean)
      .join(" "),
  );
  return { title: p.name, description, url: `${SITE_URL}${pharmacyHref(p)}`, address, phone: get("téléphone") ?? get("telephone"), hours: get("horaires"), text };
}

/* ---------- Données structurées (schema.org, JSON-LD) ---------- */

export function productJsonLd(m: Medicine) {
  const seo = productSeo(m);
  const gtin = m.barcode && /^\d{8}$|^\d{12,14}$/.test(m.barcode) ? m.barcode : undefined;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: m.name,
      description: seo.description,
      url: seo.url,
      sku: String(m.id),
      ...(m.image_url ? { image: m.image_url } : {}),
      ...(gtin ? { gtin } : {}),
      ...(m.laboratory ? { brand: { "@type": "Brand", name: m.laboratory } } : {}),
      ...(m.dci ? { additionalProperty: [{ "@type": "PropertyValue", name: "DCI", value: m.dci }, ...(m.dosage ? [{ "@type": "PropertyValue", name: "Dosage", value: m.dosage }] : [])] } : {}),
      offers: {
        "@type": "Offer",
        url: seo.url,
        price: Number(m.price),
        priceCurrency: "XAF",
        availability: m.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        ...(m.shop ? { seller: { "@type": "Pharmacy", name: m.shop.name, url: `${SITE_URL}${pharmacyHref(m.shop)}` } } : {}),
      },
    },
    breadcrumbs([["Médicaments", "/produits"], [m.name, productHref(m)]]),
  ];
}

export function pharmacyJsonLd(p: Pharmacy) {
  const seo = pharmacySeo(p);
  const parts = seo.address?.split(",").map((s) => s.trim()) ?? [];
  return [
    {
      "@context": "https://schema.org",
      "@type": "Pharmacy",
      name: p.name,
      url: seo.url,
      description: seo.description,
      ...(seo.phone ? { telephone: seo.phone } : {}),
      ...(p.certified_at ? { award: "Pharmacie certifiée PharmaConnect" } : {}),
      ...(p.latitude != null && p.longitude != null ? { geo: { "@type": "GeoCoordinates", latitude: Number(p.latitude), longitude: Number(p.longitude) }, hasMap: `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}` } : {}),
      address: {
        "@type": "PostalAddress",
        ...(seo.address ? { streetAddress: parts.length > 1 ? parts.slice(0, -1).join(", ") : seo.address } : {}),
        ...(parts.length > 1 ? { addressLocality: parts[parts.length - 1] } : {}),
        addressCountry: "CG",
      },
    },
    breadcrumbs([["Pharmacies", "/pharmacies"], [p.name, pharmacyHref(p)]]),
  ];
}

export function breadcrumbs(items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Accueil", "/"] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
  };
}

export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "fr",
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/recherche?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon`,
      parentOrganization: { "@type": "Organization", name: "MUZAYA" },
      areaServed: { "@type": "Country", name: "République du Congo" },
    },
  ];
}
