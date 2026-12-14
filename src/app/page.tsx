import type { Metadata } from "next";
import { BadgeCheck, MapPin, ShieldCheck } from "lucide-react";
import { CategoryGrid } from "@/components/CategoryGrid";
import { FaqTeaser, HowItWorks } from "@/components/HomeSections";
import { HeroShowcase, NearbyWhenSlides } from "@/components/home/HeroShowcase";
import { PopularSearches } from "@/components/home/PopularSearches";
import { SearchBar } from "@/components/SearchBar";
import { Tagline } from "@/components/SiteChrome";
import { T } from "@/components/SiteText";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Accueil" };

const TRUST = [
  { icon: ShieldCheck, title: "home.trust1_title", text: "home.trust1_text" },
  { icon: BadgeCheck, title: "home.trust2_title", text: "home.trust2_text" },
  { icon: MapPin, title: "home.trust3_title", text: "home.trust3_text" },
] as const;

export default function Home() {
  return (
    <div className="space-y-14">

      <section className="relative overflow-hidden rounded-[28px] bg-brand px-5 py-9 text-white sm:rounded-[32px] sm:px-10 sm:py-12 lg:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-lime/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 size-96 rounded-full bg-[#1f6b5e]/40 blur-3xl" />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_380px] lg:items-center">
          <div className="min-w-0">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-lime ring-1 ring-white/15">
              <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" /> <T k="home.badge" />
            </p>
            <h1 className="text-[38px] leading-[1.05] font-semibold tracking-[-0.025em] sm:text-[54px]">
              <Tagline />
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/75">
              <T k="home.subtitle" />
            </p>
            <div className="mt-7 max-w-2xl">
              <div data-tour="search"><SearchBar large /></div>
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
              <span className="block text-sm font-semibold"><T k={t.title} /></span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-muted"><T k={t.text} /></span>
            </span>
          </li>
        ))}
      </ul>

      <section data-tour="categories">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight">Parcourir par besoin</h2>
        </div>
        <CategoryGrid />
      </section>

      <HowItWorks />


      <FaqTeaser />
    </div>
  );
}
