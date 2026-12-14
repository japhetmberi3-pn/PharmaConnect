"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BadgeCheck, Loader2, MapPin, Pill, ShieldCheck } from "lucide-react";
import { Logo } from "./Logo";
import { OfflineBar } from "./Offline";
import { MaintenanceGate, SiteBanner } from "./SiteChrome";
import { useSiteInfo } from "@/lib/site";
import { isGuestPath, loginRedirect } from "@/lib/access";
import { textFor } from "@/lib/texts";

/**
 * Visiteur non connecté : PharmaConnect est réservé aux comptes connectés.
 * - Pages ouvertes (connexion, création de compte client, retour Google, pages légales) :
 *   mise en page d'accueil, sans menu ni catalogue.
 * - Toute autre page : redirection vers la connexion, puis retour à la page demandée.
 */
export function GuestShell({ children, ready }: { children: React.ReactNode; ready: boolean }) {
  const path = usePathname() ?? "/";
  const router = useRouter();
  const open = isGuestPath(path);

  useEffect(() => {
    if (ready && !open) router.replace(loginRedirect(path, window.location.search));
  }, [ready, open, path, router]);

  if (!open) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center" role="status">
        <Loader2 className="animate-spin text-brand" size={28} aria-hidden="true" />
        <span className="sr-only">Chargement…</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-paper">
      <OfflineBar />
      <SiteBanner />
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:py-10">
        <Welcome />
        <main className="flex flex-col rounded-[24px] border border-line bg-white px-5 py-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:px-10 sm:py-8">
          <div className="flex-1">
            <MaintenanceGate>{children}</MaintenanceGate>
          </div>
          <GuestFooter />
        </main>
      </div>
    </div>
  );
}

/** Panneau de présentation (vert foncé), au-dessus du formulaire sur téléphone. */
function Welcome() {
  const info = useSiteInfo();
  const s = info?.settings ?? {};
  const points = [
    { icon: Pill, text: textFor("guest.point1", info?.texts) },
    { icon: MapPin, text: textFor("guest.point2", info?.texts) },
    { icon: BadgeCheck, text: textFor("guest.point3", info?.texts) },
  ];
  return (
    <aside className="relative overflow-hidden rounded-[24px] bg-brand px-6 py-6 text-white sm:px-10 sm:py-10 lg:flex lg:flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-lime/10" />
      <Link href="/connexion" className="relative inline-flex" aria-label="PharmaConnect, connexion">
        <Logo light />
      </Link>
      <h2 className="relative mt-6 max-w-md text-[26px] leading-tight font-semibold tracking-tight sm:text-[32px] lg:mt-12">
        {s.platform_tagline || "Vos médicaments, dans la bonne pharmacie, au bon prix."}
      </h2>
      <ul className="relative mt-6 hidden space-y-4 sm:block lg:mt-8">
        {points.map(({ icon: Icon, text }, i) => (
          <li key={i} className="flex items-start gap-3 text-[15px] text-white/85">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-lime">
              <Icon size={16} aria-hidden="true" />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <p className="relative mt-6 flex items-center gap-2 text-[13px] text-white/65 lg:mt-auto lg:pt-10">
        <ShieldCheck size={15} className="text-lime" aria-hidden="true" />
        {textFor("guest.note", info?.texts)}
      </p>
    </aside>
  );
}

/** Pages légales et contact du support, lisibles sans compte. */
function GuestFooter() {
  const info = useSiteInfo();
  const s = info?.settings ?? {};
  const name = s.platform_name || "PharmaConnect";
  return (
    <footer className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-5 text-[13px] text-muted">
      <span>
        © 2026 {name}
      </span>
      {info?.pages.map((p) => (
        <Link key={p.slug} href={`/pages/${p.slug}`} className="hover:text-ink">
          {p.title}
        </Link>
      ))}
      {s.support_email && (
        <a href={`mailto:${s.support_email}`} className="hover:text-ink">
          {s.support_email}
        </a>
      )}
    </footer>
  );
}
