"use client";

import { useEffect, useRef } from "react";
import { BRAZZAVILLE, positionOf } from "@/lib/geo";
import { detail } from "@/lib/format";
import { MAP_ID, useGoogleMaps, type GInfoWindow, type GMap, type GMarker, type LatLngLiteral } from "@/lib/gmaps";
import { pharmacyHref } from "@/lib/links";
import type { Pharmacy } from "@/lib/types";
import { MapStatus } from "./MapStatus";

/**
 * Carte des pharmacies (une ou plusieurs). Un clic sur un repère ouvre une bulle
 * avec le nom, l'adresse et le lien vers la fiche. `me` : position du visiteur.
 */
export function PharmaciesMap({ pharmacies, me = null, className = "h-[360px]", zoom = 13 }: { pharmacies: Pharmacy[]; me?: LatLngLiteral | null; className?: string; zoom?: number }) {
  const state = useGoogleMaps();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<GMap | null>(null);
  const info = useRef<GInfoWindow | null>(null);

  useEffect(() => {
    if (state.status !== "ready" || !el.current) return;
    const g = state.google.maps;
    const placed = pharmacies.map((p) => ({ p, pos: positionOf(p) })).filter((x): x is { p: Pharmacy; pos: LatLngLiteral } => x.pos !== null);

    map.current ??= new g.Map(el.current, {
      center: placed[0]?.pos ?? me ?? BRAZZAVILLE,
      zoom,
      mapId: MAP_ID,
      gestureHandling: "cooperative",
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true,
      clickableIcons: false,
    });
    info.current ??= new g.InfoWindow();
    const m = map.current;

    const markers: GMarker[] = placed.map(({ p, pos }) => {
      const marker = new g.marker.AdvancedMarkerElement({ map: m, position: pos, title: p.name, gmpClickable: true });
      marker.addListener("click", () => {
        // Contenu construit avec textContent : aucun nom ne peut injecter de HTML.
        const box = document.createElement("div");
        box.style.cssText = "font:14px/1.4 var(--font-poppins),sans-serif;max-width:220px";
        const name = document.createElement("strong");
        name.textContent = p.name;
        const addr = document.createElement("div");
        addr.style.color = "#5d6a66";
        addr.textContent = detail(p.description, "Adresse") ?? "";
        const link = document.createElement("a");
        link.href = pharmacyHref(p);
        link.textContent = "Voir la pharmacie →";
        link.style.cssText = "display:inline-block;margin-top:6px;color:#0b3d36;font-weight:600";
        box.append(name, addr, link);
        info.current!.setContent(box);
        info.current!.open({ map: m, anchor: marker });
      });
      return marker;
    });

    if (me) {
      const dot = document.createElement("div");
      dot.title = "Votre position";
      dot.style.cssText = "width:16px;height:16px;border-radius:50%;background:#1a73e8;border:3px solid #fff;box-shadow:0 0 0 2px rgba(26,115,232,.35)";
      markers.push(new g.marker.AdvancedMarkerElement({ map: m, position: me, content: dot, title: "Votre position" }));
    }

    // Cadrage : toutes les pharmacies (et le visiteur), ou une seule en gros plan.
    const points = [...placed.map((x) => x.pos), ...(me ? [me] : [])];
    if (points.length > 1) {
      const bounds = new g.LatLngBounds();
      points.forEach((pt) => bounds.extend(pt));
      m.fitBounds(bounds, 48);
    } else if (points.length === 1) {
      m.panTo(points[0]);
      m.setZoom(zoom);
    }

    return () => markers.forEach((mk) => (mk.map = null));
  }, [state, pharmacies, me, zoom]);

  if (state.status !== "ready") return <MapStatus state={state} className={className} />;
  return <div ref={el} className={`overflow-hidden rounded-[20px] ${className}`} role="region" aria-label="Carte des pharmacies" />;
}
