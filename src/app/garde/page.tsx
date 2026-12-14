import type { Metadata } from "next";
import { DutyPage } from "./DutyPage";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Pharmacies de garde" };

export default function Page() {
  return <DutyPage />;
}
