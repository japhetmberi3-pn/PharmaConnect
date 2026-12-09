"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Clock, Mail, MessageCircle, Phone, Plus, Store, UserRound, Wallet } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { Alert, Field, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, timeAgo } from "@/lib/format";
import { useSiteInfo } from "@/lib/site";

type Message = { id: number; author_type: "requester" | "staff"; author_name: string; body: string; created_at: string };
type Ticket = { id: number; reference: string; subject: string; category_label: string; status: string; last_message_at: string | null; created_at: string; messages: Message[] | null };

const STATUS: Record<string, [string, string]> = {
  open: ["Envoyée", "bg-amber-50 text-amber-800"],
  in_progress: ["En cours", "bg-sky-50 text-sky-800"],
  waiting: ["Réponse reçue", "bg-brand-soft text-brand"],
  resolved: ["Résolue", "bg-emerald-50 text-emerald-800"],
  closed: ["Fermée", "bg-chip text-muted"],
};

/**
 * Centre d'aide : ouvert à tous (contacts du support, sujets fréquents, FAQ).
 * Écrire au support et suivre ses demandes : réservé aux comptes connectés.
 */
export function Assistance() {
  const { user, ready } = useAuth();
  const info = useSiteInfo();
  const s = info?.settings;
  const faq = info?.faq ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <section className="overflow-hidden rounded-3xl bg-brand px-6 py-10 text-white sm:px-10">
        <p className="text-[12px] font-semibold tracking-[0.12em] text-lime uppercase">Assistance</p>
        <h1 className="mt-2 text-[30px] leading-tight font-semibold tracking-tight sm:text-[36px]">Comment pouvons-nous vous aider ?</h1>
        <p className="mt-2 max-w-2xl text-white/75">Une réservation, votre compte, votre pharmacie ou un paiement : l’équipe {s?.platform_name ?? "PharmaConnect"} vous répond.</p>
        {s?.support_phone || s?.support_whatsapp || s?.support_email ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {s.support_phone && <ContactCard icon={Phone} label="Téléphone" value={s.support_phone} href={`tel:${s.support_phone.replace(/\s/g, "")}`} />}
            {s.support_whatsapp && <ContactCard icon={MessageCircle} label="WhatsApp" value={s.support_whatsapp} href={`https://wa.me/${s.support_whatsapp.replace(/[^0-9]/g, "")}`} />}
            {s.support_email && <ContactCard icon={Mail} label="E-mail" value={s.support_email} href={`mailto:${s.support_email}`} />}
          </div>
        ) : (
          <a href="#mes-demandes" className="btn btn-lime mt-6 h-11 px-6">
            <Mail size={16} /> Écrivez-nous
          </a>
        )}
        {s?.support_hours && (
          <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-white/75">
            <Clock size={15} className="text-lime" /> {s.support_hours}
          </p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-lg font-semibold">Sujets fréquents</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TOPICS.map((t) => (
            <a key={t.title} href={user ? "#mes-demandes" : `/connexion?next=/assistance`} className="panel group p-5 transition hover:ring-1 hover:ring-brand/30">
              <t.icon size={22} className="text-brand" />
              <p className="mt-3 font-medium">{t.title}</p>
              <p className="mt-1 text-sm text-muted">{t.text}</p>
            </a>
          ))}
        </div>
      </section>

      {faq.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Questions fréquentes</h2>
            <Link href="/faq" className="text-sm text-muted hover:text-ink">
              Tout voir
            </Link>
          </div>
          <div className="panel divide-y divide-line">
            {faq.slice(0, 5).map((q) => (
              <details key={q.slug} className="px-5 py-4">
                <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">{q.title}</summary>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{q.body}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section id="mes-demandes" className="mt-10 scroll-mt-24">
        {!ready ? (
          <Spinner rows={2} />
        ) : user ? (
          <Desk />
        ) : (
          <div className="panel flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <p className="font-semibold">Écrire au support et suivre vos demandes</p>
              <p className="mt-1 text-sm text-muted">Connectez-vous pour envoyer une demande et retrouver les réponses de l’équipe ici.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/connexion?next=/assistance" className="btn btn-primary">
                Se connecter
              </Link>
              <Link href="/inscription" className="btn btn-secondary">
                Créer un compte
              </Link>
              <Link href="/retours" className="btn btn-ghost">
                Donner un retour sans compte
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const TOPICS: { icon: typeof Phone; title: string; text: string }[] = [
  { icon: ClipboardList, title: "Ma réservation", text: "Suivi, annulation, retrait en pharmacie." },
  { icon: UserRound, title: "Mon compte", text: "Connexion, mot de passe, informations." },
  { icon: Store, title: "Ma pharmacie", text: "Catalogue, stocks, certification, abonnement." },
  { icon: Wallet, title: "Paiement", text: "Moyens de paiement et reçus." },
];

function ContactCard({ icon: Icon, label, value, href }: { icon: typeof Phone; label: string; value: string; href: string }) {
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="rounded-2xl bg-white/10 p-4 transition hover:bg-white/15">
      <Icon size={18} className="text-lime" />
      <span className="mt-2 block text-xs text-white/60">{label}</span>
      <span className="block truncate font-medium">{value}</span>
    </a>
  );
}

function Desk() {
  const params = useSearchParams();
  const [data, setData] = useState<{ tickets: Ticket[]; categories: Record<string, string> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(() => Number(params.get("ticket")) || null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    api<{ tickets: Ticket[]; categories: Record<string, string> }>("/support/tickets").then(setData).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Mes demandes</h2>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> Nouvelle demande
        </button>
      </div>

      {creating && <NewTicket categories={data.categories} onDone={(id) => { setCreating(false); setOpen(id); load(); }} onCancel={() => setCreating(false)} />}

      {data.tickets.length === 0 && !creating ? (
        <div className="panel p-8 text-center">
          <p className="font-medium">Aucune demande pour l’instant</p>
          <p className="mt-1 text-sm text-muted">Cliquez sur « Nouvelle demande » : la réponse du support apparaîtra ici et dans vos notifications.</p>
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {data.tickets.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setOpen(open === t.id ? null : t.id)} className="flex w-full cursor-pointer flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-paper/60">
                <span className="min-w-0 flex-1">
                  <span className="font-mono text-xs text-muted">{t.reference}</span>
                  <span className="block font-medium">{t.subject}</span>
                  <span className="text-xs text-muted">
                    {t.category_label} · {timeAgo(t.last_message_at ?? t.created_at)}
                  </span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[t.status]?.[1]}`}>{STATUS[t.status]?.[0] ?? t.status}</span>
              </button>
              {open === t.id && <Conversation id={t.id} onChange={load} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Conversation({ id, onChange }: { id: number; onChange: () => void }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ ticket: Ticket }>(`/support/tickets/${id}`).then((r) => setTicket(r.ticket)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ticket: Ticket }>(`/support/tickets/${id}/reply`, "POST", { body });
      setTicket(r.ticket);
      setBody("");
      onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!ticket) return <div className="px-5 pb-4">{error ? <Alert>{error}</Alert> : <Spinner rows={2} />}</div>;

  return (
    <div className="space-y-3 border-t border-line bg-paper/40 px-5 py-4">
      {(ticket.messages ?? []).map((m) => (
        <div key={m.id} className={`flex ${m.author_type === "staff" ? "justify-start" : "justify-end"}`}>
          <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.author_type === "staff" ? "bg-white ring-1 ring-line" : "bg-brand text-white"}`}>
            <p className={`mb-1 text-[11px] ${m.author_type === "staff" ? "text-muted" : "text-white/70"}`}>
              {m.author_type === "staff" ? m.author_name : "Vous"} · {formatDate(m.created_at, true)}
            </p>
            <p className="whitespace-pre-line">{m.body}</p>
          </div>
        </div>
      ))}
      {ticket.status === "closed" ? (
        <p className="text-sm text-muted">Demande fermée : ouvrez une nouvelle demande si besoin.</p>
      ) : (
        <form onSubmit={send} className="flex gap-2">
          <textarea className="input" rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Votre réponse" required minLength={2} />
          <button type="submit" className="btn btn-primary self-end" disabled={busy}>
            Envoyer
          </button>
        </form>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

function NewTicket({ categories, onDone, onCancel }: { categories: Record<string, string>; onDone: (id: number) => void; onCancel: () => void }) {
  const [f, setF] = useState({ subject: "", category: Object.keys(categories)[0] ?? "autre", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ ticket: Ticket }>("/support/tickets", "POST", f);
      onDone(r.ticket.id);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel mb-6 space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Field label="Sujet">
          <input className="input h-10" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} required minLength={4} maxLength={200} />
        </Field>
        <Field label="Catégorie">
          <select className="input h-10" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {Object.entries(categories).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Votre message">
        <textarea className="input" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} required minLength={10} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Annuler
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Envoi…" : "Envoyer ma demande"}
        </button>
      </div>
    </form>
  );
}
