import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { FeedbackPage } from "./FeedbackPage";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <FeedbackPage />
    </Suspense>
  );
}
