import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ReceiptsPage } from "./ReceiptsPage";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ReceiptsPage />
    </Suspense>
  );
}
