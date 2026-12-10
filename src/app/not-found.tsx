import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, Pill, Store } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false, follow: false } };

/** Page 404 : adresse inconnue, médicament ou pharmacie retirés du site. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl py-8 text-center">
      <p className="text-[64px] leading-none font-semibold tracking-tight text-brand/15">404</p>
      <h1 className="mt-2 text-[28px] font-semibold tracking-tight">Cette page est introuvable</h1>
      <p className="mx-auto mt-3 max-w-md text-[15px] text-muted">
        Le lien est peut-être incomplet, ou le médicament ou la pharmacie n’est plus proposé sur PharmaConnect. Cherchez directement ce dont vous avez besoin :
      </p>
      <div className="mt-6 text-left">
        <SearchBar />
      </div>
      <div className="mt-8 grid gap-3 text-left sm:grid-cols-3">
        {[
          { href: "/produits", icon: Pill, label: "Tous les médicaments" },
          { href: "/pharmacies", icon: Store, label: "Les pharmacies" },
          { href: "/assistance", icon: LifeBuoy, label: "Besoin d’aide ?" },
        ].map(({ href, icon: Icon, label }) => (
          <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-medium ring-1 ring-line/60 hover:ring-brand/30">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><Icon size={17} /></span>
            {label}
          </Link>
        ))}
      </div>
      <Link href="/" className="mt-8 inline-block text-sm text-muted hover:text-ink">← Retour à l’accueil</Link>
    </div>
  );
}
