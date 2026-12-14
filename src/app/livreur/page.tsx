import type { Metadata } from "next";
import { Suspense } from "react";
import { CourierApp } from "./CourierApp";

export const metadata: Metadata = { title: "Espace livreur", robots: { index: false, follow: false } };

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CourierApp />
    </Suspense>
  );
}
