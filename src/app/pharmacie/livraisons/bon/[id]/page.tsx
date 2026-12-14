import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { DeliverySlip } from "./DeliverySlip";

export const metadata: Metadata = { title: "Bon de livraison", robots: { index: false, follow: false } };

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <DeliverySlip />
    </Suspense>
  );
}
