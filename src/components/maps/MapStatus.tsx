import { MapPinOff } from "lucide-react";
import type { MapsState } from "@/lib/gmaps";

/** Ce qui s'affiche à la place de la carte : chargement, clé absente, clé refusée. */
export function MapStatus({ state, className = "" }: { state: MapsState; className?: string }) {
  if (state.status === "ready") return null;
  if (state.status === "loading") return <div className={`animate-pulse rounded-[20px] bg-black/[0.05] ${className}`} aria-label="Chargement de la carte" />;
  return (
    <div className={`grid place-items-center rounded-[20px] border border-dashed border-line bg-white p-6 text-center text-sm text-muted ${className}`}>
      <div>
        <MapPinOff className="mx-auto mb-2" size={22} />
        {state.status === "missing-key" ? "Carte indisponible : la clé Google Maps n’est pas encore configurée." : "Google Maps n’a pas pu être chargé (connexion ou clé refusée)."}
      </div>
    </div>
  );
}
