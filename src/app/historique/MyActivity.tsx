"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Pill, Search, Store, Trash2, X } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { ACTIVITY_TYPES, isInternal, type ActivityPage, type ActivityType } from "@/lib/activity";
import { api, errorMessage } from "@/lib/api";
import { groupByDay } from "@/lib/history";

const ICON = { search: Search, product: Pill, pharmacy: Store, order: ClipboardList } as const;
const KIND: Record<ActivityType, string> = { search: "Recherche", product: "Médicament consulté", pharmacy: "Pharmacie consultée", order: "Commande passée" };
const SEARCH_KEY = "pharma_connect_search_history";

export function MyActivity() {
  return (
    <RequireAuth>
      <View />
    </RequireAuth>
  );
}

function View() {
  const [type, setType] = useState<ActivityType | "">("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ActivityPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Recherche dans l'historique : appliquée 300 ms après la frappe.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page) });
    if (type) params.set("type", type);
    if (search) params.set("q", search);
    api<ActivityPage>(`/history?${params}`)
      .then((d) => !cancelled && (setData(d), setError(null)))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [type, search, page, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const groups = useMemo(() => groupByDay(data?.items ?? []), [data]);
  const totalAll = data ? Object.values(data.counts).reduce((a, b) => a + (b ?? 0), 0) : 0;

  async function run(path: string, method: "DELETE") {
    setError(null);
    try {
      const r = await api<{ message?: string }>(path, method);
      setNote(r.message ?? null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function clearAll() {
    if (!window.confirm("Effacer tout votre historique ? Vos commandes ne sont pas supprimées, seulement leur trace ici.")) return;
    window.localStorage.removeItem(SEARCH_KEY); // suggestions de la barre de recherche
    await run("/history", "DELETE");
  }

  async function clearDay(day: string, label: string) {
    if (!window.confirm(`Effacer l’historique de « ${label} » ?`)) return;
    const offset = new Date(`${day}T12:00:00`).getTimezoneOffset();
    await run(`/history?day=${day}&tz=${offset}`, "DELETE");
  }

  return (
    <div className="max-w-3xl">
      <PageTitle title="Historique" subtitle={`Vos recherches, les médicaments et pharmacies consultés et vos commandes. Supprimé automatiquement après ${data?.retention_days ?? 30} jours.`}>
        {data && totalAll > 0 && (
          <button onClick={clearAll} className="btn btn-secondary">
            <Trash2 size={16} /> Tout effacer
          </button>
        )}
      </PageTitle>

      <div className="panel mb-5 flex flex-col gap-3 p-4">
        <label className="relative">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Rechercher dans l’historique" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher dans l’historique" />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Type">
          <Chip active={type === ""} onClick={() => (setType(""), setPage(1))}>
            Tout
          </Chip>
          {ACTIVITY_TYPES.map((t) => (
            <Chip key={t.key} active={type === t.key} onClick={() => (setType(t.key), setPage(1))}>
              {t.label}
              {data?.counts[t.key] ? <span className="ml-1 opacity-70">{data.counts[t.key]}</span> : null}
            </Chip>
          ))}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {note && !error && <p className="mb-3 text-sm text-[#1e7b3a]">{note}</p>}
      {!data && !error && <Spinner />}
      {data && data.total === 0 && <Empty title={search || type ? "Aucun résultat dans l’historique" : "Votre historique est vide"} />}

      {groups.map((g) => (
        <section key={g.day} className="mb-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold first-letter:uppercase text-muted">{g.label}</h2>
            <button onClick={() => clearDay(g.day, g.label)} className="cursor-pointer text-xs text-muted hover:text-ink hover:underline">
              Effacer ce jour
            </button>
          </div>
          <ul className="panel divide-y divide-line">
            {g.events.map((e) => {
              const Icon = ICON[e.type];
              return (
                <li key={e.id} className="group flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-muted">
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    {isInternal(e.url) ? (
                      <Link href={e.url} className="block truncate font-medium hover:underline">
                        {e.type === "search" ? `« ${e.label} »` : e.label}
                      </Link>
                    ) : (
                      <span className="block truncate font-medium">{e.label}</span>
                    )}
                    <p className="truncate text-xs text-muted">
                      {new Date(e.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {KIND[e.type]}
                      {e.detail && ` · ${e.detail}`}
                    </p>
                  </div>
                  <button
                    onClick={() => run(`/history/${e.id}`, "DELETE")}
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-paper hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    aria-label={`Supprimer « ${e.label} » de l’historique`}
                  >
                    <X size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {data && data.last_page > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Pages">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn btn-secondary">
            Plus récents
          </button>
          <span className="text-sm text-muted">
            Page {data.page} sur {data.last_page}
          </span>
          <button disabled={page >= data.last_page} onClick={() => setPage(page + 1)} className="btn btn-secondary">
            Plus anciens
          </button>
        </nav>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-paper"}`}
    >
      {children}
    </button>
  );
}

