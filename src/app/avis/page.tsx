import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Reviews } from "./Reviews";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Reviews />
    </Suspense>
  );
}
