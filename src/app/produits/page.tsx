import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { SITE_URL } from "@/lib/seo";
import { ProductBrowser } from "./ProductBrowser";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = {
  title: "Médicaments : prix et disponibilité en pharmacie",
  description: "Parcourez les médicaments des pharmacies partenaires au Congo-Brazzaville : filtrez par catégorie, prix, ordonnance et disponibilité, puis réservez.",
  alternates: { canonical: SITE_URL + "/produits" },
};

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ProductBrowser />
    </Suspense>
  );
}
