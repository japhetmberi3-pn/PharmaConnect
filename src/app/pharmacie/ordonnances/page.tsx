import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyPrescriptions } from "./PharmacyPrescriptions";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyPrescriptions />
    </Suspense>
  );
}
