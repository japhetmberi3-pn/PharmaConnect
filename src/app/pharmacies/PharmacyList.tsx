"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { detail } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";

export function PharmacyList() {
  return (
    <RequireAuth>
      <List />
    </RequireAuth>
  );
}

const COLS = "md:grid-cols-[1.2fr_1.4fr_160px_110px]";

function List() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    api<Pharmacy[]>("/shops").then(setPharmacies).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!pharmacies) return <Spinner />;

  const f = filter.toLowerCase();
  const list = pharmacies.filter((p) => !f || `${p.name} ${p.description ?? ""}`.toLowerCase().includes(f));

  return (
    <div>
      <PageTitle title="Pharmacies" subtitle={`${pharmacies.length} pharmacie${pharmacies.length > 1 ? "s" : ""} partenaire${pharmacies.length > 1 ? "s" : ""}`}>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer par nom ou quartier" className="input w-72" />
      </PageTitle>

      {list.length === 0 ? (
        <Empty title="Aucune pharmacie trouvée" />
      ) : (
        <div className="panel overflow-hidden">
          <div className={`hidden border-b border-line bg-paper/60 md:grid ${COLS}`}>
            <span className="th">Pharmacie</span>
            <span className="th">Adresse</span>
            <span className="th">Téléphone</span>
            <span className="th text-right">En stock</span>
          </div>
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/pharmacies/${p.id}`} className={`grid py-1 text-sm hover:bg-paper/70 md:py-0 ${COLS}`}>
                  <span className="td font-medium">{p.name}</span>
                  <span className="td truncate text-muted">{detail(p.description, "Adresse") ?? "—"}</span>
                  <span className="td tabular-nums text-muted">{detail(p.description, "Téléphone") ?? "—"}</span>
                  <span className="td tabular-nums text-muted md:text-right">
                    {p.products?.filter((m) => m.stock > 0).length ?? 0}
                    <span className="text-line"> / </span>
                    {p.products?.length ?? 0}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
