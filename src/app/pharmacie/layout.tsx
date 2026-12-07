import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyShell } from "./PharmacyShell";

// Espace pharmacien : jamais indexé.
export const metadata: Metadata = { title: "Espace pharmacie", robots: { index: false, follow: false } };

// Espace privé : le contenu n'est rendu qu'une fois la session pharmacien connue
// (dans le navigateur), donc il ne peut pas être validé comme « navigation instantanée ».
export const instant = false;

export default function PharmacyLayout({ children }: LayoutProps<"/pharmacie">) {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyShell>{children}</PharmacyShell>
    </Suspense>
  );
}
