import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyDetail } from "./PharmacyDetail";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyDetail />
    </Suspense>
  );
}
