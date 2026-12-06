import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { Messages } from "./Messages";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Messages />
    </Suspense>
  );
}
