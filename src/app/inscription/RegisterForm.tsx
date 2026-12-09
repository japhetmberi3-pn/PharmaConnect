"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { homeFor, useAuth } from "@/components/AuthProvider";
import { GoogleButton, OrDivider } from "@/components/GoogleButton";
import { Alert, Field } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import type { Role } from "@/lib/types";
import { useSiteInfo } from "@/lib/site";

const ROLES: { value: Role; title: string }[] = [
  { value: "client", title: "Client" },
  { value: "vendeur", title: "Pharmacie" },
];

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const [role, setRole] = useState<Role>(useSearchParams().get("role") === "vendeur" ? "vendeur" : "client");
  const site = useSiteInfo();
  const closed = site && site.settings.client_registration_open === false && site.settings.pharmacy_registration_open === false;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setEmailTaken(false);
    try {
      const user = await register({ name, email, password, role });
      router.push(homeFor(user.role));
    } catch (err) {
      setError(errorMessage(err));
      setEmailTaken(err instanceof ApiError && err.has("email") && /taken/i.test(err.errors.email[0]));
      setLoading(false);
    }
  }

  if (closed) {
    return (
      <div className="mx-auto max-w-[420px] py-6">
        <h1 className="text-2xl font-semibold tracking-tight">Créer un compte</h1>
        <div className="mt-6">
          <Alert tone="info">Les inscriptions sont momentanément fermées. Revenez bientôt ou contactez le support.</Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[420px] py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Créer un compte</h1>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <fieldset className="panel divide-y divide-line overflow-hidden">
          <legend className="sr-only">Type de compte</legend>
          {ROLES.filter((r) => (r.value === "vendeur" ? site?.settings.pharmacy_registration_open !== false : site?.settings.client_registration_open !== false)).map((r) => (
            <label key={r.value} className={`flex cursor-pointer items-center gap-3 px-4 py-3 ${role === r.value ? "bg-brand-soft/40" : "hover:bg-paper/60"}`}>
              <input type="radio" name="role" checked={role === r.value} onChange={() => setRole(r.value)} className="accent-brand" />
              <span className="text-sm font-medium">{r.title}</span>
            </label>
          ))}
        </fieldset>

        {error && (
          <Alert>
            {error}
            {emailTaken && (
              <>
                {" "}
                <Link href={`/connexion?email=${encodeURIComponent(email)}`} className="font-medium underline underline-offset-2">
                  Se connecter
                </Link>
              </>
            )}
          </Alert>
        )}
        <Field label={role === "vendeur" ? "Nom du pharmacien responsable" : "Nom complet"}>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="input h-10" autoComplete="name" />
        </Field>
        <Field label="Adresse e-mail">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input h-10" autoComplete="email" />
        </Field>
        <Field label="Mot de passe" hint="8 caractères minimum.">
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input h-10" autoComplete="new-password" />
        </Field>
        <button disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? "Création…" : "Créer mon compte"}
        </button>
      </form>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton label="S'inscrire avec Google" />
        <p className="text-xs text-muted">Avec Google, le compte est créé comme compte client. Une pharmacie s&apos;inscrit avec le formulaire ci-dessus.</p>
      </div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="link">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
