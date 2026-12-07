"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, Search } from "lucide-react";
import { BRAZZAVILLE } from "@/lib/geo";
import { MAP_ID, useGoogleMaps, type GLatLng, type GMap, type GMarker, type LatLngLiteral } from "@/lib/gmaps";
import { MapStatus } from "./MapStatus";

const round = (v: number) => Math.round(v * 1e7) / 1e7;

/**
 * Choix de la position de la pharmacie : clic sur la carte, repère à faire glisser,
 * « Ma position » (GPS du téléphone, idéal depuis la pharmacie) ou recherche de l'adresse.
 */
export function LocationPicker({ value, onChange, address }: { value: LatLngLiteral | null; onChange: (v: LatLngLiteral) => void; address?: string | null }) {
  const state = useGoogleMaps();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<GMap | null>(null);
  const marker = useRef<GMarker | null>(null);
  const change = useRef(onChange);
  const [query, setQuery] = useState(address ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    change.current = onChange;
  });

  // Création de la carte (une fois).
  useEffect(() => {
    if (state.status !== "ready" || !el.current || map.current) return;
    const g = state.google.maps;
    const m = new g.Map(el.current, { center: value ?? BRAZZAVILLE, zoom: value ? 17 : 13, mapId: MAP_ID, streetViewControl: false, mapTypeControl: true, clickableIcons: false });
    const mk = new g.marker.AdvancedMarkerElement({ map: value ? m : null, position: value, gmpDraggable: true, title: "Votre pharmacie" });
    mk.addListener("dragend", () => {
      const p = mk.position;
      if (!p) return;
      // Selon la version de l'API : objet LatLng (méthodes) ou littéral { lat, lng }.
      const lit = typeof p.lat === "function" ? { lat: (p as GLatLng).lat(), lng: (p as GLatLng).lng() } : (p as LatLngLiteral);
      change.current({ lat: round(lit.lat), lng: round(lit.lng) });
    });
    m.addListener("click", (e) => {
      if (e.latLng) change.current({ lat: round(e.latLng.lat()), lng: round(e.latLng.lng()) });
    });
    map.current = m;
    marker.current = mk;
  }, [state, value]);

  // Le repère suit la valeur (clic, GPS, recherche).
  useEffect(() => {
    if (!marker.current || !map.current || !value) return;
    marker.current.position = value;
    marker.current.map = map.current;
  }, [value]);

  const moveTo = (p: LatLngLiteral, zoom = 17) => {
    onChange({ lat: round(p.lat), lng: round(p.lng) });
    map.current?.panTo(p);
    map.current?.setZoom(zoom);
  };

  const locate = () => {
    if (!navigator.geolocation) return setMessage("Votre appareil ne permet pas la géolocalisation.");
    setBusy(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        moveTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setMessage(`Position GPS trouvée (précision ≈ ${Math.round(pos.coords.accuracy)} m). Ajustez le repère si besoin.`);
      },
      () => {
        setBusy(false);
        setMessage("Position refusée ou indisponible. Autorisez la localisation, ou placez le repère à la main.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state.status !== "ready" || !query.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const { results } = await new state.google.maps.Geocoder().geocode({ address: query, region: "cg", componentRestrictions: { country: "CG" } });
      if (!results.length) throw new Error();
      const loc = results[0].geometry.location;
      moveTo({ lat: loc.lat(), lng: loc.lng() }, 16);
      setMessage(`Trouvé : ${results[0].formatted_address}. Vérifiez et faites glisser le repère sur l’entrée exacte.`);
    } catch {
      setMessage("Adresse introuvable. Essayez avec le quartier et la ville, ou placez le repère à la main.");
    } finally {
      setBusy(false);
    }
  };

  if (state.status !== "ready") return <MapStatus state={state} className="h-[380px]" />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form onSubmit={search} className="flex min-w-[240px] flex-1 gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Adresse, quartier, ville" className="input" aria-label="Chercher une adresse" />
          <button type="submit" className="btn btn-secondary shrink-0 px-3" disabled={busy} aria-label="Chercher l’adresse">
            <Search size={16} />
          </button>
        </form>
        <button type="button" onClick={locate} disabled={busy} className="btn btn-secondary">
          <Crosshair size={16} /> Ma position
        </button>
      </div>
      <div ref={el} className="h-[380px] overflow-hidden rounded-[20px]" role="application" aria-label="Carte : cliquez pour placer votre pharmacie" />
      <p className="text-xs text-muted">{message ?? "Cliquez sur la carte ou faites glisser le repère jusqu’à l’entrée de la pharmacie."}</p>
    </div>
  );
}
