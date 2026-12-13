"use client";

import Link from "next/link";
import { BadgeCheck, CalendarCheck, MapPin, Search, ShieldCheck, Store } from "lucide-react";
import { useSiteInfo } from "@/lib/site";
import { textFor } from "@/lib/texts";

/** Sous-titre et repères de confiance sous le grand titre de l'accueil. */
export function HomeIntro() {
  const s = useSiteInfo()?.settings;
  const chips = [
    { icon: ShieldCheck, text: "Pharmacies vérifiées par PharmaConnect" },
    { icon: BadgeCheck, text: "Prix et disponibilités à jour" },
    { icon: MapPin, text: "Itinéraire jusqu’à la pharmacie" },
  ];
  return (
    <>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">
        Comparez les prix des pharmacies partenaires, vérifiez qu’un médicament est disponible et réservez-le pour le retirer{s?.delivery_enabled === false ? "" : " ou vous le faire livrer"}.
      </p>
      <ul className="mt-6 flex flex-wrap gap-2">
        {chips.map((c) => (
          <li key={c.text} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] text-ink/80 ring-1 ring-line">
            <c.icon size={15} className="text-brand" /> {c.text}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Comment ça marche : trois étapes. */
export function HowItWorks() {
  const texts = useSiteInfo()?.texts;
  const steps = [
    { icon: Search, title: textFor("home.step1_title", texts), text: textFor("home.step1_text", texts) },
    { icon: Store, title: textFor("home.step2_title", texts), text: textFor("home.step2_text", texts) },
    { icon: CalendarCheck, title: textFor("home.step3_title", texts), text: textFor("home.step3_text", texts) },
  ];
  return (
    <section>
      <h2 className="mb-4 text-[15px] font-semibold">{textFor("home.how_title", texts)}</h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((st, i) => (
          <li key={i} className="panel flex gap-4 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand">{i + 1}</span>
            <span>
              <span className="flex items-center gap-1.5 font-semibold">
                <st.icon size={16} className="text-brand" /> {st.title}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{st.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Aperçu de la FAQ publiée (Contenus du back-office). */
export function FaqTeaser() {
  const faq = useSiteInfo()?.faq ?? [];
  if (faq.length === 0) return null;
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold">Questions fréquentes</h2>
        <Link href="/faq" className="text-sm text-muted hover:text-ink">
          Tout voir
        </Link>
      </div>
      <div className="panel divide-y divide-line">
        {faq.slice(0, 4).map((q) => (
          <details key={q.slug} className="px-5 py-4">
            <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">{q.title}</summary>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{q.body}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
