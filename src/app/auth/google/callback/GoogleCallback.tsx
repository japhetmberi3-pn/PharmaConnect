"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { homeFor, useAuth } from "@/components/AuthProvider";
import { Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import type { User } from "@/lib/types";

/**
 * Connexion en cours, partagée au niveau du module : une fois connecté, AppShell passe
 * de la mise en page visiteur à l'espace connecté, ce qui démonte puis remonte cette page.
 * La nouvelle instance ne trouve plus le token (déjà retiré de l'URL) : elle doit
 * reprendre la connexion en cours au lieu de conclure à un échec.
 */
let pending: Promise<User> | null = null;

/**
 * Retour de Google. Le backend (GoogleAuthController) redirige ici avec :
 * - #token=… en cas de succès (dans le fragment : jamais envoyé au serveur ni aux logs) ;
 * - ?error=… en cas d'échec.
 */
export function GoogleCallback() {
  const { loginWithToken } = useAuth();
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    let active = true;
    const fail = (message: string) => router.replace(`/connexion?google_error=${encodeURIComponent(message)}`);

    const error = params.get("error");
    if (error) {
      fail(error);
      return;
    }

    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (token) {
      // Retire le token de la barre d'adresse et de l'historique.
      window.history.replaceState(null, "", window.location.pathname);
      pending = loginWithToken(token);
    }
    if (!pending) {
      fail("La connexion avec Google a échoué.");
      return;
    }

    pending
      .then((user) => {
        if (active) router.replace(homeFor(user.role));
      })
      .catch((e) => {
        pending = null;
        if (active) fail(errorMessage(e));
      });

    return () => {
      active = false;
    };
  }, [loginWithToken, params, router]);

  return (
    <div className="mx-auto max-w-sm py-10">
      <p className="mb-4 text-sm text-muted">Connexion avec Google…</p>
      <Spinner rows={2} />
    </div>
  );
}
