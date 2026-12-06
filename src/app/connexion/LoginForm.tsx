"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { homeFor, useAuth } from "@/components/AuthProvider";
import { GoogleButton, OrDivider } from "@/components/GoogleButton";
import { Alert, Field } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useHydrated } from "@/lib/hooks";

/**
 * Chemin de retour après connexion, seulement s'il reste sur ce site (anti redirection ouverte).
 * On résout l'URL comme le navigateur : « //site.com » ou « /\site.com » (le « \ » vaut « / »)
 * mènent ailleurs et sont refusés.
 */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/")) return null;
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Lu seulement après l'hydratation : le HTML serveur est rendu sans les paramètres d'URL.
  const hydrated = useHydrated();
  const googleError = hydrated ? params.get("google_error") : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await login(email, password);
      router.push(safeNext(next) ?? homeFor(user.role));
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[380px] py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Connexion</h1>
      {googleError && (
        <div className="mt-8">
          <Alert>{googleError}</Alert>
        </div>
      )}
      <form onSubmit={submit} className="mt-8 space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Adresse e-mail">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input h-10" autoComplete="email" autoFocus />
        </Field>
        <Field label="Mot de passe">
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input h-10" autoComplete="current-password" />
        </Field>
        <button disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton />
      </div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="link">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
