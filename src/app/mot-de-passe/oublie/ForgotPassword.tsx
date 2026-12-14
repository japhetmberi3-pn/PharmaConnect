"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Alert, Field } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";

/** Étape 1 : l'utilisateur donne son e-mail et reçoit un lien pour choisir un nouveau mot de passe. */
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ message: string }>("/auth/forgot-password", "POST", { email });
      setSent(r.message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[380px] py-6">
      <Link href="/connexion" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Retour à la connexion
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Mot de passe oublié</h1>

      {sent ? (
        <div className="mt-8 rounded-2xl border border-line bg-paper p-5" role="status">
          <MailCheck size={26} className="text-[#1e7b3a]" aria-hidden />
          <p className="mt-3 text-sm leading-6">{sent}</p>
          <p className="mt-3 text-sm text-muted">Le lien est valable 60 minutes.</p>
          <button type="button" onClick={() => setSent(null)} className="mt-4 cursor-pointer text-sm font-medium text-brand underline-offset-2 hover:underline">
            Je n’ai rien reçu : renvoyer
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <p className="text-sm text-muted">Indiquez l’adresse e-mail de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          {error && <Alert>{error}</Alert>}
          <Field label="Adresse e-mail">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input h-10" autoComplete="email" autoFocus />
          </Field>
          <button disabled={loading} className="btn btn-primary h-10 w-full">
            {loading ? "Envoi…" : "Recevoir le lien"}
          </button>
          <p className="text-[13px] text-muted">Compte créé avec Google ? Connectez-vous simplement avec le bouton Google.</p>
        </form>
      )}
    </div>
  );
}
