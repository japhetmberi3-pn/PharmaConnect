/**
 * Textes d'origine du site, modifiables dans le back-office (module « Textes du site »).
 * Identiques à mon-backend/app/Services/SiteTexts.php : le site les affiche tout de suite,
 * puis les remplace par les textes modifiés reçus de /site.
 */
export const TEXT_DEFAULTS = {
  "home.badge": "Brazzaville · Pointe-Noire · partout au Congo",
  "home.subtitle": "Trouvez quelle pharmacie l’a en stock, comparez les prix et réservez-le en ligne. Plus besoin de faire le tour des officines.",
  "home.trust1_title": "Pharmacies vérifiées",
  "home.trust1_text": "Chaque officine est contrôlée par PharmaConnect avant d’apparaître.",
  "home.trust2_title": "Prix et stocks à jour",
  "home.trust2_text": "Mis à jour par les pharmacies elles-mêmes, à chaque vente.",
  "home.trust3_title": "Jusqu’à la porte",
  "home.trust3_text": "Distance, horaires d’ouverture et itinéraire pas à pas.",
  "home.how_title": "Comment ça marche",
  "home.step1_title": "Cherchez",
  "home.step1_text": "Tapez le nom du médicament ou de la substance active, ou parcourez les catégories.",
  "home.step2_title": "Comparez",
  "home.step2_text": "Voyez les pharmacies qui l’ont en stock, leurs prix, leurs horaires et leur position.",
  "home.step3_title": "Réservez",
  "home.step3_text": "Réservez en ligne : la pharmacie prépare votre commande, vous la retirez au comptoir.",
  "guest.point1": "Comparez le prix et la disponibilité de vos médicaments",
  "guest.point2": "Trouvez la pharmacie la plus proche, avec l’itinéraire",
  "guest.point3": "Pharmacies vérifiées et référencées par l’équipe PharmaConnect",
  "guest.note": "Espace réservé aux membres : connectez-vous pour continuer.",
  "login.title": "Connexion",
  "login.signup_prompt": "Pas encore de compte ?",
  "login.signup_button": "Créer un compte",
  "login.pharmacist_hint": "Pharmacien : connectez-vous avec les identifiants remis par l’équipe PharmaConnect.",
  "register.title": "Créer un compte",
  "register.subtitle": "Gratuit, pour comparer les prix et réserver vos médicaments.",
  "register.pharmacist_title": "Vous êtes pharmacien ?",
  "register.pharmacist_text": "Les pharmacies sont vérifiées et référencées par l’équipe PharmaConnect, qui vous remet vos identifiants.",
  "assistance.title": "Comment pouvons-nous vous aider ?",
  "assistance.subtitle": "Une commande, votre compte, votre pharmacie ou un paiement : notre équipe vous répond.",
  "menu.cart": "Mon panier",
  "menu.orders": "Mes commandes",
  "footer.about": "Trouvez votre médicament, comparez les prix des pharmacies partenaires et réservez en ligne, partout au Congo-Brazzaville.",
  "footer.badge": "Pharmacies vérifiées par PharmaConnect",
} as const;

export type TextKey = keyof typeof TEXT_DEFAULTS;

/** Texte modifié dans le back-office, sinon texte d'origine. */
export function textFor(key: TextKey, overrides?: Record<string, string> | null): string {
  const v = overrides?.[key];
  return typeof v === "string" && v.trim() !== "" ? v : TEXT_DEFAULTS[key];
}
