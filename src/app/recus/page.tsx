import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ReceiptsPage } from "./ReceiptsPage";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ReceiptsPage />
    </Suspense>
  );
}
