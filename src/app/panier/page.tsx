import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Cart } from "./Cart";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Cart />
    </Suspense>
  );
}
