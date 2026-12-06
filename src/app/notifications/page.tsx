import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Notifications } from "./Notifications";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Notifications />
    </Suspense>
  );
}
