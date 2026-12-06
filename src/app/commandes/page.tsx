import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { OrderList } from "./OrderList";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderList />
    </Suspense>
  );
}
