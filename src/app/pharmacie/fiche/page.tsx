import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyLocation } from "./PharmacyLocation";

// Rendu sous la mise en page privée de l'espace pharmacie (voir layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyLocation />
    </Suspense>
  );
}
