import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { SearchResults } from "./SearchResults";

// Pages de résultats : explorées (liens suivis) mais pas indexées, pour éviter les doublons.
export const metadata: Metadata = { title: "Recherche de médicaments", robots: { index: false, follow: true } };

export default function SearchPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <SearchResults />
    </Suspense>
  );
}
