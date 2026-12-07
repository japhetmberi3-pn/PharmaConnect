"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Printer, Search } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, Spinner, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, orderTotal } from "@/lib/format";
import type { Order } from "@/lib/types";

/*
 * « Imprimer un reçu » : toutes les commandes visibles par l'utilisateur
 * (GET /orders, déjà filtré par rôle : client, pharmacie ou admin), avec recherche
 * par n° de commande ou nom du client, et un bouton d'impression par ligne.
 */

export function ReceiptsPage() {
  return (
    <RequireAuth>
      <ReceiptsList />
    </RequireAuth>
  );
}

function ReceiptsList() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    api<Order[]>("/orders").then(setOrders).catch((e) => setError(errorMessage(e)));
  }, []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^#/, "");
    if (!orders || !needle) return orders ?? [];
    return orders.filter(
      (o) => o.tracking_number?.toLowerCase().includes(needle) || String(o.id) === needle || o.user?.name?.toLowerCase().includes(needle),
    );
  }, [orders, q]);

  return (
    <div className="max-w-5xl">
      <h1 className="text-[26px] font-semibold tracking-tight">Imprimer un reçu</h1>
      <p className="mt-1.5 text-[15px] text-muted">Choisissez une commande : son reçu PDF s’ouvre, prêt à imprimer ou à télécharger.</p>

      <label className="relative mt-6 block max-w-md">
        <Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="N° de suivi ou nom du client"
          aria-label="Rechercher une commande"
          className="input h-11 w-full pl-11"
        />
      </label>

      <div className="mt-6">
        {error && <Alert>{error}</Alert>}
        {!orders && !error && <Spinner />}
        {orders && list.length === 0 && <Empty title={orders.length === 0 ? "Aucune commande" : "Aucune commande ne correspond"} />}
        {list.length > 0 && (
          <ul className="panel divide-y divide-line overflow-hidden">
            {list.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-sm">
                <span className="w-36 font-mono text-[13px] font-medium">{o.tracking_number ?? `#${o.id}`}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{o.user?.name ?? "—"}</span>
                  <span className="block text-xs text-muted">
                    {formatDate(o.created_at)} · {o.items.length} article{o.items.length > 1 ? "s" : ""}
                  </span>
                </span>
                <span className="tabular-nums">{formatPrice(orderTotal(o.items))}</span>
                <StatusBadge status={o.status} />
                <Link href={`/commandes/${o.id}/recu`} className="btn btn-primary h-10 gap-2">
                  <Printer size={16} /> Imprimer
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
