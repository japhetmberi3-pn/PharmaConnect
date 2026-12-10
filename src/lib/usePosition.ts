"use client";

import { useCallback, useState } from "react";
import type { LatLngLiteral } from "@/lib/geo";

/** Position du visiteur, demandée seulement quand il clique (« Autour de moi », « Le plus proche »). */
export function usePosition() {
  const [position, setPosition] = useState<LatLngLiteral | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Votre appareil ne permet pas la géolocalisation.");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setError("Position refusée ou indisponible : autorisez la localisation dans votre navigateur.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }, []);

  return { position, locating, error, locate };
}
