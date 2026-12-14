import type { Metadata } from "next";
import { OfflinePage } from "@/components/Offline";

export const metadata: Metadata = { title: "Hors connexion", robots: { index: false } };

/** Page servie par le service worker quand une page demandée n'est pas disponible sans réseau. */
export default function Page() {
  return (
    <div className="px-4 py-10">
      <OfflinePage />
    </div>
  );
}
