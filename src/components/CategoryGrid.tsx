import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

/** Grille des catégories, séparées par des filets. */
export function CategoryGrid() {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
      {CATEGORIES.map(({ slug, label, icon: Icon }) => (
        <li key={slug} className="bg-white">
          <Link href={`/recherche?cat=${slug}`} className="group flex h-full flex-col gap-6 p-4 transition-colors hover:bg-paper">
            <Icon size={20} strokeWidth={1.5} className="text-muted transition-colors group-hover:text-brand" />
            <span className="text-sm font-medium">{label}</span>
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
