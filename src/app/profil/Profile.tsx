"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ImagePicker } from "@/components/ImagePicker";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Field } from "@/components/ui";
import { PasswordInput } from "@/components/PasswordInput";
import { api, errorMessage } from "@/lib/api";
import { formatDate, ROLE_LABEL } from "@/lib/format";
import type { User } from "@/lib/types";

/*
 * Mon profil : photo de profil (choisie, changée ou retirée tout de suite)
 * informations du compte et changement de mot de passe.
 */
export function Profile() {
  return (
    <RequireAuth>
      <ProfileContent />
    </RequireAuth>
  );
}

function ProfileContent() {
  const { user, updateUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!user) return null;

  async function send(file: File | null) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      let r: { user: User };
      if (file) {
        const form = new FormData();
        form.append("profile_photo", file);
        r = await api<{ user: User }>("/profile/photo", "POST", form);
      } else {
        r = await api<{ user: User }>("/profile/photo", "DELETE");
      }
      updateUser(r.user);
      setDone(file ? "Photo de profil enregistrée." : "Photo de profil retirée.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-[26px] font-semibold tracking-tight">Mon profil</h1>
      <p className="mt-1.5 text-[15px] text-muted">Votre photo apparaît dans l’en-tête, la messagerie et vos échanges avec les pharmacies.</p>

      <section className="panel mt-6 p-6">
        <ImagePicker label="Photo de profil" shape="round" current={user.profile_photo_url} busy={busy} onPick={(f) => send(f)} onRemove={() => send(null)} />
        {error && (
          <div className="mt-4">
            <Alert>{error}</Alert>
          </div>
        )}
        {done && (
          <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#1e7b3a]" role="status">
            <CheckCircle2 size={16} /> {done}
          </p>
        )}
      </section>

      <section className="panel mt-6 p-6">
        <h2 className="text-sm font-medium">Compte</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Nom</dt>
            <dd className="mt-0.5 font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted">E-mail</dt>
            <dd className="mt-0.5 break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Rôle</dt>
            <dd className="mt-0.5">{ROLE_LABEL[user.role]}</dd>
          </div>
          {user.created_at && (
            <div>
              <dt className="text-muted">Membre depuis</dt>
              <dd className="mt-0.5">{formatDate(user.created_at)}</dd>
            </div>
          )}
        </dl>
      </section>

      <Link href="/notifications?tab=reglages" className="panel mb-5 flex items-center gap-3 p-5 hover:bg-paper/60">
        <BellRing size={20} className="shrink-0 text-[#1e7b3a]" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Notifications et alertes</span>
          <span className="block text-sm text-muted">Alertes sur cet appareil, catégories (commandes, messages…)</span>
        </span>
        <span className="text-muted">›</span>
      </Link>
      <PasswordSection />
    </div>
  );
}

/** Changer son mot de passe (par exemple celui remis par l'équipe PharmaConnect à un pharmacien). */
function PasswordSection() {
  const empty = { current_password: "", password: "", password_confirmation: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const r = await api<{ message: string }>("/profile/password", "PUT", f);
      setDone(r.message);
      setF(empty);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel mt-6 p-6">
      <h2 className="text-sm font-medium">Mot de passe</h2>
      <p className="mt-1 text-[13px] text-muted">Vous avez reçu un mot de passe provisoire ? Remplacez-le par le vôtre.</p>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:max-w-sm">
        {error && <Alert>{error}</Alert>}
        <Field label="Mot de passe actuel">
          <PasswordInput required value={f.current_password} onChange={set("current_password")} className="input h-10" autoComplete="current-password" />
        </Field>
        <Field label="Nouveau mot de passe" hint="8 caractères minimum, avec des lettres et des chiffres.">
          <PasswordInput required minLength={8} value={f.password} onChange={set("password")} className="input h-10" autoComplete="new-password" />
        </Field>
        <Field label="Confirmer le nouveau mot de passe">
          <PasswordInput required minLength={8} value={f.password_confirmation} onChange={set("password_confirmation")} className="input h-10" autoComplete="new-password" />
        </Field>
        <button disabled={busy} className="btn btn-primary h-10 w-full sm:w-auto sm:px-6">
          {busy ? "Enregistrement…" : "Changer mon mot de passe"}
        </button>
        {done && (
          <p className="inline-flex items-center gap-1.5 text-sm text-[#1e7b3a]" role="status">
            <CheckCircle2 size={16} /> {done}
          </p>
        )}
      </form>
    </section>
  );
}
