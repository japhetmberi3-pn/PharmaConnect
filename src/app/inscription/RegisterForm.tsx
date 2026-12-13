"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { homeFor, useAuth } from "@/components/AuthProvider";
import { GoogleButton, OrDivider } from "@/components/GoogleButton";
import { Alert, Field } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { useSiteInfo } from "@/lib/site";
import { PasswordInput } from "@/components/PasswordInput";
import { textFor } from "@/lib/texts";

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const site = useSiteInfo();
  const closed = site?.settings.client_registration_open === false;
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
      const user = await register({ name, email, password, role: "client" });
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
        <h1 className="text-2xl font-semibold tracking-tight">{textFor("register.title", site?.texts)}</h1>
        <div className="mt-6">
          <Alert tone="info">Les inscriptions sont momentanément fermées. Revenez bientôt ou contactez le support.</Alert>
        </div>
        <PharmacistNote />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[420px] py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{textFor("register.title", site?.texts)}</h1>
      <p className="mt-2 text-sm text-muted">{textFor("register.subtitle", site?.texts)}</p>

      <form onSubmit={submit} className="mt-8 space-y-4">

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
        <Field label="Nom complet">
          <input required value={name} onChange={(e) => setName(e.target.value)} className="input h-10" autoComplete="name" />
        </Field>
        <Field label="Adresse e-mail">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input h-10" autoComplete="email" />
        </Field>
        <Field label="Mot de passe" hint="8 caractères minimum.">
          <PasswordInput required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input h-10" autoComplete="new-password" />
        </Field>
        <button disabled={loading} className="btn btn-primary h-10 w-full">
          {loading ? "Création…" : "Créer mon compte"}
        </button>
      </form>
      <div className="mt-4 space-y-4">
        <OrDivider />
        <GoogleButton label="S'inscrire avec Google" />
      </div>
      <PharmacistNote />
      <p className="mt-6 border-t border-line pt-6 text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="link">
          Se connecter
        </Link>
      </p>
    </div>
  );
}

/** Les pharmacies ne s'inscrivent pas en ligne : l'équipe PharmaConnect les vérifie et crée leur accès. */
export function PharmacistNote() {
  const info = useSiteInfo();
  const s = info?.settings ?? {};
  const contact = [
    s.support_phone && { href: `tel:${s.support_phone.replace(/\s/g, "")}`, label: s.support_phone },
    s.support_whatsapp && { href: `https://wa.me/${s.support_whatsapp.replace(/[^0-9]/g, "")}`, label: "WhatsApp" },
    s.support_email && { href: `mailto:${s.support_email}`, label: s.support_email },
  ].filter(Boolean) as { href: string; label: string }[];
  return (
    <div className="mt-6 rounded-2xl border border-line bg-paper/70 px-4 py-3.5 text-[13px] text-muted">
      <p className="font-medium text-ink">{textFor("register.pharmacist_title", info?.texts)}</p>
      <p className="mt-1">
        {textFor("register.pharmacist_text", info?.texts)}
        {contact.length > 0 ? " Contactez-nous : " : " Contactez l’équipe PharmaConnect pour référencer votre officine."}
        {contact.map((c, i) => (
          <span key={c.href}>
            {i > 0 && " · "}
            <a href={c.href} className="link" target={c.href.startsWith("http") ? "_blank" : undefined} rel={c.href.startsWith("http") ? "noopener noreferrer" : undefined}>
              {c.label}
            </a>
          </span>
        ))}
      </p>
    </div>
  );
}
