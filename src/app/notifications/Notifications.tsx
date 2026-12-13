"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { REFRESH_EVENT } from "@/components/Header";
import { DevicePushCard } from "@/components/DevicePush";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { AppNotification } from "@/lib/types";

type Data = { notifications: AppNotification[]; unread_count: number };

export function Notifications() {
  return (
    <RequireAuth>
      <List />
    </RequireAuth>
  );
}

function List() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Data>("/notifications")
      .then(setData)
      .catch((e) => setError(errorMessage(e)));
    // rafraîchit aussi le compteur de l'en-tête
    window.dispatchEvent(new Event(REFRESH_EVENT));
  }, []);

  useEffect(load, [load]);

  async function run(path: string, method: "PATCH" | "DELETE") {
    try {
      await api(path, method);
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  if (!data && !error) return <Spinner />;

  return (
    <div className="max-w-3xl">
      <PageTitle title="Notifications" subtitle={data && data.unread_count > 0 ? `${data.unread_count} non lue${data.unread_count > 1 ? "s" : ""}` : undefined}>
        {data && data.unread_count > 0 && (
          <button onClick={() => run("/notifications/read-all", "PATCH")} className="btn btn-secondary">
            Tout marquer comme lu
          </button>
        )}
      </PageTitle>
      {error && <Alert>{error}</Alert>}
      <DevicePushCard />
      {data && data.notifications.length === 0 && <Empty title="Rien de nouveau" />}
      {data && data.notifications.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.notifications.map((n) => (
            <li key={n.id} className="group flex items-start gap-3 px-5 py-4">
              <span className={`mt-2 size-1.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} />
              <div className="flex-1">
                {typeof n.data.url === "string" && /^\/(?![\/\\])/.test(n.data.url) ? (
                  <Link
                    href={n.data.url}
                    onClick={() => !n.read_at && api(`/notifications/${n.id}/read`, "PATCH").catch(() => {})}
                    className={`text-[15px] hover:underline ${n.read_at ? "text-muted" : ""}`}
                  >
                    {n.data.message}
                  </Link>
                ) : (
                  <p className={`text-[15px] ${n.read_at ? "text-muted" : ""}`}>{n.data.message}</p>
                )}
                {n.data.type === "stock_report" && <StockSummary data={n.data} />}
                <p className="mt-1 text-xs text-muted">
                  {timeAgo(n.created_at)}
                  {!n.read_at && (
                    <>
                      <span className="mx-1.5">·</span>
                      <button onClick={() => run(`/notifications/${n.id}/read`, "PATCH")} className="cursor-pointer hover:text-ink hover:underline">
                        Marquer comme lu
                      </button>
                    </>
                  )}
                </p>
              </div>
              <button
                onClick={() => run(`/notifications/${n.id}`, "DELETE")}
                className="cursor-pointer text-muted opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100"
                aria-label="Supprimer"
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type StockLine = { product_id: number; name: string; start: number; out: number; current: number; state: string };

/** Notification « État du stock » : produits qui ont baissé, avec leur stock actuel. */
function StockSummary({ data }: { data: AppNotification["data"] }) {
  const lines = (data.lines as StockLine[] | undefined) ?? [];
  const tone = (state: string) =>
    state === "Rupture" ? "bg-red-50 text-red-700" : state === "Stock faible" ? "bg-[#fbf2b8] text-[#7a5a00]" : "bg-[#e2f3e5] text-[#1e7b3a]";

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line">
      <table className="w-full text-[13px]">
        <thead className="bg-paper/70 text-muted">
          <tr>
            <th className="px-3 py-2 text-left font-normal">Produit</th>
            <th className="px-3 py-2 text-right font-normal">Départ</th>
            <th className="px-3 py-2 text-right font-normal">Sorties</th>
            <th className="px-3 py-2 text-right font-normal">Stock</th>
            <th className="px-3 py-2 text-left font-normal">État</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {lines.map((l) => (
            <tr key={l.product_id}>
              <td className="px-3 py-2">{l.name}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted">{l.start}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted">−{l.out}</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{l.current}</td>
              <td className="px-3 py-2">
                <span className={`pill ${tone(l.state)}`}>{l.state}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link href="/pharmacie/catalogue" className="link block border-t border-line px-3 py-2 text-[13px]">
        Mettre à jour mon stock →
      </Link>
    </div>
  );
}
