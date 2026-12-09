"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LMap, Marker } from "leaflet";
import { Car, Footprints, LocateFixed, Navigation, Square, X } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { directionsUrl, positionOf, type LatLngLiteral } from "@/lib/geo";
import { ATTRIBUTION, meIcon, pinIcon, TILES, useLeaflet } from "@/lib/leaflet";
import { distanceToPath, formatDuration, formatMeters, instruction, meters, type Route } from "@/lib/route";
import type { Pharmacy } from "@/lib/types";

const OFF_ROUTE_M = 60; // au-delà, on recalcule l'itinéraire
const STEP_REACHED_M = 25; // étape considérée comme passée
const ARRIVED_M = 30;

/**
 * Plan d'accès + itinéraire suivi pas à pas jusqu'à la pharmacie :
 * tracé depuis la position du visiteur (voiture ou à pied), étapes en français,
 * mode « Suivre » qui déplace le point, annonce l'étape suivante et recalcule en cas d'écart.
 */
export function RouteMap({ pharmacy }: { pharmacy: Pharmacy }) {
  const L = useLeaflet();
  const dest = positionOf(pharmacy)!;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const routeLayer = useRef<LayerGroup | null>(null);
  const meMarker = useRef<Marker | null>(null);
  const watchId = useRef<number | null>(null);
  const lastRouteAt = useRef(0);
  // Valeurs lues par le suivi GPS (callback de longue durée).
  const routeRef = useRef<Route | null>(null);
  const stepRef = useRef(0);
  // Point de départ du dernier calcul, numéro de la demande en cours (les réponses périmées sont ignorées).
  const routeFrom = useRef<LatLngLiteral | null>(null);
  const request = useRef(0);
  const rerouting = useRef(false);

  const [mode, setMode] = useState<"car" | "foot">("car");
  const [me, setMe] = useState<LatLngLiteral | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [step, setStep] = useState(0);
  const [following, setFollowing] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [weakSignal, setWeakSignal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carte + repère de la pharmacie.
  useEffect(() => {
    if (!L || !el.current || map.current) return;
    const m = L.map(el.current, { center: [dest.lat, dest.lng], zoom: 16, scrollWheelZoom: false, zoomSnap: 0.5, wheelPxPerZoomLevel: 90 });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    L.marker([dest.lat, dest.lng], { icon: pinIcon(L), title: pharmacy.name, alt: pharmacy.name }).addTo(m);
    m.on("click focus", () => m.scrollWheelZoom.enable());
    m.on("mouseout blur", () => m.scrollWheelZoom.disable());
    routeLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
      meMarker.current = null;
    };
  }, [L, dest.lat, dest.lng, pharmacy.name]);

  useEffect(() => {
    routeRef.current = route;
    stepRef.current = step;
  }, [route, step]);

  // Arrêt du suivi GPS en quittant la page.
  useEffect(() => {
    const ids = watchId;
    return () => {
      if (ids.current !== null) navigator.geolocation?.clearWatch(ids.current);
    };
  }, []);

  // Tracé de l'itinéraire.
  useEffect(() => {
    if (!L || !map.current || !routeLayer.current) return;
    routeLayer.current.clearLayers();
    if (!route) return;
    L.polyline(route.path, { color: "#ffffff", weight: 9, opacity: 0.9 }).addTo(routeLayer.current);
    L.polyline(route.path, { color: "#0b3d36", weight: 5, opacity: 0.95, dashArray: route.mode === "foot" ? "2 9" : undefined, lineCap: "round" }).addTo(routeLayer.current);
    if (!following) map.current.fitBounds(L.latLngBounds(route.path), { padding: [40, 40], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on ne recadre pas à chaque changement de suivi
  }, [L, route]);

  // Point bleu du visiteur.
  useEffect(() => {
    if (!L || !map.current || !me) return;
    meMarker.current ??= L.marker([me.lat, me.lng], { icon: meIcon(L), title: "Votre position", zIndexOffset: 1000 }).addTo(map.current);
    meMarker.current.setLatLng([me.lat, me.lng]);
    if (following) map.current.panTo([me.lat, me.lng], { animate: true });
  }, [L, me, following]);

  const fetchRoute = async (from: LatLngLiteral, m = mode) => {
    const ticket = ++request.current;
    const r = await api<Route>(`/route?from_lat=${from.lat}&from_lng=${from.lng}&to_lat=${dest.lat}&to_lng=${dest.lng}&mode=${m}`);
    if (ticket !== request.current) return r; // une demande plus récente a pris le relais
    routeFrom.current = from;
    setRoute(r);
    setStep(r.steps.length > 1 ? 1 : 0);
    return r;
  };

  const getPosition = () =>
    new Promise<LatLngLiteral>((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Votre appareil ne permet pas la géolocalisation."));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => reject(new Error("Position refusée ou indisponible : autorisez la localisation dans votre navigateur.")),
        { enableHighAccuracy: true, timeout: 15000 },
      );
    });

  const start = async (m = mode) => {
    setBusy(true);
    setError(null);
    setArrived(false);
    try {
      const pos = me && following ? me : await getPosition();
      setMe(pos);
      await fetchRoute(pos, m);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const changeMode = (m: "car" | "foot") => {
    setMode(m);
    if (route) start(m);
  };

  function stopWatch() {
    if (watchId.current !== null) navigator.geolocation?.clearWatch(watchId.current);
    watchId.current = null;
  }

  const follow = () => {
    if (!navigator.geolocation || !route) return;
    setFollowing(true);
    map.current?.setZoom(17);
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        setWeakSignal(false);
        setMe(pos);
        if (meters(pos, dest) < ARRIVED_M) {
          setArrived(true);
          setFollowing(false);
          stopWatch();
          return;
        }
        const r = routeRef.current;
        if (!r) return;
        // Écart au tracé : nouvel itinéraire, si l'on s'est vraiment déplacé depuis le dernier calcul
        // (au départ, on est souvent à l'écart de la route : cour, immeuble), un seul à la fois,
        // au plus toutes les 15 s (heure fournie par le GPS : p.timestamp).
        const moved = !routeFrom.current || meters(pos, routeFrom.current) > OFF_ROUTE_M;
        if (moved && !rerouting.current && distanceToPath(pos, r.path) > OFF_ROUTE_M && p.timestamp - lastRouteAt.current > 15000) {
          lastRouteAt.current = p.timestamp;
          rerouting.current = true;
          fetchRoute(pos, r.mode)
            .catch(() => {})
            .finally(() => (rerouting.current = false));
          return;
        }
        // Étapes atteintes : on passe à la suivante.
        let next = stepRef.current;
        while (next < r.steps.length - 1 && meters(pos, { lat: r.steps[next].location[0], lng: r.steps[next].location[1] }) < STEP_REACHED_M) next++;
        if (next !== stepRef.current) setStep(next);
      },
      (err) => {
        // Seul un refus arrête le suivi ; une perte passagère du signal (pont, immeubles) est attendue.
        if (err.code === err.PERMISSION_DENIED) {
          setError("Localisation refusée : le suivi est arrêté. Autorisez la localisation pour le reprendre.");
          setFollowing(false);
          stopWatch();
        } else {
          setWeakSignal(true);
        }
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
  };

  const stop = () => {
    stopWatch();
    setFollowing(false);
    setWeakSignal(false);
  };

  const clear = () => {
    stop();
    request.current++; // une réponse en route ne doit plus réafficher d'itinéraire
    setRoute(null);
    setArrived(false);
    map.current?.setView([dest.lat, dest.lng], 16);
  };

  const current = route?.steps[step];
  const toNext = current && me ? meters(me, { lat: current.location[0], lng: current.location[1] }) : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-white p-1" role="group" aria-label="Moyen de transport">
          {(
            [
              ["car", "Voiture", Car],
              ["foot", "À pied", Footprints],
            ] as const
          ).map(([m, label, Icon]) => (
            <button key={m} type="button" onClick={() => changeMode(m)} aria-pressed={mode === m} className={`btn h-8 px-3 text-xs ${mode === m ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
        {!route ? (
          <button type="button" onClick={() => start()} disabled={busy} className="btn btn-primary">
            <LocateFixed size={16} /> {busy ? "Calcul…" : "Itinéraire depuis ma position"}
          </button>
        ) : following ? (
          <button type="button" onClick={stop} className="btn btn-secondary">
            <Square size={14} /> Arrêter le suivi
          </button>
        ) : (
          <button type="button" onClick={follow} className="btn btn-primary">
            <Navigation size={16} /> Suivre l’itinéraire
          </button>
        )}
        {route && (
          <button type="button" onClick={clear} className="btn btn-ghost">
            <X size={16} /> Effacer
          </button>
        )}
        <a href={directionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer" className="link ml-auto text-sm">
          Ouvrir dans Google Maps (guidage vocal)
        </a>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}

      {route && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl bg-brand px-4 py-3 text-white" aria-live="polite">
          {arrived ? (
            <span className="font-semibold">Vous êtes arrivé à {pharmacy.name}.</span>
          ) : following && current ? (
            <>
              <span className="text-lg font-semibold">{instruction(current)}</span>
              {toNext !== null && <span className="text-lime">dans {formatMeters(toNext)}</span>}
              {weakSignal && <span className="text-xs text-white/70">Recherche du signal GPS…</span>}
            </>
          ) : (
            <>
              <span className="text-lg font-semibold">{formatDuration(route.duration)}</span>
              <span className="text-white/75">
                {formatMeters(route.distance)} · {route.mode === "foot" ? "à pied" : "en voiture"}
              </span>
            </>
          )}
        </div>
      )}

      <div className="relative h-[380px] overflow-hidden rounded-[20px] bg-black/[0.04]">
        <div ref={el} className="absolute inset-0" role="region" aria-label={`Plan d’accès à ${pharmacy.name}`} />
      </div>

      {route && (
        <details className="panel" open={!following}>
          <summary className="cursor-pointer px-5 py-3 text-sm font-medium">Étapes ({route.steps.length})</summary>
          <ol className="divide-y divide-line border-t border-line text-sm">
            {route.steps.map((s, i) => (
              <li key={i} className={`flex justify-between gap-4 px-5 py-2.5 ${following && i === step ? "bg-lime-soft font-medium" : i < step && following ? "text-muted" : ""}`}>
                <span>
                  {i + 1}. {instruction(s)}
                </span>
                {s.distance > 0 && <span className="shrink-0 text-muted tabular-nums">{formatMeters(s.distance)}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="text-xs text-muted">Itinéraire calculé avec OpenStreetMap, à titre indicatif : respectez la signalisation.</p>
    </div>
  );
}
