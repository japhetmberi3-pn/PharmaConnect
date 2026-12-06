"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Inbox, Star } from "lucide-react";
import { FEEDBACK_STATUS, FEEDBACK_TYPES } from "@/app/retours/FeedbackPage";
import { Stars } from "@/components/Stars";
import { StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, ROLE_LABEL } from "@/lib/format";
import type { Feedback, FeedbackStatus, FeedbackType } from "@/lib/types";

/* Retours des utilisateurs (admin) : GET /admin/feedback, PATCH /admin/feedback/{id}. */

interface FeedbackResponse {
  stats: { total: number; new: number; in_progress: number; resolved: number; average_rating: number; by_type: Record<string, number> };
  feedback: { data: Feedback[]; current_page: number; last_page: number; total: number };
}

export function AdminFeedback() {
  const [status, setStatus] = useState<FeedbackStatus | "">("");
  const [type, setType] = useState<FeedbackType | "">("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<FeedbackResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    if (type) params.set("type", type);
    if (query) params.set("q", query);
    let cancelled = false;
    api<FeedbackResponse>(`/admin/feedback?${params}`)
      .then((r) => !cancelled && (setData(r), setError("")))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [status, type, query, page, tick]);

  const stats = data?.stats;
  const list = data?.feedback;

  return (
    <div className="space-y-6">
      <StatStrip
        items={[
          { label: "Nouveaux retours", value: stats?.new ?? "…", icon: Inbox, tone: stats?.new ? "warn" : "neutral" },
          { label: "En cours", value: stats?.in_progress ?? "…", icon: Clock, tone: "neutral" },
          { label: "Traités", value: stats?.resolved ?? "…", icon: CheckCircle2, tone: "good" },
          { label: "Satisfaction moyenne", value: stats?.average_rating ? `${stats.average_rating} / 5` : "—", icon: Star, tone: "dark" },
        ]}
      />

      <section className="panel">
        <div className="flex flex-col gap-4 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Retours des utilisateurs</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Message, nom ou e-mail"
              aria-label="Rechercher un retour"
              className="input h-10 sm:w-72"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([["", "Tous", stats?.total], ["new", "Nouveaux", stats?.new], ["in_progress", "En cours", stats?.in_progress], ["resolved", "Traités", stats?.resolved]] as const).map(
              ([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={status === value}
                  onClick={() => {
                    setStatus(value);
                    setPage(1);
                  }}
                  className={`h-9 cursor-pointer rounded-full px-3.5 text-xs font-medium transition ${
                    status === value ? "bg-brand text-white" : "border border-line text-ink/80 hover:border-brand/40"
                  }`}
                >
                  {label}
                  <span className="ml-1 tabular-nums opacity-75">{count ?? "…"}</span>
                </button>
              ),
            )}
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value as FeedbackType | "");
                setPage(1);
              }}
              className="input ml-auto h-9 w-auto"
              aria-label="Type de retour"
            >
              <option value="">Tous les types</option>
              {FEEDBACK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                  {stats?.by_type[t.value] ? ` (${stats.by_type[t.value]})` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p role="alert" className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
            {error}
          </p>
        )}

        {list && list.data.length === 0 && <p className="px-7 pb-10 text-center text-sm text-muted">Aucun retour pour ce filtre.</p>}

        <ul className="divide-y divide-line/70">
          {list?.data.map((f) => (
            <FeedbackRow key={f.id} feedback={f} onSaved={() => setTick((n) => n + 1)} />
          ))}
        </ul>

        {list && list.last_page > 1 && (
          <div className="flex items-center justify-end gap-2 px-6 py-5 text-sm text-muted">
            <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} className="btn btn-secondary h-9">
              Précédent
            </button>
            <span className="grid size-9 place-items-center rounded-lg bg-brand text-white tabular-nums">{list.current_page}</span>
            <span className="tabular-nums">/ {list.last_page}</span>
            <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= list.last_page} className="btn btn-secondary h-9">
              Suivant
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function FeedbackRow({ feedback: f, onSaved }: { feedback: Feedback; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState(f.admin_reply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const TypeIcon = FEEDBACK_TYPES.find((t) => t.value === f.type)?.icon;

  const save = async (body: { status?: FeedbackStatus; admin_reply?: string }) => {
    setBusy(true);
    setError("");
    try {
      await api(`/admin/feedback/${f.id}`, "PATCH", body);
      onSaved();
      setOpen(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="px-6 py-5 sm:px-7">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {TypeIcon && (
          <span className="grid size-9 place-items-center rounded-full bg-chip text-brand">
            <TypeIcon size={16} aria-hidden="true" />
          </span>
        )}
        <span className="text-sm font-medium">{FEEDBACK_TYPES.find((t) => t.value === f.type)?.label}</span>
        <span className={`pill ${FEEDBACK_STATUS[f.status].pill}`}>{FEEDBACK_STATUS[f.status].label}</span>
        {f.rating && <Stars value={f.rating} size={14} />}
        <span className="ml-auto text-xs text-muted">{formatDate(f.created_at, true)}</span>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {f.user ? `${f.user.name} · ${ROLE_LABEL[f.user.role] ?? f.user.role}` : `${f.name ?? "Visiteur"} · visiteur`}
        {f.email && ` · ${f.email}`}
        {f.page && ` · depuis ${f.page}`}
      </p>
      <p className="mt-2 text-sm whitespace-pre-line text-ink/90">{f.message}</p>

      {f.admin_reply && !open && (
        <div className="mt-3 rounded-xl bg-lime-soft px-4 py-3 text-sm">
          <p className="text-xs font-medium text-brand">Votre réponse · {formatDate(f.replied_at)}</p>
          <p className="mt-1 whitespace-pre-line">{f.admin_reply}</p>
        </div>
      )}

      {open ? (
        <div className="mt-3 space-y-3">
          <textarea
            rows={3}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Votre réponse (visible par l'utilisateur dans « Mes retours »)"
            className="input min-h-24 py-3"
            aria-label="Réponse"
          />
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !reply.trim()} onClick={() => save({ admin_reply: reply.trim() })} className="btn btn-primary h-9">
              Envoyer la réponse
            </button>
            <button type="button" disabled={busy || !reply.trim()} onClick={() => save({ admin_reply: reply.trim(), status: "resolved" })} className="btn btn-lime h-9">
              Répondre et clore
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost h-9">
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary h-9">
            {f.admin_reply ? "Modifier la réponse" : "Répondre"}
          </button>
          {f.status !== "in_progress" && f.status !== "resolved" && (
            <button type="button" disabled={busy} onClick={() => save({ status: "in_progress" })} className="btn btn-ghost h-9">
              Prendre en charge
            </button>
          )}
          {f.status !== "resolved" ? (
            <button type="button" disabled={busy} onClick={() => save({ status: "resolved" })} className="btn btn-ghost h-9">
              Marquer comme traité
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => save({ status: "in_progress" })} className="btn btn-ghost h-9">
              Rouvrir
            </button>
          )}
        </div>
      )}
    </li>
  );
}
