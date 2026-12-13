"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound, House, LifeBuoy, Pill, Store } from "lucide-react";

const TABS = [
  { href: "/", label: "Accueil", icon: House, match: (p: string) => p === "/" },
  { href: "/produits", label: "Médicaments", icon: Pill, match: (p: string) => p.startsWith("/produits") || p.startsWith("/recherche") },
  { href: "/pharmacies", label: "Pharmacies", icon: Store, match: (p: string) => p.startsWith("/pharmacies") },
  { href: "/assistance", label: "Aide", icon: LifeBuoy, match: (p: string) => p.startsWith("/assistance") || p.startsWith("/faq") },
  { href: "/profil", label: "Compte", icon: CircleUserRound, match: (p: string) => p.startsWith("/profil") || p.startsWith("/commandes") || p.startsWith("/notifications") },
];

/** Téléphone, comptes clients : onglets fixés en bas de l'écran, à portée du pouce (comme une application). */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <>
      <div className="h-16 md:hidden print:hidden" aria-hidden="true" />
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden">
        <ul className="grid grid-cols-5">
          {TABS.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${active ? "font-semibold text-brand" : "text-muted"}`}>
                  <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? "bg-lime-soft" : ""}`}>
                    <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
