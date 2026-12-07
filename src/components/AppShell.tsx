"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  ClipboardList,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquareHeart,
  CircleUserRound,
  Printer,
  Package,
  PanelLeftClose,
  Pill,
  ScrollText,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { Header, REFRESH_EVENT } from "./Header";
import { UserAvatar } from "./ProductImage";
import { Logo } from "./Logo";
import { api } from "@/lib/api";
import { isPharmacist, ROLE_LABEL } from "@/lib/format";
import type { CartItem, User } from "@/lib/types";

/**
 * Mise en page générale.
 * - Visiteur : en-tête simple + contenu + pied de page.
 * - Connecté : barre latérale vert foncé (tous les modules du rôle), en-tête en carte blanche
 *   (titre, recherche, notifications, profil), contenu, pied de page.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  if (!user) {
    return (
      <>
        <div className="print:hidden">
          <Suspense fallback={<div className="h-16 border-b border-line bg-white" />}>
            <Header />
          </Suspense>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 print:max-w-none print:p-0">{children}</main>
        <footer className="border-t border-line bg-white print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-muted">
            <nav className="flex gap-5">
              <Link href="/recherche" className="hover:text-ink">Médicaments</Link>
              <Link href="/connexion" className="hover:text-ink">Connexion</Link>
              <Link href="/inscription?role=vendeur" className="hover:text-ink">Inscrire ma pharmacie</Link>
              <Link href="/retours" className="hover:text-ink">Donner un retour</Link>
            </nav>
            <span>© 2026 PharmaConnect · Congo-Brazzaville</span>
          </div>
        </footer>
      </>
    );
  }

  return (
    <Suspense fallback={<div className="m-6 h-[80vh] animate-pulse rounded-3xl bg-white/60" />}>
      <PrivateShell user={user}>{children}</PrivateShell>
    </Suspense>
  );
}

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  /** Actif si ce test renvoie vrai (sinon : chemin identique). */
  match?: (path: string, tab: string | null) => boolean;
}

function navFor(user: User, c: Counts): { label: string; items: Item[] }[] {
  const common: Item[] = [
    { href: "/messages", label: "Messagerie", icon: MessageCircle, count: c.msg },
    { href: "/notifications", label: "Notifications", icon: Bell, count: c.notif },
    { href: "/avis", label: user.role === "admin" ? "Avis et évaluations" : user.role === "client" ? "Mes avis" : "Avis clients", icon: Star },
  ];
  const feedback: Item = { href: "/retours", label: "Donner un retour", icon: MessageSquareHeart };
  const profile: Item = { href: "/profil", label: "Mon profil", icon: CircleUserRound };
  const receipts: Item = { href: "/recus", label: "Imprimer un reçu", icon: Printer };

  if (user.role === "admin") {
    const tab = (key: string): Item["match"] => (p, t) => p === "/admin" && (t ?? "stats") === key;
    return [
      {
        label: "Pilotage",
        items: [
          { href: "/admin?tab=stats", label: "Vue d'ensemble", icon: LayoutGrid, match: tab("stats") },
          { href: "/admin?tab=orders", label: "Commandes", icon: ClipboardList, match: tab("orders") },
        ],
      },
      {
        label: "Marketplace",
        items: [
          { href: "/admin?tab=pharmacies", label: "Pharmacies", icon: Store, match: tab("pharmacies") },
          { href: "/admin?tab=products", label: "Catalogue", icon: Package, match: tab("products") },
          { href: "/admin?tab=clients", label: "Clients", icon: Users, match: tab("clients") },
          { href: "/produits", label: "Médicaments", icon: Pill },
        ],
      },
      {
        label: "Communication",
        items: [
          { href: "/admin?tab=emails", label: "E-mails (Gmail)", icon: Mail, match: tab("emails") },
          ...common,
          { href: "/admin?tab=feedback", label: "Retours utilisateurs", icon: MessageSquareHeart, count: c.feedback, match: tab("feedback") },
          receipts,
          profile,
        ],
      },
      {
        label: "Système",
        items: [
          { href: "/admin?tab=audit", label: "Journal d'audit", icon: ShieldCheck, match: tab("audit") },
          { href: "/admin?tab=logs", label: "Journal d'activité", icon: ScrollText, match: tab("logs") },
        ],
      },
    ];
  }

  if (isPharmacist(user.role)) {
    return [
      {
        label: "Officine",
        items: [
          { href: "/pharmacie", label: "Tableau de bord", icon: LayoutGrid },
          { href: "/pharmacie/commandes", label: "Demandes", icon: ClipboardList, count: c.pending },
          { href: "/pharmacie/catalogue", label: "Catalogue et stocks", icon: Package },
        ],
      },
      {
        label: "Réseau",
        items: [{ href: "/pharmacies", label: "Pharmacies", icon: Store }, { href: "/produits", label: "Médicaments", icon: Pill }],
      },
      { label: "Communication", items: [...common, profile, feedback, receipts] },
    ];
  }

  return [
    {
      label: "Santé",
      items: [
        { href: "/", label: "Accueil", icon: LayoutGrid },
        { href: "/produits", label: "Médicaments", icon: Search },
        { href: "/pharmacies", label: "Pharmacies", icon: Store },
      ],
    },
    {
      label: "Mes achats",
      items: [
        { href: "/panier", label: "Ma réservation", icon: ShoppingBag, count: c.cart },
        { href: "/commandes", label: "Mes réservations", icon: ClipboardList },
      ],
    },
    { label: "Communication", items: [...common, profile, feedback, receipts] },
  ];
}

interface Counts {
  cart: number;
  notif: number;
  msg: number;
  pending: number;
  feedback: number;
}

function useCounts(user: User, pathname: string): Counts {
  const [counts, setCounts] = useState<Counts>({ cart: 0, notif: 0, msg: 0, pending: 0, feedback: 0 });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(REFRESH_EVENT, bump);
    return () => window.removeEventListener(REFRESH_EVENT, bump);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      user.role === "client"
        ? api<{ items: CartItem[] }>("/cart").then((r) => r.items.reduce((s, i) => s + i.quantity, 0)).catch(() => 0)
        : Promise.resolve(0),
      api<{ unread_count: number }>("/notifications").then((r) => r.unread_count).catch(() => 0),
      api<{ unread_count?: number }[]>("/conversations")
        .then((l) => l.reduce((s, c) => s + (c.unread_count ?? 0), 0))
        .catch(() => 0),
      isPharmacist(user.role)
        ? api<{ status: string }[]>("/orders").then((o) => o.filter((x) => x.status === "pending").length).catch(() => 0)
        : Promise.resolve(0),
      user.role === "admin"
        ? api<{ stats: { new: number } }>("/admin/feedback?per_page=5").then((r) => r.stats.new).catch(() => 0)
        : Promise.resolve(0),
    ]).then(([cart, notif, msg, pending, feedback]) => !cancelled && setCounts({ cart, notif, msg, pending, feedback }));
    return () => {
      cancelled = true;
    };
  }, [user, pathname, tick]);

  return counts;
}

const PROMO: Record<"admin" | "pharmacie" | "client", { title: string; text: string; cta: string; href: string }> = {
  admin: { title: "E-mails Gmail", text: "Vérifiez le compte expéditeur et le suivi d'ouverture des e-mails.", cta: "Voir les e-mails", href: "/admin?tab=emails" },
  pharmacie: { title: "Stocks à jour ?", text: "Un stock actualisé, c'est plus de réservations de vos clients.", cta: "Gérer les stocks", href: "/pharmacie/catalogue" },
  client: { title: "Une ordonnance ?", text: "Envoyez-la par message à la pharmacie avant de vous déplacer.", cta: "Écrire à une pharmacie", href: "/messages" },
};

function PrivateShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const router = useRouter();
  const { logout } = useAuth();
  const counts = useCounts(user, pathname);
  // Le tiroir mobile se referme tout seul quand on change de page.
  const navKey = `${pathname}?${tab ?? ""}`;
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === navKey;
  const setOpen = (v: boolean) => setOpenAt(v ? navKey : null);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    menuRef.current?.removeAttribute("open");
  }, [navKey]);

  const groups = navFor(user, counts);
  const space = user.role === "admin" ? "admin" : isPharmacist(user.role) ? "pharmacie" : "client";
  const promo = PROMO[space];
  const firstName = user.name.split(" ")[0];
  const title = space === "admin" ? "Administration" : space === "pharmacie" ? "Espace pharmacie" : "Mon espace santé";

  async function signOut() {
    await logout();
    router.push("/");
  }

  const sidebar = (
    <aside className="flex h-full w-[264px] shrink-0 flex-col overflow-y-auto rounded-[20px] bg-brand px-4 py-7 text-white">
      <div className="flex items-center justify-between px-2 pb-6">
        <Link href={space === "admin" ? "/admin" : space === "pharmacie" ? "/pharmacie" : "/"} aria-label="Accueil">
          <Logo light />
        </Link>
        <button onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 lg:hidden" aria-label="Fermer le menu">
          <X size={20} />
        </button>
        <PanelLeftClose size={20} className="hidden text-white/70 lg:block" aria-hidden />
      </div>

      <nav aria-label="Modules" className="flex flex-col">
        {groups.map((g) => (
          <div key={g.label} className="mb-2">
            <p className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-white/50 uppercase">{g.label}</p>
            {g.items.map((it) => {
              const active = it.match ? it.match(pathname, tab) : pathname === it.href || (it.href !== "/" && pathname.startsWith(`${it.href}/`));
              const Icon = it.icon;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  aria-current={active ? "page" : undefined}
                  className={`my-0.5 flex min-h-11 items-center gap-3.5 rounded-xl px-3 text-[15px] transition-colors ${
                    active ? "bg-lime font-medium text-brand" : "text-white hover:bg-white/10"
                  }`}
                >
                  <Icon size={19} strokeWidth={1.8} />
                  <span className="flex-1">{it.label}</span>
                  {!!it.count && (
                    <span className={`rounded-full px-2 text-[11px] font-semibold tabular-nums ${active ? "bg-brand text-lime" : "bg-lime text-brand"}`}>
                      {it.count > 99 ? "99+" : it.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-6 rounded-2xl bg-white/10 p-4">
        <p className="text-lg font-semibold text-lime">{promo.title}</p>
        <p className="mt-1 text-[13px] leading-relaxed text-white/80">{promo.text}</p>
        <Link href={promo.href} className="btn btn-lime mt-3 w-full">
          {promo.cta}
        </Link>
      </div>

      <button onClick={signOut} className="mt-4 flex min-h-11 cursor-pointer items-center gap-3.5 rounded-xl px-3 text-left text-[15px] text-white hover:bg-white/10">
        <LogOut size={19} strokeWidth={1.8} /> Déconnexion
      </button>
    </aside>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-6 p-3 sm:p-5 lg:p-6 print:block print:max-w-none print:p-0">
      {/* Barre latérale : fixe sur grand écran, tiroir sur mobile */}
      <div className="sticky top-6 hidden h-[calc(100vh-48px)] lg:block print:hidden">{sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-50 flex bg-black/40 p-3 lg:hidden" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}>{sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <header className="flex flex-wrap items-center gap-4 rounded-3xl bg-white px-5 py-4 sm:px-7 print:hidden">
          <button onClick={() => setOpen(true)} className="grid size-11 place-items-center rounded-full border border-line lg:hidden" aria-label="Ouvrir le menu">
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[22px] font-semibold tracking-tight">{title}</h1>
            <p className="truncate text-sm text-muted">Bonjour {firstName}, voici votre activité aujourd&apos;hui.</p>
          </div>

          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
              if (q) router.push(`/recherche?q=${encodeURIComponent(q)}`);
            }}
            className="relative hidden md:block"
          >
            <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input name="q" placeholder="Rechercher un médicament…" aria-label="Rechercher un médicament" className="h-12 w-72 rounded-full border border-line bg-white pr-4 pl-11 text-sm focus:border-brand/60 focus:outline-none xl:w-80" />
          </form>

          <Link href="/messages" aria-label={`Messagerie${counts.msg ? `, ${counts.msg} non lu(s)` : ""}`} className="relative grid size-12 place-items-center rounded-full border border-line hover:bg-paper">
            <MessageCircle size={20} strokeWidth={1.8} />
            {counts.msg > 0 && <span className="absolute top-3 right-3 size-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
          </Link>
          <Link href="/notifications" aria-label={`Notifications${counts.notif ? `, ${counts.notif} non lue(s)` : ""}`} className="relative grid size-12 place-items-center rounded-full border border-line hover:bg-paper">
            <Bell size={20} strokeWidth={1.8} />
            {counts.notif > 0 && <span className="absolute top-3 right-3.5 size-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
          </Link>

          <details ref={menuRef} className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-full border border-line py-1 pr-4 pl-1 hover:bg-paper [&::-webkit-details-marker]:hidden">
              <UserAvatar user={user} />
              <span className="hidden leading-tight sm:block">
                <span className="block max-w-36 truncate text-sm font-medium">{user.name}</span>
                <span className="block text-xs text-muted">{ROLE_LABEL[user.role]}</span>
              </span>
              <ChevronDown size={16} className="text-muted" />
            </summary>
            <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.1)]">
              <div className="px-3 py-2.5">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <div className="my-1 h-px bg-line" />
              <Link href="/profil" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper">Mon profil</Link>
              <Link href="/messages" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper">Messagerie</Link>
              <Link href="/notifications" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper">Notifications</Link>
              <button onClick={signOut} className="w-full cursor-pointer rounded-xl px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50">
                Se déconnecter
              </button>
            </div>
          </details>
        </header>

        <main className="min-w-0 flex-1">{children}</main>

        <footer className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white px-7 py-5 text-[13px] text-muted print:hidden">
          <span>© 2026 PharmaConnect · Congo-Brazzaville</span>
          <nav className="flex flex-wrap gap-5" aria-label="Liens du pied de page">
            <Link href="/recherche" className="hover:text-ink">Médicaments</Link>
            <Link href="/pharmacies" className="hover:text-ink">Pharmacies</Link>
            <Link href="/messages" className="hover:text-ink">Support</Link>
            <Link href="/retours" className="hover:text-ink">Donner un retour</Link>
          </nav>
          <span>Réservation en ligne · retrait en pharmacie</span>
        </footer>
      </div>
    </div>
  );
}
