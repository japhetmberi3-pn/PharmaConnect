import type { Metadata } from "next";
import type { ReactNode } from "react";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

// Centre d'aide public (contacts, FAQ) ; le suivi des demandes est réservé aux comptes connectés.
export const metadata: Metadata = { title: "Assistance", description: "Contactez le support PharmaConnect : téléphone, WhatsApp, e-mail, questions fréquentes et suivi de vos demandes." };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
