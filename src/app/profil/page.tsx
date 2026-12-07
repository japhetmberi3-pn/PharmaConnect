import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Profile } from "./Profile";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Profile />
    </Suspense>
  );
}
