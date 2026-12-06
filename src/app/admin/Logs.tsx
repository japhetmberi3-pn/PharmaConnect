"use client";

import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CalendarDays, LogIn, OctagonAlert } from "lucide-react";
import { StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import type { ActivityLog, LogLevel } from "@/lib/types";

/*
 * Journal d'activité : GET /admin/logs (table activity_logs de mon-backend).
 * Deux vues sur les mêmes données filtrées : « Journal » (fil chronologique par jour)
 * et « Tableau » (une ligne par entrée, toutes les colonnes).
 */

interface LogsResponse {
  stats: {
    total: number;
    today: number;
    logins_today: number;
    warnings: number;
    errors: number;
    by_category: Record<string, number>;
  };
  logs: {
    data: ActivityLog[];
    current_page: number;
    last_page: number;
    total: number;
  };
}

const CATEGORIES: Record<string, string> = {
  auth: "Connexion",
  commande: "Commandes",
  catalogue: "Catalogue",
  panier: "Panier",
  messagerie: "Messagerie",
  pharmacie: "Pharmacies",
  profil: "Profil",
  admin: "Administration",
  systeme: "Système",
};

const LEVELS: Record<LogLevel, { label: string; pill: string; dot: string }> = {
  info: { label: "Info", pill: "bg-[#e2f3e5] text-[#1e7b3a]", dot: "bg-[#1e7b3a]" },
  warning: { label: "Alerte", pill: "bg-[#fbf2b8] text-[#a37800]", dot: "bg-[#d9a400]" },
  error: { label: "Erreur", pill: "bg-[#fde2e2] text-[#c0262d]", dot: "bg-[#e5484d]" },
};

type View = "journal" | "table";

const time = (v: string) => new Date(v).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateTime = (v: string) =>
  new Date(v).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const dayLabel = (v: string) => {
  const d = new Date(v);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

/** Navigateur lisible à partir du user-agent. */
function device(ua: string | null): string {
  if (!ua) return "—";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl|PostmanRuntime|axios|okhttp/i.test(ua) ? "API" : "Autre";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

function who(log: ActivityLog): string {
  if (log.user) return log.user.name;
  const email = log.meta?.email;
  return typeof email === "string" ? email : "Visiteur";
}

export function Logs() {
  const [view, setView] = useState<View>("journal");
  const [level, setLevel] = useState<LogLevel | "">("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<LogsResponse | null>(null);
  const [error, setError] = useState("");
  const [loadedKey, setLoadedKey] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const key = `${level}|${category}|${from}|${to}|${query}|${page}|${refresh}`;

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (level) params.set("level", level);
    if (category) params.set("category", category);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (query) params.set("q", query);

    let cancelled = false;
    api<LogsResponse>(`/admin/logs?${params}`)
      .then((r) => {
        if (cancelled) return;
        setData(r);
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [level, category, from, to, query, page, key]);

  const loading = loadedKey !== key;
  const stats = data?.stats;
  const logs = data?.logs;
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const filtered = Boolean(level || category || from || to || query);

  // Regroupe les entrées par jour pour la vue Journal.
  const days: { label: string; items: ActivityLog[] }[] = [];
  for (const log of logs?.data ?? []) {
    const label = dayLabel(log.created_at);
    const last = days.at(-1);
    if (last?.label === label) last.items.push(log);
    else days.push({ label, items: [log] });
  }

  return (
    <div className="space-y-6">
      <StatStrip
        items={[
          { label: "Entrées au journal", value: stats?.total ?? "…", icon: Activity, tone: "neutral", hint: `${stats?.today ?? 0} aujourd'hui` },
          { label: "Connexions du jour", value: stats?.logins_today ?? "…", icon: LogIn, tone: "good" },
          { label: "Alertes", value: stats?.warnings ?? "…", icon: AlertTriangle, tone: "warn", hint: "Refus, échecs de connexion" },
          { label: "Erreurs serveur", value: stats?.errors ?? "…", icon: OctagonAlert, tone: stats?.errors ? "bad" : "dark" },
        ]}
      />

      <section className="panel">
        {/* En-tête : titre, choix de la vue, filtres */}
        <div className="flex flex-col gap-4 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Journal d&apos;activité</h2>
              <p className="text-sm text-muted">Connexions, commandes, catalogue, messages… Conservé 90 jours.</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-full bg-chip p-1" role="tablist" aria-label="Affichage">
                {(["journal", "table"] as View[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`h-8 cursor-pointer rounded-full px-4 text-xs font-medium transition ${view === v ? "bg-brand text-white" : "text-ink/75 hover:text-ink"}`}
                  >
                    {v === "journal" ? "Journal" : "Tableau"}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setRefresh((n) => n + 1)} className="btn btn-secondary h-10" disabled={loading}>
                Actualiser
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Niveau">
            {([["", "Tous", stats?.total], ["info", "Info", undefined], ["warning", "Alertes", stats?.warnings], ["error", "Erreurs", stats?.errors]] as const).map(
              ([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={level === value}
                  onClick={() => reset(() => setLevel(value))}
                  className={`h-9 cursor-pointer rounded-full px-3.5 text-xs font-medium transition ${
                    level === value ? "bg-brand text-white" : "border border-line text-ink/80 hover:border-brand/40"
                  }`}
                >
                  {label}
                  {count !== undefined && <span className="ml-1 tabular-nums opacity-75">{count}</span>}
                </button>
              ),
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Utilisateur, e-mail, action, IP…"
              aria-label="Rechercher dans le journal"
              className="input h-10"
            />
            <select value={category} onChange={(e) => reset(() => setCategory(e.target.value))} className="input h-10 lg:w-48" aria-label="Catégorie">
              <option value="">Toutes les catégories</option>
              {Object.entries(CATEGORIES).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                  {stats?.by_category[k] ? ` (${stats.by_category[k]})` : ""}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-muted">
              <CalendarDays size={16} aria-hidden="true" />
              <span className="sr-only">Du</span>
              <input type="date" value={from} max={to || undefined} onChange={(e) => reset(() => setFrom(e.target.value))} className="input h-10" />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted">
              <span>au</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => reset(() => setTo(e.target.value))} className="input h-10" />
            </label>
          </div>
          {filtered && (
            <button
              type="button"
              className="self-start text-sm text-muted underline underline-offset-2 hover:text-ink"
              onClick={() =>
                reset(() => {
                  setLevel("");
                  setCategory("");
                  setFrom("");
                  setTo("");
                  setSearch("");
                  setQuery("");
                })
              }
            >
              Effacer les filtres
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
            {error}
          </p>
        )}

        {logs && logs.data.length === 0 && !loading && <p className="px-7 pb-10 text-center text-sm text-muted">Aucune entrée pour ces filtres.</p>}

        {/* ---------- Vue Journal : fil chronologique par jour ---------- */}
        {view === "journal" && logs && logs.data.length > 0 && (
          <div className={`space-y-8 px-6 pb-2 sm:px-7 ${loading ? "opacity-60" : ""}`}>
            {days.map((day) => (
              <div key={day.label}>
                <h3 className="mb-3 text-[13px] font-medium text-muted first-letter:uppercase">{day.label}</h3>
                <ol className="relative ml-[7px] border-l border-line">
                  {day.items.map((log) => (
                    <li key={log.id} className="relative pb-5 pl-6 last:pb-1">
                      <span className={`absolute top-1.5 -left-[6px] size-[11px] rounded-full ring-4 ring-white ${LEVELS[log.level].dot}`} aria-hidden="true" />
                      <button type="button" onClick={() => setOpen(open === log.id ? null : log.id)} className="w-full cursor-pointer text-left" aria-expanded={open === log.id}>
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="text-xs tabular-nums text-muted">{time(log.created_at)}</span>
                          <span className="text-sm font-medium">{log.description}</span>
                          <span className="pill bg-chip text-ink/70">{CATEGORIES[log.category] ?? log.category}</span>
                        </div>
                        <p className="mt-0.5 text-[13px] text-muted">
                          {who(log)}
                          {log.user && ` · ${ROLE_LABEL[log.user.role] ?? log.user.role}`}
                          {log.ip && ` · ${log.ip}`}
                        </p>
                      </button>
                      {open === log.id && <Details log={log} />}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}

        {/* ---------- Vue Tableau ---------- */}
        {view === "table" && logs && logs.data.length > 0 && (
          <div className="overflow-x-auto px-4 sm:px-6">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr>
                  <th scope="col" className="th">Date</th>
                  <th scope="col" className="th">Niveau</th>
                  <th scope="col" className="th">Catégorie</th>
                  <th scope="col" className="th">Action</th>
                  <th scope="col" className="th">Utilisateur</th>
                  <th scope="col" className="th">Requête</th>
                  <th scope="col" className="th">Statut</th>
                  <th scope="col" className="th">IP</th>
                  <th scope="col" className="th">Appareil</th>
                </tr>
              </thead>
              <tbody className={`divide-y divide-line/70 ${loading ? "opacity-60" : ""}`}>
                {logs.data.map((log) => (
                  <tr key={log.id} className="transition hover:bg-paper/60">
                    <td className="td whitespace-nowrap tabular-nums text-muted">{dateTime(log.created_at)}</td>
                    <td className="td">
                      <span className={`pill ${LEVELS[log.level].pill}`}>{LEVELS[log.level].label}</span>
                    </td>
                    <td className="td text-ink/80">{CATEGORIES[log.category] ?? log.category}</td>
                    <td className="td font-medium">{log.description}</td>
                    <td className="td">
                      <span className="block">{who(log)}</span>
                      {log.user && <span className="text-xs text-muted">{ROLE_LABEL[log.user.role] ?? log.user.role}</span>}
                    </td>
                    <td className="td font-mono text-xs text-ink/70">
                      {log.method ? `${log.method} ${log.path ?? ""}` : "—"}
                    </td>
                    <td className="td tabular-nums text-ink/80">{log.status ?? "—"}</td>
                    <td className="td tabular-nums text-muted">{log.ip ?? "—"}</td>
                    <td className="td whitespace-nowrap text-muted" title={log.user_agent ?? undefined}>
                      {device(log.user_agent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {logs && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 text-sm text-muted sm:px-7">
            <p>
              Affichage <span className="mx-1 rounded-lg bg-chip px-2.5 py-1 text-ink tabular-nums">{logs.data.length}</span> sur {logs.total} entrée
              {logs.total > 1 ? "s" : ""}
            </p>
            {logs.last_page > 1 && (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1 || loading} className="btn btn-secondary h-9">
                  Précédent
                </button>
                <span className="grid size-9 place-items-center rounded-lg bg-brand text-white tabular-nums">{logs.current_page}</span>
                <span className="tabular-nums">/ {logs.last_page}</span>
                <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= logs.last_page || loading} className="btn btn-secondary h-9">
                  Suivant
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Details({ log }: { log: ActivityLog }) {
  const rows: [string, React.ReactNode][] = [
    ["Niveau", <span key="l" className={`pill ${LEVELS[log.level].pill}`}>{LEVELS[log.level].label}</span>],
    ["Requête", log.method ? <code key="r" className="font-mono text-xs">{`${log.method} ${log.path ?? ""}`}</code> : "—"],
    ["Statut HTTP", log.status ?? "—"],
    ["Utilisateur", log.user ? `${log.user.name} (${log.user.email})` : who(log)],
    ["Adresse IP", log.ip ?? "—"],
    ["Appareil", log.user_agent ?? "—"],
    ["Action", <code key="a" className="font-mono text-xs">{log.action}</code>],
  ];
  if (log.meta?.route) rows.push(["Paramètres", <code key="p" className="font-mono text-xs">{JSON.stringify(log.meta.route)}</code>]);

  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2 rounded-xl bg-paper p-4 text-[13px] sm:grid-cols-[auto_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
