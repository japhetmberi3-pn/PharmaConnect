import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { GoogleCallback } from "./GoogleCallback";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <GoogleCallback />
    </Suspense>
  );
}
