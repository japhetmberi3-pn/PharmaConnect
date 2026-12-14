"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { disablePush } from "@/lib/push";
import { api, ApiError, getToken, setToken } from "@/lib/api";
import { useHydrated } from "@/lib/hooks";
import type { Role, User } from "@/lib/types";

interface AuthResponse {
  user: User;
  token: string;
}

interface AuthContextValue {
  user: User | null;
  /** false tant que la session stockée n'a pas été vérifiée auprès du backend. */
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  /** Ouvre la session à partir d'un token reçu ailleurs (retour de connexion Google). */
  loginWithToken: (token: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string; role: Role }) => Promise<User>;
  logout: () => Promise<void>;
  /** Met à jour l'utilisateur affiché (ex. nouvelle photo de profil). */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Restaure la session à partir du token stocké, puis signale que l'état est connu.
    (async () => {
      if (getToken()) {
        try {
          setUser((await api<{ user: User }>("/user")).user);
        } catch (e) {
          // Hors connexion sans copie locale : on garde la session (seul un refus du serveur déconnecte).
          if (!(e instanceof ApiError && e.status === 0)) setToken(null);
        }
      }
      setReady(true);
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<AuthResponse>("/login", "POST", { email, password });
    setToken(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const loginWithToken = useCallback(async (token: string) => {
    setToken(token);
    try {
      const u = (await api<{ user: User }>("/user")).user;
      setUser(u);
      return u;
    } catch (e) {
      setToken(null);
      throw e;
    }
  }, []);

  const register = useCallback(
    async (data: { name: string; email: string; password: string; role: Role }) => {
      const r = await api<AuthResponse>("/register", "POST", data);
      setToken(r.token);
      setUser(r.user);
      return r.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    // L'appareil ne doit plus recevoir les notifications du compte qui se déconnecte.
    await disablePush().catch(() => {});
    try {
      await api("/logout", "POST");
    } catch {
      // le token est supprimé localement quoi qu'il arrive
    }
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, loginWithToken, register, logout, updateUser: setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  const hydrated = useHydrated();
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  // Tant que l'hydratation n'est pas terminée, on rend exactement ce que le serveur a rendu
  // (session inconnue). Sinon une partie hydratée plus tard (sous <Suspense>) verrait déjà
  // l'utilisateur et produirait un HTML différent : erreur d'hydratation.
  return hydrated ? ctx : { ...ctx, user: null, ready: false };
}

/** Page d'accueil de chaque espace selon le rôle. */
export function homeFor(role: Role): string {
  if (role === "admin") return "/admin";
  if (role === "vendeur" || role === "seller") return "/pharmacie";
  return "/";
}
