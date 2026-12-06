"use client";

import { useCallback, useEffect, useState } from "react";
import { Bug, Heart, Lightbulb, MessageSquareWarning, MoreHorizontal } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { StarInput, Stars } from "@/components/Stars";
import { Alert, Field, PageTitle } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Feedback, FeedbackType } from "@/lib/types";

/*
 * Retours sur la plateforme : formulaire (visiteur ou connecté) + historique
 * des retours envoyés avec la réponse de l'équipe. POST /feedback, GET /feedback/mine.
 */

export const FEEDBACK_TYPES: { value: FeedbackType; label: string; icon: typeof Bug }[] = [
  { value: "suggestion", label: "Suggestion", icon: Lightbulb },
  { value: "bug", label: "Problème technique", icon: Bug },
  { value: "plainte", label: "Réclamation", icon: MessageSquareWarning },
  { value: "compliment", label: "Compliment", icon: Heart },
  { value: "autre", label: "Autre", icon: MoreHorizontal },
];

export const FEEDBACK_STATUS: Record<Feedback["status"], { label: string; pill: string }> = {
  new: { label: "Reçu", pill: "bg-chip text-ink/75" },
  in_progress: { label: "En cours", pill: "bg-[#fbf2b8] text-[#a37800]" },
  resolved: { label: "Traité", pill: "bg-[#e2f3e5] text-[#1e7b3a]" },
};

const SATISFACTION = ["", "Très déçu", "Déçu", "Correct", "Satisfait", "Très satisfait"];

export function FeedbackPage() {
  const { user, ready } = useAuth();
  const [type, setType] = useState<FeedbackType>("suggestion");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [mine, setMine] = useState<Feedback[] | null>(null);

  const loadMine = useCallback(() => {
    api<Feedback[]>("/feedback/mine")
      .then(setMine)
      .catch(() => setMine([]));
  }, []);

  useEffect(() => {
    if (user) loadMine();
  }, [user, loadMine]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError("");
    setSent("");
    try {
      const r = await api<{ message: string }>("/feedback", "POST", {
        type,
        rating: rating || null,
        message,
        page: document.referrer ? new URL(document.referrer).pathname : null,
        ...(user ? {} : { name, email }),
      });
      setSent(r.message);
      setMessage("");
      setRating(0);
      if (user) loadMine();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Donner un retour" />
      <p className="-mt-4 max-w-2xl text-sm text-muted">
        Une idée, un problème, une réclamation ou un compliment ? Écrivez-nous : chaque retour est lu par l&apos;équipe PharmaConnect, et la réponse
        s&apos;affiche ici.
      </p>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="panel space-y-5 p-6 sm:p-7">
          <div>
            <p className="label">Type de retour</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {FEEDBACK_TYPES.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={type === t.value}
                    onClick={() => setType(t.value)}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm transition ${
                      type === t.value ? "bg-brand text-white" : "border border-line text-ink/80 hover:border-brand/40"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="label">Votre satisfaction générale (facultatif)</p>
            <div className="mt-1 flex items-center gap-3">
              <StarInput value={rating} onChange={setRating} />
              <span className="text-sm text-muted">{SATISFACTION[rating]}</span>
            </div>
          </div>

          <Field label="Votre message" hint="2 000 caractères maximum.">
            <textarea
              required
              minLength={5}
              maxLength={2000}
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Dites-nous ce qui vous a plu, ce qui manque ou ce qui ne fonctionne pas…"
              className="input min-h-36 py-3"
            />
          </Field>

          {ready && !user && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Votre nom">
                <input required value={name} onChange={(e) => setName(e.target.value)} className="input h-10" autoComplete="name" />
              </Field>
              <Field label="Votre e-mail" hint="Pour vous répondre.">
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input h-10" autoComplete="email" />
              </Field>
            </div>
          )}

          {error && <Alert>{error}</Alert>}
          {sent && <Alert tone="success">{sent}</Alert>}

          <button disabled={sending} className="btn btn-primary h-11 w-full sm:w-auto sm:px-8">
            {sending ? "Envoi…" : "Envoyer mon retour"}
          </button>
        </form>

        <section className="panel h-fit">
          <h2 className="px-6 pt-6 text-lg font-semibold">Mes retours</h2>
          {!user ? (
            <p className="px-6 pt-2 pb-6 text-sm text-muted">Connectez-vous pour suivre vos retours et voir les réponses de l&apos;équipe.</p>
          ) : !mine ? (
            <p className="px-6 pt-2 pb-6 text-sm text-muted">Chargement…</p>
          ) : mine.length === 0 ? (
            <p className="px-6 pt-2 pb-6 text-sm text-muted">Vous n&apos;avez encore envoyé aucun retour.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line/70">
              {mine.map((f) => (
                <li key={f.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{FEEDBACK_TYPES.find((t) => t.value === f.type)?.label}</span>
                    <span className={`pill ${FEEDBACK_STATUS[f.status].pill}`}>{FEEDBACK_STATUS[f.status].label}</span>
                    {f.rating && <Stars value={f.rating} size={13} />}
                    <span className="ml-auto text-xs text-muted">{formatDate(f.created_at)}</span>
                  </div>
                  <p className="mt-2 text-sm whitespace-pre-line text-ink/85">{f.message}</p>
                  {f.admin_reply && (
                    <div className="mt-3 rounded-xl bg-lime-soft px-4 py-3 text-sm">
                      <p className="text-xs font-medium text-brand">Réponse de l&apos;équipe · {formatDate(f.replied_at)}</p>
                      <p className="mt-1 whitespace-pre-line">{f.admin_reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
