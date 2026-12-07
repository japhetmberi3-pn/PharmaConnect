import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ProductBrowser } from "./ProductBrowser";

export const metadata = { title: "Médicaments · PharmaConnect" };

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ProductBrowser />
    </Suspense>
  );
}
