/*
 * URL publiques lisibles : /produits/12-doliprane-1000, /pharmacies/3-pharmacie-du-plateau.
 * Seul le numéro en tête compte : un ancien lien /produits/12 fonctionne toujours,
 * et la balise canonique pointe vers l'adresse complète.
 */

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const withSlug = (id: number | string, name?: string | null) => {
  const s = name ? slugify(name) : "";
  return s ? `${id}-${s}` : String(id);
};

export const productHref = (p: { id: number | string; name?: string | null }) => `/produits/${withSlug(p.id, p.name)}`;
export const pharmacyHref = (p: { id: number | string; name?: string | null }) => `/pharmacies/${withSlug(p.id, p.name)}`;

/** Numéro extrait de « 12-doliprane-1000 » (null si l'adresse ne commence pas par un nombre). */
export function idFromParam(param: string | undefined | null): number | null {
  const m = /^(\d+)(?:-|$)/.exec(param ?? "");
  return m ? Number(m[1]) : null;
}
