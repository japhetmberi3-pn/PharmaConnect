"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { detail } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";
import { pharmacyHref } from "@/lib/links";
import { LocateFixed, Map as MapIcon } from "lucide-react";
import { PharmaciesMap } from "@/components/maps/PharmaciesMap";
import { formatDistance, type LatLngLiteral } from "@/lib/geo";
import { CertifiedBadge } from "@/components/CertifiedBadge";

export function PharmacyList() {
  return <List />;
}

const COLS = "md:grid-cols-[1.2fr_1.4fr_150px_90px_100px]";

function List() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [me, setMe] = useState<LatLngLiteral | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);

  useEffect(() => {
    // Avec la position du visiteur, le serveur calcule les distances et trie.
    api<Pharmacy[]>(me ? `/shops?lat=${me.lat}&lng=${me.lng}` : "/shops").then(setPharmacies).catch((e) => setError(errorMessage(e)));
  }, [me]);

  const aroundMe = () => {
    if (!navigator.geolocation) return setGeoError("Votre appareil ne permet pas la géolocalisation.");
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setGeoError("Position refusée ou indisponible : autorisez la localisation dans votre navigateur.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  };

  if (error) return <Alert>{error}</Alert>;
  if (!pharmacies) return <Spinner />;

  const f = filter.toLowerCase();
  const list = pharmacies.filter((p) => !f || `${p.name} ${p.description ?? ""}`.toLowerCase().includes(f));

  return (
    <div>
      <PageTitle title="Pharmacies" subtitle={`${pharmacies.length} pharmacie${pharmacies.length > 1 ? "s" : ""} partenaire${pharmacies.length > 1 ? "s" : ""}`}>
        <div className="flex flex-wrap gap-2">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer par nom ou quartier" className="input w-72 max-w-full" />
          <button type="button" onClick={aroundMe} disabled={locating} className={`btn ${me ? "btn-primary" : "btn-secondary"}`}>
            <LocateFixed size={16} /> {locating ? "Localisation…" : "Autour de moi"}
          </button>
          <button type="button" onClick={() => setShowMap((v) => !v)} className="btn btn-ghost" aria-pressed={showMap}>
            <MapIcon size={16} /> {showMap ? "Masquer la carte" : "Afficher la carte"}
          </button>
        </div>
      </PageTitle>

      {geoError && (
        <div className="mb-4">
          <Alert>{geoError}</Alert>
        </div>
      )}
      {me && <p className="mb-4 text-sm text-muted">Pharmacies triées de la plus proche à la plus éloignée de votre position.</p>}
      {showMap && (
        <div className="mb-6">
          <PharmaciesMap pharmacies={list} me={me} />
        </div>
      )}

      {list.length === 0 ? (
        <Empty title="Aucune pharmacie trouvée" />
      ) : (
        <div className="panel overflow-hidden">
          <div className={`hidden border-b border-line bg-paper/60 md:grid ${COLS}`}>
            <span className="th">Pharmacie</span>
            <span className="th">Adresse</span>
            <span className="th">Téléphone</span>
            <span className="th text-right">En stock</span>
            <span className="th text-right">Distance</span>
          </div>
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={pharmacyHref(p)} className={`grid py-1 text-sm hover:bg-paper/70 md:py-0 ${COLS}`}>
                  <span className="td flex items-center gap-1.5 font-medium">
                    {p.name} <CertifiedBadge certifiedAt={p.certified_at} compact />
                  </span>
                  <span className="td truncate text-muted">{detail(p.description, "Adresse") ?? "—"}</span>
                  <span className="td tabular-nums text-muted">{detail(p.description, "Téléphone") ?? "—"}</span>
                  <span className="td tabular-nums text-muted md:text-right">
                    {p.products?.filter((m) => m.stock > 0).length ?? 0}
                    <span className="text-line"> / </span>
                    {p.products?.length ?? 0}
                  </span>
                  <span className="td tabular-nums text-muted md:text-right">{formatDistance(p.distance_km) ?? (me ? "non placée" : "—")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
