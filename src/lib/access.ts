import { safeNext } from "./links";

/**
 * Pages ouvertes aux visiteurs non connectés. Tout le reste de PharmaConnect
 * (accueil, médicaments, pharmacies, assistance…) exige un compte connecté.
 */
const GUEST_PREFIXES = ["/connexion", "/inscription", "/mot-de-passe", "/auth/", "/pages/", "/hors-ligne"];

export function isGuestPath(path: string): boolean {
  return GUEST_PREFIXES.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(p + "/")));
}

/** Adresse de connexion qui ramène ensuite à la page demandée (jamais vers un autre site). */
export function loginRedirect(path: string, search = ""): string {
  const target = path + (search.startsWith("?") ? search : search ? `?${search}` : "");
  if (path === "/" || !safeNext(target, "http://pharmaconnect.local")) return "/connexion";
  return `/connexion?next=${encodeURIComponent(target)}`;
}
