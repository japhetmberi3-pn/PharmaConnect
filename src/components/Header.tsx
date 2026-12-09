"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, MessageCircle, ShoppingBag } from "lucide-react";
import { homeFor, useAuth } from "./AuthProvider";
import { Logo } from "./Logo";
import { api } from "@/lib/api";
import { isPharmacist, ROLE_LABEL } from "@/lib/format";
import type { CartItem } from "@/lib/types";

/** Événement émis après une action (réservation, notifications) pour rafraîchir les compteurs de l'en-tête. */
export const REFRESH_EVENT = "pharma:refresh";

export function Header() {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [counts, setCounts] = useState({ cart: 0, notif: 0, msg: 0 });
  const [tick, setTick] = useState(0);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(REFRESH_EVENT, bump);
    return () => window.removeEventListener(REFRESH_EVENT, bump);
  }, []);

  useEffect(() => {
    menuRef.current?.removeAttribute("open");
    if (!user) return;
    let cancelled = false;
    Promise.all([
      user.role === "client"
        ? api<{ items: CartItem[] }>("/cart").then((r) => r.items.reduce((s, i) => s + i.quantity, 0)).catch(() => 0)
        : Promise.resolve(0),
      api<{ unread_count: number }>("/notifications").then((r) => r.unread_count).catch(() => 0),
      api<{ unread_count?: number }[]>("/conversations")
        .then((list) => list.reduce((s, c) => s + (c.unread_count ?? 0), 0))
        .catch(() => 0),
    ]).then(([cart, notif, msg]) => !cancelled && setCounts({ cart, notif, msg }));
    return () => {
      cancelled = true;
    };
  }, [user, pathname, tick]);

  const links: { href: string; label: string }[] = [{ href: "/produits", label: "Médicaments" }];
  links.push({ href: "/pharmacies", label: "Pharmacies" });
  if (user?.role === "client") links.push({ href: "/commandes", label: "Mes réservations" });
  if (isPharmacist(user?.role)) links.push({ href: "/pharmacie", label: "Ma pharmacie" });
  if (user?.role === "admin") links.push({ href: "/admin", label: "Administration" });
  if (user) links.push({ href: "/messages", label: "Messagerie" });
  links.push({ href: "/assistance", label: "Assistance" });
  links.push({ href: "/retours", label: "Votre avis" });

  const navLink = (l: { href: string; label: string }) => {
    const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
    return (
      <Link
        key={l.href}
        href={l.href}
        className={`relative flex h-full items-center text-sm transition-colors ${
          active ? "text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-ink" : "text-muted hover:text-ink"
        }`}
      >
        {l.label}
      </Link>
    );
  };

  const counter = (n: number) =>
    n > 0 && (
      <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 tabular-nums text-[10px] text-white">
        {n > 99 ? "99+" : n}
      </span>
    );

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:gap-8 sm:px-5">
        <Link href={user ? homeFor(user.role) : "/"} aria-label="Accueil">
          <Logo />
        </Link>

        <nav className="hidden h-full items-center gap-6 md:flex">{links.map(navLink)}</nav>

        <div className="ml-auto flex items-center gap-1">
          {!ready ? null : user ? (
            <>
              {user.role === "client" && (
                <Link href="/panier" aria-label="Ma réservation" className="btn btn-ghost relative px-2.5">
                  <ShoppingBag size={18} strokeWidth={1.75} />
                  {counter(counts.cart)}
                </Link>
              )}
              <Link href="/messages" aria-label="Messagerie" className="btn btn-ghost relative px-2.5">
                <MessageCircle size={18} strokeWidth={1.75} />
                {counter(counts.msg)}
              </Link>
              <Link href="/notifications" aria-label="Notifications" className="btn btn-ghost relative px-2.5">
                <Bell size={18} strokeWidth={1.75} />
                {counter(counts.notif)}
              </Link>

              <details ref={menuRef} className="relative ml-1">
                <summary className="btn btn-ghost list-none gap-2 px-2 text-ink [&::-webkit-details-marker]:hidden">
                  <span className="grid size-7 place-items-center rounded-full bg-paper text-xs font-semibold uppercase ring-1 ring-line">
                    {user.name.slice(0, 1)}
                  </span>
                  <span className="hidden max-w-32 truncate sm:inline">{user.name}</span>
                  <ChevronDown size={14} className="text-muted" />
                </summary>
                <div className="absolute right-0 z-30 mt-1 w-60 rounded-lg border border-line bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
                  <div className="px-3 py-2.5">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                    <p className="mt-1 text-xs text-muted">{ROLE_LABEL[user.role]}</p>
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <button
                    onClick={async () => {
                      menuRef.current?.removeAttribute("open");
                      await logout();
                      router.push("/");
                    }}
                    className="w-full cursor-pointer rounded-md px-3 py-2 text-left text-sm hover:bg-paper"
                  >
                    Se déconnecter
                  </button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link href="/connexion" className="btn btn-ghost text-ink">
                Connexion
              </Link>
              {/* Sur téléphone, « Créer un compte » est proposé sur la page de connexion. */}
              <Link href="/inscription" className="btn btn-secondary hidden sm:inline-flex">
                Créer un compte
              </Link>
            </>
          )}
        </div>
      </div>

      {links.length > 0 && (
        <nav className="flex h-10 gap-5 overflow-x-auto border-t border-line px-5 whitespace-nowrap [scrollbar-width:none] md:hidden">{links.map(navLink)}</nav>
      )}
    </header>
  );
}
