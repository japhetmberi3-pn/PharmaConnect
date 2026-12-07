import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Receipt } from "./Receipt";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Receipt />
    </Suspense>
  );
}
