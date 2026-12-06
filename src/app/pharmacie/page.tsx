import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyHome } from "./PharmacyHome";

// Rendu sous la mise en page privée de l'espace pharmacie (voir layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyHome />
    </Suspense>
  );
}
