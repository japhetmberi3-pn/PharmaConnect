"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, LocateFixed, Store } from "lucide-react";
import { CertifiedBadge } from "@/components/CertifiedBadge";
import { OpenBadge } from "@/components/OpenBadge";
import { api } from "@/lib/api";
import { detail } from "@/lib/format";
import { formatDistance } from "@/lib/geo";
import { openingStatus } from "@/lib/hours";
import { pharmacyHref } from "@/lib/links";
import type { Pharmacy } from "@/lib/types";
import { usePosition } from "@/lib/usePosition";

/** Accueil : pharmacies ouvertes en premier, puis les plus proches si le visiteur partage sa position. */
export function NearbyPharmacies() {
  const geo = usePosition();
  const [list, setList] = useState<Pharmacy[] | null>(null);

  useEffect(() => {
    const where = geo.position ? `?lat=${geo.position.lat}&lng=${geo.position.lng}` : "";
    api<Pharmacy[]>(`/shops${where}`).then(setList).catch(() => setList([]));
  }, [geo.position]);

  const open = (p: Pharmacy) => openingStatus(detail(p.description, "Horaires"))?.open ?? false;
  // Les pharmacies ouvertes d'abord (l'ordre du serveur, par distance, est gardé à l'intérieur).
  const sorted = list ? [...list].sort((a, b) => Number(open(b)) - Number(open(a))).slice(0, 4) : null;

  return (
    <div className="rounded-[24px] bg-white p-5 text-ink shadow-[0_24px_60px_-30px_rgba(0,0,0,0.45)]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{geo.position ? "Près de vous" : "Pharmacies"}</h2>
        {!geo.position && (
          <button type="button" onClick={geo.locate} disabled={geo.locating} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full whitespace-nowrap bg-chip px-3 py-1.5 text-xs font-medium text-brand hover:bg-brand-soft">
            <LocateFixed size={13} /> {geo.locating ? "Localisation…" : "Autour de moi"}
          </button>
        )}
      </div>
      {geo.error && <p className="mb-2 text-xs text-[#b4232a]">{geo.error}</p>}
      {sorted === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-paper" />)}</div>
      ) : sorted.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Les premières pharmacies arrivent bientôt.</p>
      ) : (
        <ul className="divide-y divide-line">
          {sorted.map((p) => (
            <li key={p.id}>
              <Link href={pharmacyHref(p)} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-paper">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Store size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <span className="truncate">{p.name}</span> <CertifiedBadge certifiedAt={p.certified_at} compact />
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <OpenBadge hours={detail(p.description, "Horaires")} />
                    {p.distance_km != null ? formatDistance(p.distance_km) : <span className="truncate">{detail(p.description, "Adresse") ?? ""}</span>}
                  </span>
                </span>
                <ChevronRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/pharmacies" className="mt-3 flex items-center justify-center gap-1 rounded-xl bg-paper py-2.5 text-sm font-medium text-brand hover:bg-chip">
        Voir la carte des pharmacies
      </Link>
    </div>
  );
}
