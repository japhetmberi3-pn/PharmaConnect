import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { CashRegister } from "./CashRegister";

export const metadata: Metadata = { title: "Caisse", robots: { index: false, follow: false } };

// Rendu sous la mise en page privée de l'espace pharmacie (voir layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <CashRegister />
    </Suspense>
  );
}
