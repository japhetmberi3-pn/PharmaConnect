import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Assistance } from "./Assistance";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Assistance />
    </Suspense>
  );
}
