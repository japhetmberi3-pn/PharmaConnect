import type { Metadata } from "next";
import { ForgotPassword } from "./ForgotPassword";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false, follow: false } };

export default function Page() {
  return <ForgotPassword />;
}
