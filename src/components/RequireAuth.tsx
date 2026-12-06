"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { Spinner } from "./ui";
import type { Role } from "@/lib/types";

/** Affiche le contenu uniquement pour un utilisateur connecté (et du bon rôle). */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const pathname = usePathname();

  if (!ready) return <Spinner />;

  if (!user || (roles && !roles.includes(user.role))) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <h1 className="text-xl font-semibold tracking-tight">{user ? "Accès réservé" : "Connexion requise"}</h1>
        {!user && (
          <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className="btn btn-primary mt-6">
            Se connecter
          </Link>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
