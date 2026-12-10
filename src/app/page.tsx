import type { Metadata } from "next";
import { BadgeCheck, MapPin, ShieldCheck } from "lucide-react";
import { CategoryGrid } from "@/components/CategoryGrid";
import { FaqTeaser, HowItWorks, PharmacyCta } from "@/components/HomeSections";
import { JsonLd } from "@/components/JsonLd";
import { HeroShowcase, NearbyWhenSlides } from "@/components/home/HeroShowcase";
import { PopularSearches } from "@/components/home/PopularSearches";
import { SearchBar } from "@/components/SearchBar";
import { Tagline } from "@/components/SiteChrome";
import { SITE_URL, siteJsonLd } from "@/lib/seo";

export const metadata: Metadata = { alternates: { canonical: SITE_URL + "/" }, openGraph: { url: SITE_URL + "/" } };

const TRUST = [
  { icon: ShieldCheck, title: "Pharmacies vérifiées", text: "Chaque officine est contrôlée par MUZAYA avant d’apparaître." },
  { icon: BadgeCheck, title: "Prix et stocks à jour", text: "Mis à jour par les pharmacies elles-mêmes, à chaque vente." },
  { icon: MapPin, title: "Jusqu’à la porte", text: "Distance, horaires d’ouverture et itinéraire pas à pas." },
];

export default function Home() {
  return (
    <div className="space-y-14">
      <JsonLd data={siteJsonLd()} />

      <section className="relative overflow-hidden rounded-[28px] bg-brand px-5 py-9 text-white sm:rounded-[32px] sm:px-10 sm:py-12 lg:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-lime/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 size-96 rounded-full bg-[#1f6b5e]/40 blur-3xl" />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_380px] lg:items-center">
          <div className="min-w-0">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-lime ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" /> Brazzaville · Pointe-Noire · partout au Congo
            </p>
            <h1 className="text-[38px] leading-[1.05] font-semibold tracking-[-0.025em] sm:text-[54px]">
              <Tagline />
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/75">
              Trouvez quelle pharmacie l’a en stock, comparez les prix et réservez-le en ligne. Plus besoin de faire le tour des officines.
            </p>
            <div className="mt-7 max-w-2xl">
              <SearchBar large />
            </div>
            <PopularSearches />
          </div>
          <HeroShowcase />
        </div>
      </section>

      <NearbyWhenSlides />

      <ul className="grid gap-4 sm:grid-cols-3">
        {TRUST.map((t) => (
          <li key={t.title} className="flex gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime-soft text-brand"><t.icon size={19} /></span>
            <span>
              <span className="block text-sm font-semibold">{t.title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{t.text}</span>
            </span>
          </li>
        ))}
      </ul>

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight">Parcourir par besoin</h2>
        </div>
        <CategoryGrid />
      </section>

      <HowItWorks />

      <PharmacyCta />

      <FaqTeaser />
    </div>
  );
}
