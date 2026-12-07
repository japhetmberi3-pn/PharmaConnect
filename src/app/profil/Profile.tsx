"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ImagePicker } from "@/components/ImagePicker";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, ROLE_LABEL } from "@/lib/format";
import type { User } from "@/lib/types";

/*
 * Mon profil : photo de profil (choisie, changée ou retirée tout de suite)
 * et informations du compte.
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
    </div>
  );
}
