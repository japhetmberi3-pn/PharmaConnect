import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ProductDetail } from "./ProductDetail";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ProductDetail />
    </Suspense>
  );
}
