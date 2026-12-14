"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { badge, kindOf, linkOf, titleOf } from "@/lib/notify";
import type { AppNotification } from "@/lib/types";
import { NotifIcon } from "./NotifIcon";
import { DevicePushToggle } from "./DevicePush";

type Data = { notifications: AppNotification[]; unread_count: number; total: number };

/**
 * Cloche de l'en-tête, comme Facebook ou LinkedIn : compteur, panneau des dernières
 * notifications (Toutes / Non lues), clic = marquée lue + ouverture de la page concernée.
 */
export function NotificationBell({ count, onChange }: { count: number; onChange: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api<Data>(`/notifications?limit=12${tab === "unread" ? "&unread=1" : ""}`)
      .then((d) => (setData(d), setFailed(false)))
      .catch(() => setFailed(true));
  }, [tab]);

  // Chargé à l'ouverture, et rechargé si le compteur change pendant que le panneau est ouvert.
  useEffect(() => {
    if (open) load();
  }, [open, load, count]);

  // Fermeture : clic à l'extérieur ou Échap.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openOne(n: AppNotification) {
    setOpen(false);
    if (!n.read_at) {
      await api(`/notifications/${n.id}/read`, "PATCH").catch(() => {});
      onChange();
    }
    router.push(linkOf(n));
  }

  async function readAll() {
    await api("/notifications/read-all", "PATCH").catch(() => {});
    onChange();
    load();
  }

  const label = badge(count);
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Notifications${count ? `, ${count} non lue${count > 1 ? "s" : ""}` : ""}`}
        className={`relative grid size-11 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper sm:size-12 ${open ? "bg-paper" : ""}`}
      >
        <Bell size={20} strokeWidth={1.8} />
        {label && (
          <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] leading-none font-semibold text-white ring-2 ring-white">
            {label}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" className="fixed inset-x-3 top-24 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[400px]">
          <div className="flex items-center justify-between gap-2 px-4 pt-4">
            <h2 className="text-lg font-semibold">Notifications</h2>
            <div className="flex items-center gap-1">
              {count > 0 && (
                <button onClick={readAll} title="Tout marquer comme lu" aria-label="Tout marquer comme lu" className="grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-paper hover:text-ink">
                  <CheckCheck size={18} />
                </button>
              )}
              <Link href="/notifications?tab=reglages" onClick={() => setOpen(false)} title="Réglages" aria-label="Réglages des notifications" className="grid size-9 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink">
                <Settings size={18} />
              </Link>
            </div>
          </div>
          <div className="flex gap-2 px-4 pt-2 pb-3">
            {(["all", "unread"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                aria-pressed={tab === t}
                className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium ${tab === t ? "bg-[#e2f3e5] text-[#0e3b2e]" : "text-muted hover:bg-paper"}`}
              >
                {t === "all" ? "Toutes" : `Non lues${count ? ` (${count})` : ""}`}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border-t border-line">
            {!data && !failed && <p className="px-4 py-8 text-center text-sm text-muted">Chargement…</p>}
            {failed && <p className="px-4 py-8 text-center text-sm text-muted">Impossible de charger les notifications.</p>}
            {data && data.notifications.length === 0 && (
              <div className="px-4 py-10 text-center">
                <Bell size={28} className="mx-auto text-muted" />
                <p className="mt-2 text-sm font-medium">{tab === "unread" ? "Tout est lu" : "Aucune notification"}</p>
                <p className="text-xs text-muted">Vos commandes, messages et alertes apparaîtront ici.</p>
              </div>
            )}
            {data && data.notifications.length > 0 && (
              <ul>
                {data.notifications.map((n) => (
                  <li key={n.id}>
                    <button onClick={() => openOne(n)} className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-paper ${n.read_at ? "" : "bg-[#f3f9ec]"}`}>
                      <NotifIcon kind={kindOf(n)} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{titleOf(n)}</span>
                        <span className={`line-clamp-2 text-sm ${n.read_at ? "text-muted" : "text-ink"}`}>{n.data.message}</span>
                        <span className={`mt-0.5 block text-xs ${n.read_at ? "text-muted" : "font-medium text-[#1e7b3a]"}`}>{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-[#1e7b3a]" aria-label="Non lue" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DevicePushToggle />
          <Link href="/notifications" onClick={() => setOpen(false)} className="border-t border-line px-4 py-3 text-center text-sm font-medium text-[#1e7b3a] hover:bg-paper">
            Voir toutes les notifications
          </Link>
        </div>
      )}
    </div>
  );
}
