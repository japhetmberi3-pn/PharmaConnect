import { detail } from "./format";
import type { Pharmacy } from "./types";

export type LatLngLiteral = { lat: number; lng: number };

/** Centre de Brazzaville, vue par défaut des cartes. */
export const BRAZZAVILLE: LatLngLiteral = { lat: -4.2634, lng: 15.2429 };

export function positionOf(p: Pick<Pharmacy, "latitude" | "longitude">): LatLngLiteral | null {
  return p.latitude != null && p.longitude != null ? { lat: Number(p.latitude), lng: Number(p.longitude) } : null;
}

/** Itinéraire Google Maps (application sur téléphone) ; à défaut de position, l'adresse écrite. */
export function directionsUrl(p: Pick<Pharmacy, "latitude" | "longitude" | "description" | "name">) {
  const pos = positionOf(p);
  const destination = pos ? `${pos.lat},${pos.lng}` : `${p.name}, ${detail(p.description, "Adresse") ?? ""}, Congo`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function formatDistance(km: number | null | undefined) {
  if (km == null) return null;
  return km < 1 ? `${Math.round(km * 1000 / 10) * 10} m` : `${km.toLocaleString("fr-FR", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}
