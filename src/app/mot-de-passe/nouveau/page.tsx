import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ResetPassword } from "./ResetPassword";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ResetPassword />
    </Suspense>
  );
}
