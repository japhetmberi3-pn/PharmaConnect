import { cacheLife } from "next/cache";

/*
 * Données lues côté serveur pour les pages ouvertes aux visiteurs (pages légales, FAQ).
 * Le catalogue et les pharmacies sont réservés aux comptes connectés : lus dans le navigateur.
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

/** Texte court pour <meta name="description"> (≈ 155 caractères, sans couper un mot). */
export function clip(text: string, max = 155) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(" ", max - 1)).replace(/[,;:.\s]+$/, "") + "…";
}
