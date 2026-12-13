import type { Metadata } from "next";
import type { ReactNode } from "react";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

// Espace privé : jamais indexé par les moteurs de recherche.
export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
