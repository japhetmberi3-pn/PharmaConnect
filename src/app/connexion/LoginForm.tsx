"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { homeFor, useAuth } from "@/components/AuthProvider";
import { GoogleButton, OrDivider } from "@/components/GoogleButton";
import { Loader2, UserPlus } from "lucide-react";
import { Alert, Field } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useHydrated } from "@/lib/hooks";
import { safeNext } from "@/lib/links";
import { PasswordInput } from "@/components/PasswordInput";
import { textFor, type TextKey } from "@/lib/texts";
import { useSiteInfo } from "@/lib/site";

/**
 * Chemin de retour après connexion, seulement s'il reste sur ce site (anti redirection ouverte).
 * On résout l'URL comme le navigateur : « //site.com » ou « /\site.com » (le « \ » vaut « / »)
 * mènent ailleurs et sont refusés.
 */

export function LoginForm() {
  const { login, user, ready } = useAuth();
  const siteTexts = useSiteInfo()?.texts;
  const text = (k: TextKey) => textFor(k, siteTexts);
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

  // Connecté (connexion réussie ou déjà connecté) : on quitte la page de connexion.
  // « replace » : le bouton « retour » ne ramène pas sur le formulaire.
  useEffect(() => {
    if (ready && user) router.replace(safeNext(next, window.location.origin) ?? homeFor(user.role));
  }, [ready, user, next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password); // la redirection est faite par l'effet ci-dessus
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  if (!ready || user) {
    return (
      <div className="mx-auto grid max-w-[380px] place-items-center gap-3 py-24 text-center" role="status" aria-live="polite">
        <Loader2 size={28} className="animate-spin text-brand" aria-hidden />
        <p className="text-sm text-muted">{user ? "Connexion réussie, ouverture de votre espace…" : "Chargement…"}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[380px] py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{text("login.title")}</h1>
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
          <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} className="input h-10" autoComplete="current-password" />
        </Field>
        <div className="-mt-2 text-right">
          <Link href="/mot-de-passe/oublie" className="text-sm font-medium text-brand underline-offset-2 hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
        <button disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton />
      </div>
      <div className="mt-8 border-t border-line pt-6">
        <p className="text-sm text-muted">{text("login.signup_prompt")}</p>
        <Link href="/inscription" className="btn btn-lime mt-3 h-10 w-full">
          <UserPlus size={17} aria-hidden="true" /> {text("login.signup_button")}
        </Link>
        <p className="mt-4 text-[13px] text-muted">{text("login.pharmacist_hint")}</p>
      </div>
    </div>
  );
}
