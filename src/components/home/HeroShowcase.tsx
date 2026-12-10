"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight } from "lucide-react";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { NearbyPharmacies } from "@/components/home/NearbyPharmacies";
import { cn } from "@/lib/utils";
import { slideLinkKind } from "@/lib/links";
import { useSiteInfo, type SiteSlide } from "@/lib/site";

/**
 * Boîte de droite de l'accueil : carrousel d'images géré dans le back-office
 * (Contenus → Images de l'accueil). Sans image publiée, on garde les pharmacies proches.
 */
export function HeroShowcase() {
  const site = useSiteInfo();
  const slides = site?.slides ?? [];

  if (!site) return <div className="h-[360px] animate-pulse rounded-[24px] bg-white/10" aria-hidden="true" />;
  if (slides.length === 0) return <NearbyPharmacies />;
  return <SlideBox slides={slides} />;
}

/** Quand le carrousel occupe l'accueil, les pharmacies proches passent juste en dessous. */
export function NearbyWhenSlides() {
  const site = useSiteInfo();
  if (!site?.slides.length) return null;
  return (
    <section aria-labelledby="proches" className="grid gap-6 lg:grid-cols-[1fr_420px] lg:items-center">
      <div>
        <h2 id="proches" className="text-2xl font-semibold tracking-tight">Les pharmacies près de vous</h2>
        <p className="mt-2 max-w-lg text-muted">Celles qui sont ouvertes maintenant s’affichent en premier. Partagez votre position pour voir les plus proches et l’itinéraire.</p>
      </div>
      <div className="rounded-[24px] border border-line shadow-[0_12px_32px_rgba(11,61,54,0.08)]"><NearbyPharmacies /></div>
    </section>
  );
}

function SlideBox({ slides }: { slides: SiteSlide[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  // Défilement automatique toutes les 6 s, en pause au survol ; arrêté si l'utilisateur préfère moins d'animations.
  const plugins = useMemo(() => {
    const calm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return calm ? [] : [Autoplay({ delay: 6000, stopOnInteraction: false, stopOnMouseEnter: true })];
  }, []);

  useEffect(() => {
    if (!api) return;
    const sync = () => setCurrent(api.selectedScrollSnap());
    sync();
    api.on("select", sync);
    return () => {
      api.off("select", sync);
    };
  }, [api]);

  return (
    <Carousel setApi={setApi} opts={{ loop: slides.length > 1 }} plugins={plugins} className="group overflow-hidden rounded-[24px] bg-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.25)]" aria-label="À la une">
      <CarouselContent className="ml-0 h-[340px] sm:h-[400px]">
        {slides.map((s, i) => (
          <CarouselItem key={`${s.image_url}-${i}`} className="relative h-full pl-0" aria-label={`${i + 1} sur ${slides.length}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- image du back-office, taille libre */}
            <img src={s.image_url} alt="" className="absolute inset-0 size-full object-cover" loading={i === 0 ? "eager" : "lazy"} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 pb-12 text-white">
              <p className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">{s.title}</p>
              {s.body && <p className="mt-1.5 line-clamp-2 text-sm text-white/85">{s.body}</p>}
              {s.link && <SlideLink href={s.link} />}
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>

      {slides.length > 1 && (
        <>
          <CarouselPrevious variant="glass" className="top-4 right-14 backdrop-blur" />
          <CarouselNext variant="glass" className="top-4 right-4 backdrop-blur" />
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
            {slides.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => api?.scrollTo(i)}
                aria-label={`Afficher l’image ${i + 1}`}
                aria-current={i === current}
                className={cn("h-1.5 cursor-pointer rounded-full transition-all", i === current ? "w-6 bg-lime" : "w-1.5 bg-white/50 hover:bg-white/80")}
              />
            ))}
          </div>
        </>
      )}
    </Carousel>
  );
}

/** Lien interne (navigation du site) ou externe en https (nouvel onglet). */
function SlideLink({ href }: { href: string }) {
  const cls = "mt-3 inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-1.5 text-[13px] font-medium text-brand hover:bg-[#cde65a]";
  const kind = slideLinkKind(href);
  if (kind === "internal") {
    return (
      <Link href={href} className={cls}>
        Découvrir <ArrowRight size={14} />
      </Link>
    );
  }
  if (kind !== "external") return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      Découvrir <ArrowRight size={14} />
    </a>
  );
}
