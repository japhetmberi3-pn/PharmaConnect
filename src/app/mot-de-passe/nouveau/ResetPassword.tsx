"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Alert, Field } from "@/components/ui";
import { PasswordInput } from "@/components/PasswordInput";
import { api, errorMessage } from "@/lib/api";

/** Étape 2 : depuis le lien reçu par e-mail, l'utilisateur choisit son nouveau mot de passe. */
export function ResetPassword() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const linkBroken = token.length !== 64 || !email;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ message: string }>("/auth/reset-password", "POST", { email, token, password, password_confirmation: confirm });
      setDone(r.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[380px] py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Nouveau mot de passe</h1>

      {done ? (
        <div className="mt-8 rounded-2xl border border-line bg-paper p-5" role="status">
          <CheckCircle2 size={26} className="text-[#1e7b3a]" aria-hidden />
          <p className="mt-3 text-sm leading-6">{done}</p>
          <p className="mt-2 text-sm text-muted">Par sécurité, vos autres appareils ont été déconnectés.</p>
          <Link href="/connexion" className="btn btn-primary mt-5 h-10 w-full">Se connecter</Link>
        </div>
      ) : linkBroken ? (
        <div className="mt-8 space-y-4">
          <Alert>Ce lien est incomplet. Ouvrez le lien reçu par e-mail en entier, ou demandez-en un nouveau.</Alert>
          <Link href="/mot-de-passe/oublie" className="btn btn-primary h-10 w-full">Demander un nouveau lien</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <p className="text-sm text-muted">
            Compte : <span className="font-medium text-ink">{email}</span>
          </p>
          {error && (
            <Alert>
              {error}{" "}
              {/lien/i.test(error) && (
                <Link href="/mot-de-passe/oublie" className="font-medium underline">Demander un nouveau lien</Link>
              )}
            </Alert>
          )}
          <Field label="Nouveau mot de passe">
            <PasswordInput required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input h-10" autoComplete="new-password" autoFocus />
          </Field>
          <Field label="Confirmer le mot de passe">
            <PasswordInput required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input h-10" autoComplete="new-password" />
          </Field>
          <p className="text-[13px] text-muted">Au moins 8 caractères, avec des lettres et des chiffres.</p>
          <button disabled={loading} className="btn btn-primary h-10 w-full">
            {loading ? "Enregistrement…" : "Enregistrer le mot de passe"}
          </button>
        </form>
      )}
    </div>
  );
}
