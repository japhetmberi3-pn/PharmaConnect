"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { detail } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";
import { pharmacyHref } from "@/lib/links";
import { CertifiedBadge } from "@/components/CertifiedBadge";

/** Pharmacies partenaires (liste publique). */
export function HomePharmacies() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null);

  useEffect(() => {
    api<Pharmacy[]>("/shops")
      .then(setPharmacies)
      .catch(() => setPharmacies([]));
  }, []);

  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold">Pharmacies partenaires</h2>
        <Link href="/pharmacies" className="text-sm text-muted hover:text-ink">
          Tout voir
        </Link>
      </div>
      {pharmacies === null ? (
        <div className="h-40 animate-pulse rounded-lg bg-black/[0.04]" />
      ) : pharmacies.length === 0 ? (
        <p className="text-sm text-muted">Aucune pharmacie inscrite pour le moment.</p>
      ) : (
        <ul className="panel divide-y divide-line">
          {pharmacies.slice(0, 5).map((p) => (
            <li key={p.id}>
              <Link href={pharmacyHref(p)} className="group flex items-center gap-6 px-5 py-3.5 hover:bg-paper/70">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    {p.name} <CertifiedBadge certifiedAt={p.certified_at} compact />
                  </span>
                  <span className="block truncate text-sm text-muted">{detail(p.description, "Adresse") ?? "Adresse non renseignée"}</span>
                </span>
                <span className="hidden text-sm text-muted sm:block">{p.products?.length ?? 0} produits</span>
                <ArrowRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
