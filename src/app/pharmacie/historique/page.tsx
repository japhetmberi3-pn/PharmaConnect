import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ShopHistory } from "./ShopHistory";

export const metadata: Metadata = { title: "Historique", robots: { index: false, follow: false } };

// Rendu sous la mise en page privée de l'espace pharmacie (voir layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ShopHistory />
    </Suspense>
  );
}
