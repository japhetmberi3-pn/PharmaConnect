"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { detail } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";
import { pharmacyHref } from "@/lib/links";
import { ChevronRight, LocateFixed, Map as MapIcon, Moon, Navigation, Phone, Store } from "lucide-react";
import { OpenBadge } from "@/components/OpenBadge";
import { openingStatus } from "@/lib/hours";
import { PharmaciesMap } from "@/components/maps/PharmaciesMap";
import { directionsUrl, formatDistance, type LatLngLiteral } from "@/lib/geo";
import { CertifiedBadge } from "@/components/CertifiedBadge";

export function PharmacyList() {
  return <List />;
}

/** Ouverte maintenant, d'après les horaires déclarés (horaires illisibles : non comptée). */
const isOpen = (p: Pharmacy) => openingStatus(detail(p.description, "Horaires"))?.open === true;

function List() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [me, setMe] = useState<LatLngLiteral | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(true);
  const [onlyOpen, setOnlyOpen] = useState(false);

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
  const shown = onlyOpen ? list.filter(isOpen) : list;

  return (
    <div>
      <PageTitle title="Pharmacies" subtitle={`${pharmacies.length} pharmacie${pharmacies.length > 1 ? "s" : ""} partenaire${pharmacies.length > 1 ? "s" : ""}`}>
        <div className="flex flex-wrap gap-2">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer par nom ou quartier" className="input w-72 max-w-full" />
          <button type="button" data-tour="near-me" onClick={aroundMe} disabled={locating} className={`btn ${me ? "btn-primary" : "btn-secondary"}`}>
            <LocateFixed size={16} /> {locating ? "Localisation…" : "Autour de moi"}
          </button>
          <button type="button" data-tour="map" onClick={() => setShowMap((v) => !v)} className="btn btn-ghost" aria-pressed={showMap}>
            <MapIcon size={16} /> {showMap ? "Masquer la carte" : "Afficher la carte"}
          </button>
        </div>
      </PageTitle>

      {(() => {
        const onDuty = pharmacies.filter((p) => p.on_duty).length;
        return (
          <Link href="/garde" className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm hover:bg-paper">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e2f3e5] text-[#1e7b3a]"><Moon size={17} /></span>
            <span className="min-w-0 flex-1">
              <span className="font-medium">{onDuty ? `${onDuty} pharmacie${onDuty > 1 ? "s" : ""} de garde en ce moment` : "Pharmacies de garde"}</span>
              <span className="text-muted"> · nuit, week-end et jours fériés</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-muted" />
          </Link>
        );
      })()}

      {geoError && (
        <div className="mb-4">
          <Alert>{geoError}</Alert>
        </div>
      )}
      {me && <p className="mb-4 text-sm text-muted">Pharmacies triées de la plus proche à la plus éloignée de votre position.</p>}
      {showMap && (
        <div className="mb-6">
          <PharmaciesMap pharmacies={shown} me={me} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrer">
        <button type="button" onClick={() => setOnlyOpen(false)} className={`h-9 cursor-pointer rounded-full px-4 text-sm ${!onlyOpen ? "bg-brand text-white" : "bg-white text-ink hover:bg-chip"}`}>
          Toutes ({pharmacies.length})
        </button>
        <button type="button" onClick={() => setOnlyOpen(true)} className={`h-9 cursor-pointer rounded-full px-4 text-sm ${onlyOpen ? "bg-brand text-white" : "bg-white text-ink hover:bg-chip"}`}>
          Ouvertes maintenant ({pharmacies.filter(isOpen).length})
        </button>
      </div>

      {shown.length === 0 ? (
        <Empty title={onlyOpen ? "Aucune pharmacie ouverte en ce moment" : "Aucune pharmacie trouvée"}>
          {onlyOpen ? "Les horaires affichés sont ceux déclarés par les pharmacies." : undefined}
        </Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((p) => {
            const address = detail(p.description, "Adresse");
            const phone = detail(p.description, "Téléphone");
            const hours = detail(p.description, "Horaires");
            const total = p.products?.length ?? 0;
            const inStock = p.products?.filter((m) => m.stock > 0).length ?? 0;
            return (
              <li key={p.id} className="flex flex-col rounded-[20px] bg-white p-5 transition hover:shadow-[0_14px_34px_-20px_rgba(11,61,54,0.4)]">
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Store size={22} /></span>
                  <div className="min-w-0 flex-1">
                    <Link href={pharmacyHref(p)} className="flex items-center gap-1.5 text-[16px] font-semibold hover:underline hover:underline-offset-2">
                      <span className="truncate">{p.name}</span> <CertifiedBadge certifiedAt={p.certified_at} compact />
                    </Link>
                    <p className="mt-0.5 text-sm text-muted">
                      {address ?? "Adresse non renseignée"}
                      {p.distance_km != null && <> · <strong className="font-medium text-ink">{formatDistance(p.distance_km)}</strong></>}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {p.on_duty && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e2f3e5] px-2 py-0.5 font-semibold text-[#1e7b3a]">
                          <Moon size={12} /> De garde
                        </span>
                      )}
                      <OpenBadge hours={hours} />
                      {hours && <span>{hours}</span>}
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-sm text-muted">
                  <strong className="text-ink tabular-nums">{inStock}</strong> médicament{inStock > 1 ? "s" : ""} en stock
                  {total > inStock && <> sur {total}</>}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <Link href={pharmacyHref(p)} className="btn btn-primary h-9 flex-1 sm:flex-none">Voir les médicaments</Link>
                  {phone && (
                    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="btn btn-secondary h-9"><Phone size={15} /> Appeler</a>
                  )}
                  <a href={directionsUrl(p)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary h-9"><Navigation size={15} /> Itinéraire</a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
