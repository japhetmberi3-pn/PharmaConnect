import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { MyActivity } from "./MyActivity";

export const metadata: Metadata = { title: "Historique", robots: { index: false, follow: false } };

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <MyActivity />
    </Suspense>
  );
}
