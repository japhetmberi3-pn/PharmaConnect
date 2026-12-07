"use client";

import { useEffect, useState } from "react";

/*
 * Chargement de l'API JavaScript Google Maps (script officiel, chargé une seule fois et
 * seulement sur les pages qui affichent une carte). Clé : NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
 * à restreindre aux adresses du site dans la console Google Cloud.
 * APIs à activer : Maps JavaScript API et Geocoding API (recherche d'adresse du pharmacien).
 */

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
// Les repères « avancés » exigent un Map ID ; DEMO_MAP_ID est fourni par Google pour démarrer.
export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/* ---------- Types minimaux de l'API utilisée ---------- */

export type LatLngLiteral = { lat: number; lng: number };
export interface GLatLng { lat(): number; lng(): number }
export interface GListener { remove(): void }
export interface GBounds { extend(p: LatLngLiteral): GBounds }
export interface GMap {
  panTo(p: LatLngLiteral): void;
  setZoom(z: number): void;
  getZoom(): number | undefined;
  fitBounds(b: GBounds, padding?: number): void;
  addListener(event: string, fn: (e: { latLng?: GLatLng | null }) => void): GListener;
}
export interface GMarker {
  position: LatLngLiteral | GLatLng | null;
  map: GMap | null;
  gmpDraggable?: boolean;
  title?: string;
  addListener(event: string, fn: () => void): GListener;
}
export interface GInfoWindow { setContent(c: string | HTMLElement): void; open(o: { map: GMap; anchor: GMarker }): void; close(): void }
export interface GGeocoder {
  geocode(r: { address: string; region?: string; componentRestrictions?: { country: string } }): Promise<{ results: { geometry: { location: GLatLng }; formatted_address: string }[] }>;
}
export interface GoogleMaps {
  maps: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMap;
    LatLngBounds: new () => GBounds;
    InfoWindow: new (opts?: Record<string, unknown>) => GInfoWindow;
    Geocoder: new () => GGeocoder;
    marker: { AdvancedMarkerElement: new (opts: Record<string, unknown>) => GMarker };
    importLibrary(name: string): Promise<unknown>;
  };
}

declare global {
  interface Window {
    google?: GoogleMaps;
    gm_authFailure?: () => void;
    __pcMapsReady?: () => void;
  }
}

/* ---------- Chargement ---------- */

let loading: Promise<GoogleMaps> | null = null;
const authListeners = new Set<() => void>();

export function loadGoogleMaps(): Promise<GoogleMaps> {
  if (!MAPS_KEY) return Promise.reject(new Error("Clé Google Maps absente"));
  loading ??= new Promise<GoogleMaps>((resolve, reject) => {
    // Clé refusée par Google (invalide, API non activée, site non autorisé).
    window.gm_authFailure = () => authListeners.forEach((l) => l());
    window.__pcMapsReady = async () => {
      const g = window.google!;
      await Promise.all(["maps", "marker", "geocoding"].map((lib) => g.maps.importLibrary(lib)));
      resolve(g);
    };
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&v=weekly&loading=async&language=fr&region=CG&callback=__pcMapsReady`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Google Maps n’a pas pu être chargé"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export type MapsState = { status: "missing-key" | "loading" | "error"; google?: undefined } | { status: "ready"; google: GoogleMaps };

export function useGoogleMaps(): MapsState {
  const [state, setState] = useState<MapsState>({ status: MAPS_KEY ? "loading" : "missing-key" });

  useEffect(() => {
    if (!MAPS_KEY) return;
    let alive = true;
    const fail = () => alive && setState({ status: "error" });
    authListeners.add(fail);
    loadGoogleMaps().then((google) => alive && setState({ status: "ready", google }), fail);
    return () => {
      alive = false;
      authListeners.delete(fail);
    };
  }, []);

  return state;
}
