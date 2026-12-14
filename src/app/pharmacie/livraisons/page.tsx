import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ShopDeliveries } from "./ShopDeliveries";

export const metadata: Metadata = { title: "Livraisons", robots: { index: false, follow: false } };

// Rendu sous la mise en page privée de l'espace pharmacie (voir layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ShopDeliveries />
    </Suspense>
  );
}
