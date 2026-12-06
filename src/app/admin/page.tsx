import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { AdminHome } from "./AdminHome";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <AdminHome />
    </Suspense>
  );
}
