"use client";

import Link from "next/link";

export interface NavItem {
  label: string;
  href?: string;
  onClick?: () => void;
  active: boolean;
  count?: number;
}

/**
 * Espaces pharmacie et administrateur.
 * La navigation principale est dans la barre latérale (AppShell) ;
 * ici, une rangée d'onglets en pilule sert de raccourci sur petit écran.
 */
export function BackOffice({ nav, children }: { title?: string; subtitle?: string; nav: NavItem[]; children: React.ReactNode }) {
  return (
    <div>
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Sections">
        {nav.map((item) => {
          const cls = `inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm whitespace-nowrap ${
            item.active ? "bg-brand font-medium text-white" : "bg-white text-ink"
          }`;
          const content = (
            <>
              {item.label}
              {!!item.count && <span className="rounded-full bg-lime px-1.5 text-[11px] text-brand tabular-nums">{item.count}</span>}
            </>
          );
          return item.href ? (
            <Link key={item.label} href={item.href} className={cls}>
              {content}
            </Link>
          ) : (
            <button key={item.label} onClick={item.onClick} className={cls}>
              {content}
            </button>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
