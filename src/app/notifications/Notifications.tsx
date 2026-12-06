"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { REFRESH_EVENT } from "@/components/Header";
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
      {data && data.notifications.length === 0 && <Empty title="Rien de nouveau" />}
      {data && data.notifications.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.notifications.map((n) => (
            <li key={n.id} className="group flex items-start gap-3 px-5 py-4">
              <span className={`mt-2 size-1.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-brand"}`} />
              <div className="flex-1">
                <p className={`text-[15px] ${n.read_at ? "text-muted" : ""}`}>{n.data.message}</p>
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
