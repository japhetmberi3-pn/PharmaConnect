import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

/** Grille des catégories, séparées par des filets. */
export function CategoryGrid() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {CATEGORIES.map(({ slug, label, icon: Icon }) => (
        <li key={slug}>
          <Link href={`/recherche?cat=${slug}`} className="group flex h-full items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line/60 transition hover:-translate-y-0.5 hover:ring-brand/30 lg:flex-col lg:items-start lg:gap-4 lg:p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand transition-colors group-hover:bg-brand group-hover:text-lime">
              <Icon size={19} strokeWidth={1.8} />
            </span>
            <span className="text-[13px] leading-snug font-medium sm:text-sm">{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Barre de catégories horizontale (page de recherche). */
export function CategoryBar({ active }: { active?: string }) {
  return (
    <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
      {CATEGORIES.map(({ slug, label, icon: Icon }) => (
        <Link
          key={slug}
          href={`/recherche?cat=${slug}`}
          className={`flex shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
            active === slug ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/25"
          }`}
        >
          <Icon size={15} strokeWidth={1.75} className={active === slug ? "text-white" : "text-muted"} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
