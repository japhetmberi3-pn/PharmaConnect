import type { Metadata } from "next";
import { PharmacyDetail } from "./PharmacyDetail";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

/** Réservée aux comptes connectés : la fiche est lue côté navigateur, avec le jeton de l'utilisateur. */
export const metadata: Metadata = { title: "Pharmacie", robots: { index: false, follow: false } };

export default function Page() {
  return <PharmacyDetail />;
}
