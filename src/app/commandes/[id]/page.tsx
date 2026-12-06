import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { OrderDetail } from "./OrderDetail";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderDetail />
    </Suspense>
  );
}
