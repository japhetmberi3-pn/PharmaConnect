"use client";

import { useEffect, useState } from "react";
import { OrderTable } from "@/components/OrderTable";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { Order, PrescriptionInfo } from "@/lib/types";

type Filter = PrescriptionInfo["status"] | "all";
const FILTERS: [Filter, string][] = [
  ["pending", "À vérifier"],
  ["accepted", "Acceptées"],
  ["rejected", "Refusées"],
  ["all", "Toutes"],
];

/** Commandes avec une ordonnance jointe ; chaque ligne ouvre la commande pour voir et vérifier l'ordonnance. */
export function PharmacyPrescriptions() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");

  useEffect(() => {
    api<Order[]>("/orders").then((all) => setOrders(all.filter((o) => o.prescription)), (e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!orders) return <Spinner />;

  const match = (o: Order, f: Filter) => f === "all" || o.prescription?.status === f;
  const list = orders.filter((o) => match(o, filter));

  return (
    <div>
      <PageTitle title="Ordonnances" />
      <div className="mb-4 flex gap-5 overflow-x-auto border-b border-line">
        {FILTERS.map(([f, label]) => (
          <button key={f} onClick={() => setFilter(f)} className={`-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 text-sm whitespace-nowrap ${filter === f ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {label}
            <span className="tabular-nums text-xs text-muted">{orders.filter((o) => match(o, f)).length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? <Empty title="Aucune ordonnance" /> : <OrderTable orders={list} showClient />}
    </div>
  );
}
