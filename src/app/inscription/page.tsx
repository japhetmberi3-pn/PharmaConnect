import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = {
  title: "Créer un compte ou inscrire ma pharmacie",
  description: "Inscrivez-vous gratuitement pour réserver vos médicaments, ou inscrivez votre pharmacie pour publier vos prix et vos stocks sur PharmaConnect.",
  alternates: { canonical: SITE_URL + "/inscription" },
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <RegisterForm />
    </Suspense>
  );
}
