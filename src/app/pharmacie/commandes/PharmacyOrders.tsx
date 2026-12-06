"use client";

import { useEffect, useState } from "react";
import { OrderTable } from "@/components/OrderTable";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { STATUS_LABEL } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

const FILTERS: (OrderStatus | "all")[] = ["pending", "confirmed", "preparing", "shipped", "delivered", "cancelled", "all"];

export function PharmacyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "all">("pending");

  useEffect(() => {
    api<Order[]>("/orders").then(setOrders).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!orders) return <Spinner />;

  const count = (s: OrderStatus | "all") => orders.filter((o) => s === "all" || o.status === s).length;
  const list = orders.filter((o) => filter === "all" || o.status === filter);

  return (
    <div>
      <PageTitle title="Demandes" />
      <div className="mb-4 flex gap-5 overflow-x-auto border-b border-line">
        {FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 text-sm whitespace-nowrap ${
              filter === s ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {s === "all" ? "Toutes" : STATUS_LABEL[s]}
            <span className="tabular-nums text-xs text-muted">{count(s)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? <Empty title="Aucune demande" /> : <OrderTable orders={list} showClient />}
    </div>
  );
}
