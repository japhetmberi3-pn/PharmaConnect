"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CheckCheck, Trash2 } from "lucide-react";
import { Switch } from "@/components/Switch";
import { DevicePushCard } from "@/components/DevicePush";
import { REFRESH_EVENT } from "@/components/Header";
import { NotifIcon } from "@/components/NotifIcon";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { groupByDay } from "@/lib/history";
import { kindOf, linkOf, notifDelta, titleOf, type NotifCategory } from "@/lib/notify";
import type { AppNotification } from "@/lib/types";

type Data = { notifications: AppNotification[]; unread_count: number; total: number };
type Tab = "all" | "unread" | "reglages";

export function Notifications() {
  return (
    <RequireAuth>
      <Page />
    </RequireAuth>
  );
}

function Page() {
  const params = useSearchParams();
  const router = useRouter();
  const tab: Tab = params.get("tab") === "reglages" ? "reglages" : params.get("tab") === "non-lues" ? "unread" : "all";
  const go = (t: Tab) => router.replace(t === "all" ? "/notifications" : `/notifications?tab=${t === "unread" ? "non-lues" : "reglages"}`, { scroll: false });
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (tab === "reglages") return;
    api<Data>(`/notifications${tab === "unread" ? "?unread=1" : ""}`)
      .then((d) => (setData(d), setError(null)))
      .catch((e) => setError(errorMessage(e)));
    window.dispatchEvent(new Event(REFRESH_EVENT)); // compteur de la cloche
  }, [tab]);

  useEffect(load, [load]);

  // Rechargement en direct quand une notification arrive (compteurs rafraîchis par l'application).
  useEffect(() => {
    window.addEventListener(REFRESH_EVENT + ":push", load);
    return () => window.removeEventListener(REFRESH_EVENT + ":push", load);
  }, [load]);

  async function run(path: string, method: "PATCH" | "DELETE", delta?: number | "reset") {
    if (delta !== undefined) notifDelta(delta);
    try {
      await api(path, method);
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function open(n: AppNotification) {
    if (!n.read_at) {
      notifDelta(-1);
      await api(`/notifications/${n.id}/read`, "PATCH").catch(() => {});
    }
    window.dispatchEvent(new Event(REFRESH_EVENT));
    router.push(linkOf(n));
  }

  const groups = useMemo(() => groupByDay((data?.notifications ?? []).map((n) => ({ ...n, at: n.created_at }))), [data]);
  const unread = data?.unread_count ?? 0;

  return (
    <div className="max-w-3xl">
      <PageTitle title="Notifications" subtitle={unread > 0 ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Vous êtes à jour"}>
        {tab !== "reglages" && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => run("/notifications/read-all", "PATCH", "reset")} disabled={unread === 0} className="btn btn-secondary">
              <CheckCheck size={16} /> Tout lire
            </button>
            <button onClick={() => confirm("Supprimer toutes vos notifications ?") && run("/notifications", "DELETE", "reset")} disabled={!data?.total} className="btn btn-secondary hover:text-red-600">
              <Trash2 size={16} /> Tout supprimer
            </button>
          </div>
        )}
      </PageTitle>

      <div role="tablist" aria-label="Notifications" className="mb-5 flex gap-1 border-b border-line">
        {(
          [
            ["all", "Toutes"],
            ["unread", `Non lues${unread ? ` (${unread})` : ""}`],
            ["reglages", "Réglages"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => go(t)}
            className={`-mb-px cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium ${tab === t ? "border-[#1e7b3a] text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "reglages" ? (
        <Settings />
      ) : (
        <>
          {error && <Alert>{error}</Alert>}
          {!data && !error && <Spinner />}
          {data && data.notifications.length === 0 && <Empty title={tab === "unread" ? "Tout est lu" : "Aucune notification"} />}
          {groups.map((g) => (
            <section key={g.day} className="mb-5">
              <h2 className="mb-2 text-sm font-semibold first-letter:uppercase text-muted">{g.label}</h2>
              <ul className="panel divide-y divide-line overflow-hidden">
                {g.events.map((n) => (
                  <li key={n.id} className={`group relative flex items-start gap-3 px-4 py-3.5 sm:px-5 ${n.read_at ? "" : "bg-[#f3f9ec]"}`}>
                    <NotifIcon kind={kindOf(n)} />
                    <div className="min-w-0 flex-1">
                      <button onClick={() => open(n)} className="block w-full cursor-pointer text-left">
                        <span className="block text-[15px] font-semibold">{titleOf(n)}</span>
                        <span className={`block text-[15px] ${n.read_at ? "text-muted" : ""}`}>{n.data.message}</span>
                      </button>
                      {n.data.type === "stock_report" && <StockSummary data={n.data} />}
                      <p className={`mt-1 text-xs ${n.read_at ? "text-muted" : "font-medium text-[#1e7b3a]"}`}>{timeAgo(n.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!n.read_at && (
                        <button onClick={() => run(`/notifications/${n.id}/read`, "PATCH", -1)} title="Marquer comme lu" aria-label="Marquer comme lu" className="grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-white hover:text-ink">
                          <Check size={17} />
                        </button>
                      )}
                      <button onClick={() => run(`/notifications/${n.id}`, "DELETE", n.read_at ? undefined : -1)} title="Supprimer" aria-label="Supprimer la notification" className="grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-white hover:text-red-600">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

/** Réglages : alertes sur cet appareil + catégories (comme dans les grandes applications). */
function Settings() {
  const [cats, setCats] = useState<NotifCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<{ categories: NotifCategory[] }>("/notifications/preferences")
      .then((r) => setCats(r.categories))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  async function toggle(key: string, push: boolean) {
    setCats((c) => c?.map((x) => (x.key === key ? { ...x, push } : x)) ?? null);
    setSaved(false);
    try {
      const r = await api<{ categories: NotifCategory[] }>("/notifications/preferences", "PUT", { push: { [key]: push } });
      setCats(r.categories);
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
      setCats((c) => c?.map((x) => (x.key === key ? { ...x, push: !push } : x)) ?? null);
    }
  }

  return (
    <div>
      <DevicePushCard />
      <section className="panel p-5">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="font-semibold">Alertes par catégorie</h2>
          {saved && <span className="text-xs text-[#1e7b3a]">Enregistré</span>}
        </div>
        <p className="mb-4 text-sm text-muted">Choisissez ce qui vous alerte sur votre appareil. Tout reste visible ici, dans vos notifications.</p>
        {error && <Alert>{error}</Alert>}
        {!cats && !error && <Spinner />}
        <ul className="divide-y divide-line">
          {cats?.map((c) => (
            <li key={c.key} className="flex items-center justify-between gap-4 py-3">
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">{c.label}</span>
                <span className="block text-sm text-muted">{c.description}</span>
              </span>
              <Switch checked={c.push} label={`Alertes ${c.label}`} onChange={(v) => toggle(c.key, v)} />
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-4 text-sm text-muted">
        Pour changer de compte ou d’appareil, les alertes suivent le compte connecté. <Link href="/profil" className="underline">Mon profil</Link>
      </p>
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
