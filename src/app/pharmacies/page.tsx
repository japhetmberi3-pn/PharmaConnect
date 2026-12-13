import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyList } from "./PharmacyList";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = {
  title: "Pharmacies partenaires au Congo-Brazzaville",
  description: "Liste des pharmacies partenaires de PharmaConnect : adresse, horaires, téléphone et médicaments disponibles.",
  alternates: { canonical: SITE_URL + "/pharmacies" },
};

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyList />
    </Suspense>
  );
}
