"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { EmailLog } from "@/lib/types";

/*
 * Module E-mails : repris de ShopX (GmailSenderCard + EmailTrackingCard),
 * branché sur les mêmes routes de mon-backend :
 * GET /admin/gmail, GET /admin/gmail/connect, GET /admin/emails.
 */

export function Emails() {
  return (
    <div className="space-y-6">
      <GmailSenderCard />
      <EmailTrackingCard />
    </div>
  );
}

/* ============================ GMAIL EXPÉDITEUR ============================ */

interface GmailStatus {
  connected: boolean;
  email: string | null;
  needs_reconnect?: boolean;
  pending_emails?: number;
}

const RESULT_MESSAGES: Record<string, string> = {
  connected: "Gmail connecté : les e-mails de commande partiront depuis ce compte.",
  "missing-permission": "Google n'a pas donné l'autorisation d'envoyer des e-mails. Recommencez et cochez l'accès Gmail.",
  error: "La connexion à Gmail a échoué. Réessayez.",
};

function GmailSenderCard() {
  const [status, setStatus] = useState<GmailStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Résultat du retour Google (/admin?gmail=...)
    const params = new URLSearchParams(window.location.search);
    const result = params.get("gmail");
    if (result) {
      params.delete("gmail");
      params.set("tab", "emails");
      window.history.replaceState({}, document.title, `${window.location.pathname}?${params}`);
    }

    api<GmailStatus>("/admin/gmail")
      .then((data) => {
        setStatus(data);
        if (result) setMessage(RESULT_MESSAGES[result] ?? RESULT_MESSAGES.error);
      })
      .catch((error) => setMessage(errorMessage(error)));
  }, []);

  const connect = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { url } = await api<{ url: string }>("/admin/gmail/connect");
      window.location.href = url; // page d'autorisation Google
    } catch (error) {
      setMessage(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <section className="panel p-6 sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-chip">
            <svg width="26" height="26" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#4285F4" d="M6 40h8V24l-10-7.5V38a2 2 0 0 0 2 2z" />
              <path fill="#34A853" d="M34 40h8a2 2 0 0 0 2-2V16.5L34 24z" />
              <path fill="#FBBC04" d="M34 10v14l10-7.5V12c0-3.7-4.2-5.8-7.2-3.6z" />
              <path fill="#EA4335" d="M14 24V10l10 7.5L34 10v14l-10 7.5z" />
              <path fill="#C5221F" d="M4 12v4.5L14 24V10l-2.8-2.1C8.2 5.7 4 7.8 4 12z" />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-semibold">E-mails de commande</h2>
            <p className="mt-0.5 text-sm text-muted">
              {status === null
                ? "Vérification..."
                : status.connected
                  ? `Envoyés depuis ${status.email}`
                  : status.needs_reconnect
                    ? `L'autorisation Google de ${status.email} a expiré : reconnectez Gmail pour que les e-mails repartent.`
                    : "Aucun compte Gmail connecté : les e-mails de commande ne partent pas."}
            </p>
          </div>
        </div>

        {status?.connected ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-[#e2f3e5] px-4 py-2.5 text-sm font-semibold text-[#1e7b3a]">
            <span className="size-2 rounded-full bg-[#1e7b3a]" />
            Connecté
          </span>
        ) : (
          <button type="button" onClick={connect} disabled={busy || status === null} className="btn btn-primary h-11">
            {status?.needs_reconnect ? "Reconnecter Gmail" : "Connecter Gmail"}
          </button>
        )}
      </div>

      {(status?.pending_emails ?? 0) > 0 && (
        <p role="status" className="mt-4 rounded-xl bg-[#fcf0cf] px-4 py-2.5 text-sm text-ink">
          {status?.pending_emails} e-mail(s) de commande en attente :{" "}
          {status?.connected ? "ils sont en cours de renvoi." : "ils partiront automatiquement dès que Gmail sera reconnecté."}
        </p>
      )}

      {message && (
        <p role="status" className="mt-4 text-sm text-ink/80">
          {message}
        </p>
      )}
    </section>
  );
}

/* ============================ SUIVI DES E-MAILS ============================ */

interface Stats {
  total: number;
  sent: number;
  not_sent: number;
  opened: number;
  not_opened: number;
  open_rate: number;
}

interface EmailsResponse {
  stats: Stats;
  emails: { data: EmailLog[]; current_page: number; last_page: number; total: number };
}

type Filter = "all" | "sent" | "not_sent" | "opened" | "not_opened";

const FILTERS: { key: Filter; label: string; query: string }[] = [
  { key: "all", label: "Tous", query: "" },
  { key: "sent", label: "Reçus", query: "status=sent" },
  { key: "not_sent", label: "Non reçus", query: "status=pending" },
  { key: "opened", label: "Ouverts", query: "opened=1" },
  { key: "not_opened", label: "Non ouverts", query: "opened=0" },
];

const AUDIENCES: Record<EmailLog["audience"], string> = {
  client: "Client",
  vendeur: "Pharmacie",
  admin: "Admin",
};

const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

function EmailTrackingCard() {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<EmailsResponse | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");

  // Requête courante : on charge tant que sa réponse n'est pas arrivée.
  const requestKey = `${filter}|${page}|${query}`;
  const loading = loadedKey !== requestKey;

  // Recherche lancée 400 ms après la dernière frappe.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(FILTERS.find((f) => f.key === filter)?.query ?? "");
    params.set("page", String(page));
    if (query) params.set("q", query);

    const key = `${filter}|${page}|${query}`;
    let cancelled = false;

    api<EmailsResponse>(`/admin/emails?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setData(response);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(key);
      });

    return () => {
      cancelled = true;
    };
  }, [filter, page, query]);

  const stats = data?.stats;
  const emails = data?.emails;

  const counts: Record<Filter, number | undefined> = {
    all: stats?.total,
    sent: stats?.sent,
    not_sent: stats?.not_sent,
    opened: stats?.opened,
    not_opened: stats?.not_opened,
  };

  const chip = (label: string, tone: string) => <span className={`pill ${tone}`}>{label}</span>;

  return (
    <section className="panel">
      <div className="flex flex-col gap-4 p-6 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Suivi des e-mails</h2>
          {stats && <p className="text-sm text-muted">Taux d&apos;ouverture : {stats.open_rate} %</p>}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={filter === f.key}
                onClick={() => {
                  setFilter(f.key);
                  setPage(1);
                }}
                className={`h-9 cursor-pointer rounded-full px-3.5 text-xs font-medium transition ${
                  filter === f.key ? "bg-brand text-white" : "border border-line text-ink/80 hover:border-brand/40"
                }`}
              >
                {f.label}
                <span className="ml-1 tabular-nums opacity-75">{counts[f.key] ?? "…"}</span>
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, email ou n° de commande"
            aria-label="Rechercher un destinataire"
            className="h-10 w-full rounded-full border border-line bg-white px-4 text-sm focus:border-brand/60 focus:outline-none sm:w-60"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="mx-6 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="overflow-x-auto px-4 sm:px-6">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className="th">Destinataire</th>
              <th scope="col" className="th">Email</th>
              <th scope="col" className="th">Rôle</th>
              <th scope="col" className="th">Commande</th>
              <th scope="col" className="th">Reçu</th>
              <th scope="col" className="th">Envoyé le</th>
              <th scope="col" className="th">Ouvert</th>
              <th scope="col" className="th">Ouvert le</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-line/70 ${loading ? "opacity-60" : ""}`}>
            {emails?.data.map((log) => (
              <tr key={log.id} className="transition hover:bg-paper/60">
                <td className="td font-medium">{log.user?.name ?? "Compte supprimé"}</td>
                <td className="td text-ink/80">{log.email}</td>
                <td className="td text-ink/80">{AUDIENCES[log.audience]}</td>
                <td className="td tabular-nums text-ink/80">{log.order_id ? `#${log.order_id}` : "—"}</td>
                <td className="td">
                  {log.status === "sent"
                    ? chip("Oui", "bg-[#e2f3e5] text-[#1e7b3a]")
                    : chip(log.status === "failed" ? "Abandonné" : "Non", "bg-[#fde2e2] text-[#c0262d]")}
                </td>
                <td className="td tabular-nums text-muted">
                  {log.status === "sent" ? formatDate(log.sent_at) : `${log.attempts} essai${log.attempts > 1 ? "s" : ""}`}
                </td>
                <td className="td">
                  {log.opened_at ? (
                    chip(log.open_count > 1 ? `Oui (${log.open_count}×)` : "Oui", "bg-lime-soft text-brand")
                  ) : log.status === "sent" ? (
                    chip("Non", "border border-line text-muted")
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="td tabular-nums text-muted">{formatDate(log.opened_at)}</td>
              </tr>
            ))}

            {!loading && emails?.data.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                  Aucun e-mail pour ce filtre.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {emails && (
        <div className="flex items-center justify-between px-6 py-5 text-sm text-muted sm:px-7">
          <p>
            Affichage <span className="mx-1 rounded-lg bg-chip px-2.5 py-1 text-ink tabular-nums">{emails.data.length}</span> sur {emails.total} e-mail
            {emails.total > 1 ? "s" : ""}
          </p>
          {emails.last_page > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1 || loading} className="btn btn-secondary h-9">
                Précédent
              </button>
              <span className="grid size-9 place-items-center rounded-lg bg-brand text-white tabular-nums">{emails.current_page}</span>
              <span className="tabular-nums">/ {emails.last_page}</span>
              <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= emails.last_page || loading} className="btn btn-secondary h-9">
                Suivant
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
