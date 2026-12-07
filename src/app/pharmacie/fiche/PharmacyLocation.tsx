"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { LocationPicker } from "@/components/maps/LocationPicker";
import { Alert, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { detail } from "@/lib/format";
import { positionOf } from "@/lib/geo";
import type { LatLngLiteral } from "@/lib/gmaps";
import { pharmacyHref } from "@/lib/links";
import type { Pharmacy } from "@/lib/types";

/** Le pharmacien place sa pharmacie sur la carte : plan d'accès, itinéraire et « autour de moi » des clients. */
export function PharmacyLocation() {
  const [shop, setShop] = useState<Pharmacy | null>(null);
  const [position, setPosition] = useState<LatLngLiteral | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Pharmacy>("/shop")
      .then((s) => {
        setShop(s);
        setPosition(positionOf(s));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const save = async (value: LatLngLiteral | null) => {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const res = await api<{ message: string; shop: Pharmacy }>("/shop/location", "PATCH", { latitude: value?.lat ?? null, longitude: value?.lng ?? null });
      setShop(res.shop);
      setPosition(positionOf(res.shop));
      setSaved(res.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!shop) return error ? <Alert>{error}</Alert> : <Spinner />;

  const stored = positionOf(shop);
  const dirty = !!position && (!stored || stored.lat !== position.lat || stored.lng !== position.lng);

  return (
    <div className="max-w-4xl">
      <PageTitle title="Position sur la carte" subtitle="Les clients voient votre pharmacie sur la carte, obtiennent l’itinéraire et la trouvent avec « Autour de moi »." />

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <MapPin size={16} className="text-muted" />
        {stored ? (
          <span>
            Position enregistrée : <span className="font-mono">{stored.lat.toFixed(5)}, {stored.lng.toFixed(5)}</span>
          </span>
        ) : (
          <span className="text-amber-800">Votre pharmacie n’est pas encore placée sur la carte.</span>
        )}
        <Link href={pharmacyHref(shop)} className="link ml-auto">
          Voir ma fiche publique
        </Link>
      </div>

      <LocationPicker value={position} onChange={setPosition} address={detail(shop.description, "Adresse")} />

      <div className="mt-4 space-y-3">
        {error && <Alert>{error}</Alert>}
        {saved && <Alert tone="success">{saved}</Alert>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={() => save(position)}>
            {busy ? "Enregistrement…" : "Enregistrer la position"}
          </button>
          {stored && (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => save(null)}>
              Retirer de la carte
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
