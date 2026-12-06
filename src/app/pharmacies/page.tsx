import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { PharmacyList } from "./PharmacyList";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <PharmacyList />
    </Suspense>
  );
}
