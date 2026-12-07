import type { Metadata } from "next";
import type { ReactNode } from "react";

// Espace privé : jamais indexé par les moteurs de recherche.
export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
