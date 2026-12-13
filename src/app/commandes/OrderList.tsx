"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OrderTable } from "@/components/OrderTable";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CLIENT_HISTORY_DAYS } from "@/lib/history";
import type { Order } from "@/lib/types";

export function OrderList() {
  return (
    <RequireAuth roles={["client"]}>
      <List />
    </RequireAuth>
  );
}

function List() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Order[]>("/orders").then(setOrders).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!orders) return <Spinner />;

  const active = orders.filter((o) => !["delivered", "cancelled"].includes(o.status));
  const past = orders.filter((o) => ["delivered", "cancelled"].includes(o.status));

  return (
    <div>
      <PageTitle title="Mes commandes" />
      {orders.length === 0 ? (
        <Empty title="Aucune commande">
          <Link href="/recherche" className="link">
            Rechercher un médicament
          </Link>
        </Empty>
      ) : (
        <div className="space-y-10">
          {active.length > 0 && (
            <section>
              <h2 className="mb-3 text-[15px] font-semibold">En cours</h2>
              <OrderTable orders={active} />
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="text-[15px] font-semibold">Historique</h2>
              <p className="mt-0.5 mb-3 text-sm text-muted">
                Vos commandes terminées ou annulées restent ici {CLIENT_HISTORY_DAYS} jours pour les revoir ou réimprimer le reçu, puis elles disparaissent.
              </p>
              <OrderTable orders={past} showExpiry />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
