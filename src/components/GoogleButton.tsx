import { API_URL, APP_ID } from "@/lib/api";

/**
 * Connexion avec Google : le backend (Socialite) redirige vers Google,
 * puis revient sur /auth/google/callback#token=… (voir GoogleAuthController).
 * C'est une navigation complète, pas un appel fetch.
 */
export function GoogleButton({ label = "Continuer avec Google" }: { label?: string }) {
  return (
    <a href={`${API_URL}/auth/google?app=${APP_ID}`} className="btn btn-secondary h-10 w-full gap-3 text-ink">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
        <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
      </svg>
      {label}
    </a>
  );
}

export function OrDivider() {
  return (
    <p className="flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-line" />
      ou
      <span className="h-px flex-1 bg-line" />
    </p>
  );
}
