"use client";

import { useEffect, useState } from "react";
import { Download, FilePlus2, History, PencilLine, Trash2, Users, X } from "lucide-react";
import { StatStrip } from "@/components/ui";
import { API_URL, APP_ID, api, errorMessage, getToken } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import type { AuditEvent, AuditLog } from "@/lib/types";

/*
 * Journal d'audit : GET /admin/audit, GET /admin/audit/export (CSV).
 * Qui a fait quoi, quand, sur quel élément, avec les valeurs avant / après.
 */

interface AuditResponse {
  stats: { total: number; today: number; actors_today: number; deleted: number; types: string[] };
  logs: { data: AuditLog[]; current_page: number; last_page: number; total: number };
}

const EVENTS: Record<AuditEvent, { label: string; pill: string }> = {
  created: { label: "Création", pill: "bg-[#e2f3e5] text-[#1e7b3a]" },
  updated: { label: "Modification", pill: "bg-[#fbf2b8] text-[#a37800]" },
  deleted: { label: "Suppression", pill: "bg-[#fde2e2] text-[#c0262d]" },
};

const TYPES: Record<string, string> = {
  Order: "Commande",
  Product: "Médicament",
  Shop: "Pharmacie",
  User: "Utilisateur",
  Review: "Avis",
  PaymentMethod: "Mode de paiement",
  Message: "Message",
  Conversation: "Conversation",
  Feedback: "Retour",
};

const FIELDS: Record<string, string> = {
  status: "Statut",
  payment_status: "Paiement",
  payment_method: "Mode de paiement",
  paid_at: "Payée le",
  order_type: "Type",
  name: "Nom",
  description: "Description",
  price: "Prix",
  stock: "Stock",
  role: "Rôle",
  email: "E-mail",
  email_verified_at: "E-mail vérifié le",
  profile_photo: "Photo",
  rating: "Note",
  comment: "Commentaire",
  enabled: "Activé",
  position: "Ordre",
  admin_reply: "Réponse",
  replied_at: "Répondu le",
  type: "Type",
  message: "Message",
  phone: "Téléphone",
  city: "Ville",
  neighborhood: "Quartier",
  address: "Adresse",
  address_details: "Complément",
  recipient_name: "Destinataire",
  user_id: "Utilisateur",
  shop_id: "Pharmacie",
  product_id: "Produit",
  conversation_id: "Conversation",
  sender_id: "Expéditeur",
};

const dateTime = (v: string) =>
  new Date(v).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "boolean" ? (v ? "oui" : "non") : String(v));

/** Liste des changements « champ : avant → après ». */
function Changes({ log }: { log: AuditLog }) {
  const [open, setOpen] = useState(false);
  const keys = Array.from(new Set([...Object.keys(log.old_values ?? {}), ...Object.keys(log.new_values ?? {})])).filter((k) => k !== "id");
  if (keys.length === 0) return <span className="text-muted">—</span>;

  const visible = open || log.event === "updated" ? keys : keys.slice(0, 3);

  return (
    <div className="space-y-0.5 text-[13px]">
      {visible.map((k) => (
        <div key={k} className="flex flex-wrap gap-x-1.5">
          <span className="text-muted">{FIELDS[k] ?? k} :</span>
          {log.event === "updated" ? (
            <>
              <span className="text-red-700 line-through decoration-red-300">{show(log.old_values?.[k])}</span>
              <span className="text-muted">→</span>
              <span className="font-medium text-[#1e7b3a]">{show(log.new_values?.[k])}</span>
            </>
          ) : (
            <span className="max-w-[260px] truncate">{show((log.new_values ?? log.old_values)?.[k])}</span>
          )}
        </div>
      ))}
      {visible.length < keys.length && (
        <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted underline underline-offset-2 hover:text-ink">
          + {keys.length - visible.length} champ{keys.length - visible.length > 1 ? "s" : ""}
        </button>
      )}
    </div>
  );
}

export function AdminAudit() {
  const [event, setEvent] = useState<AuditEvent | "">("");
  const [type, setType] = useState("");
  const [subject, setSubject] = useState<{ type: string; id: number; label: string } | null>(null);
  const [actor, setActor] = useState<{ id: number; name: string } | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditResponse | null>(null);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [loadedKey, setLoadedKey] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams();
  if (event) params.set("event", event);
  if (subject) {
    params.set("type", subject.type);
    params.set("id", String(subject.id));
  } else if (type) params.set("type", type);
  if (actor) params.set("user_id", String(actor.id));
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (query) params.set("q", query);
  const filters = params.toString();
  const key = `${filters}|${page}`;

  useEffect(() => {
    let cancelled = false;
    const p = new URLSearchParams(filters);
    p.set("page", String(page));
    api<AuditResponse>(`/admin/audit?${p}`)
      .then((r) => !cancelled && (setData(r), setError("")))
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoadedKey(`${filters}|${page}`));
    return () => {
      cancelled = true;
    };
  }, [filters, page]);

  const loading = loadedKey !== key;
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/admin/audit/export?${filters}`, {
        headers: { Authorization: `Bearer ${getToken() ?? ""}`, "X-App": APP_ID },
      });
      if (!res.ok) throw new Error(`Export impossible (${res.status}).`);
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `audit-${new Date().toISOString().slice(0, 10)}.csv` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const stats = data?.stats;
  const logs = data?.logs;
  const filtered = Boolean(event || type || subject || actor || from || to || query);

  return (
    <div className="space-y-6">
      <StatStrip
        items={[
          { label: "Opérations auditées", value: stats?.total ?? "…", icon: History, tone: "neutral", hint: `${stats?.today ?? 0} aujourd'hui` },
          { label: "Membres actifs aujourd'hui", value: stats?.actors_today ?? "…", icon: Users, tone: "good" },
          { label: "Créations et modifications", value: stats ? stats.total - stats.deleted : "…", icon: PencilLine, tone: "dark" },
          { label: "Suppressions", value: stats?.deleted ?? "…", icon: Trash2, tone: stats?.deleted ? "bad" : "neutral" },
        ]}
      />

      <section className="panel">
        <div className="flex flex-col gap-4 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Journal d&apos;audit</h2>
              <p className="text-sm text-muted">Qui a fait quoi, quand, et sur quel élément. Les entrées ne peuvent être ni modifiées ni supprimées.</p>
            </div>
            <button type="button" onClick={exportCsv} disabled={exporting} className="btn btn-secondary h-10 gap-2">
              <Download size={16} aria-hidden="true" />
              {exporting ? "Export…" : "Exporter (CSV)"}
            </button>
          </div>

          {(subject || actor) && (
            <div className="flex flex-wrap gap-2">
              {subject && (
                <span className="inline-flex items-center gap-2 rounded-full bg-lime-soft px-3 py-1.5 text-sm text-brand">
                  Historique : {TYPES[subject.type] ?? subject.type} · {subject.label}
                  <button type="button" onClick={() => reset(() => setSubject(null))} aria-label="Retirer ce filtre" className="cursor-pointer">
                    <X size={14} />
                  </button>
                </span>
              )}
              {actor && (
                <span className="inline-flex items-center gap-2 rounded-full bg-lime-soft px-3 py-1.5 text-sm text-brand">
                  Actions de {actor.name}
                  <button type="button" onClick={() => reset(() => setActor(null))} aria-label="Retirer ce filtre" className="cursor-pointer">
                    <X size={14} />
                  </button>
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Action">
            {(["", "created", "updated", "deleted"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={event === value}
                onClick={() => reset(() => setEvent(value))}
                className={`h-9 cursor-pointer rounded-full px-3.5 text-xs font-medium transition ${
                  event === value ? "bg-brand text-white" : "border border-line text-ink/80 hover:border-brand/40"
                }`}
              >
                {value ? EVENTS[value].label + "s" : "Toutes les actions"}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Auteur, e-mail ou élément (ex. Commande #12)"
              aria-label="Rechercher dans l'audit"
              className="input h-10"
            />
            <select value={type} disabled={Boolean(subject)} onChange={(e) => reset(() => setType(e.target.value))} className="input h-10 lg:w-48" aria-label="Type d'élément">
              <option value="">Tous les éléments</option>
              {(stats?.types ?? []).map((t) => (
                <option key={t} value={t}>
                  {TYPES[t] ?? t}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-muted">
              <span>Du</span>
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
                  setEvent("");
                  setType("");
                  setSubject(null);
                  setActor(null);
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

        <div className="overflow-x-auto px-4 sm:px-6">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead>
              <tr>
                <th scope="col" className="th">Date</th>
                <th scope="col" className="th">Auteur</th>
                <th scope="col" className="th">Action</th>
                <th scope="col" className="th">Élément</th>
                <th scope="col" className="th">Changements</th>
                <th scope="col" className="th">IP</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-line/70 align-top ${loading ? "opacity-60" : ""}`}>
              {logs?.data.map((log) => (
                <tr key={log.id} className="transition hover:bg-paper/60">
                  <td className="td whitespace-nowrap tabular-nums text-muted">{dateTime(log.created_at)}</td>
                  <td className="td">
                    {log.user_id ? (
                      <button
                        type="button"
                        onClick={() => reset(() => setActor({ id: log.user_id!, name: log.actor_name ?? `#${log.user_id}` }))}
                        className="cursor-pointer text-left font-medium hover:underline"
                        title="Voir toutes ses actions"
                      >
                        {log.actor_name ?? `Compte #${log.user_id}`}
                      </button>
                    ) : (
                      <span className="font-medium text-muted">{log.actor_name ?? "Système"}</span>
                    )}
                    <span className="block text-xs text-muted">
                      {[log.actor_role && (ROLE_LABEL[log.actor_role as keyof typeof ROLE_LABEL] ?? log.actor_role), log.actor_email].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td className="td">
                    <span className={`pill ${EVENTS[log.event].pill}`}>
                      {log.event === "created" ? <FilePlus2 size={12} /> : log.event === "updated" ? <PencilLine size={12} /> : <Trash2 size={12} />}
                      {EVENTS[log.event].label}
                    </span>
                  </td>
                  <td className="td">
                    <span className="block text-xs text-muted">{TYPES[log.auditable_type] ?? log.auditable_type}</span>
                    <button
                      type="button"
                      onClick={() => reset(() => setSubject({ type: log.auditable_type, id: log.auditable_id, label: log.auditable_label ?? `#${log.auditable_id}` }))}
                      className="cursor-pointer text-left font-medium hover:underline"
                      title="Voir l'historique de cet élément"
                    >
                      {log.auditable_label ?? `#${log.auditable_id}`}
                    </button>
                  </td>
                  <td className="td">
                    <Changes log={log} />
                  </td>
                  <td className="td tabular-nums text-muted" title={log.url ?? undefined}>
                    {log.ip ?? "—"}
                  </td>
                </tr>
              ))}
              {!loading && logs?.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                    Aucune opération pour ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {logs && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 text-sm text-muted sm:px-7">
            <p>
              Affichage <span className="mx-1 rounded-lg bg-chip px-2.5 py-1 text-ink tabular-nums">{logs.data.length}</span> sur {logs.total} opération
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
