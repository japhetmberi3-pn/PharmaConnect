"use client";

import Link from "next/link";
import { BadgeCheck, CalendarCheck, Clock, MapPin, Search, ShieldCheck, Store } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useSiteInfo } from "@/lib/site";

/** Sous-titre et repères de confiance sous le grand titre de l'accueil. */
export function HomeIntro() {
  const s = useSiteInfo()?.settings;
  const chips = [
    { icon: ShieldCheck, text: "Pharmacies vérifiées par MUZAYA" },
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
  const steps = [
    { icon: Search, title: "Cherchez", text: "Tapez le nom du médicament ou de la substance active, ou parcourez les catégories." },
    { icon: Store, title: "Comparez", text: "Voyez les pharmacies qui l’ont en stock, leurs prix, leurs horaires et leur position." },
    { icon: CalendarCheck, title: "Réservez", text: "Réservez en ligne : la pharmacie prépare votre commande, vous la retirez au comptoir." },
  ];
  return (
    <section>
      <h2 className="mb-4 text-[15px] font-semibold">Comment ça marche</h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((st, i) => (
          <li key={st.title} className="panel flex gap-4 p-5">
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

/** Bandeau pour les pharmacies : inscription, certification (50 produits) et abonnement. */
export function PharmacyCta() {
  const { user } = useAuth();
  const s = useSiteInfo()?.settings;
  if (user || s?.pharmacy_registration_open === false) return null;
  return (
    <section className="overflow-hidden rounded-3xl bg-brand px-6 py-9 text-white sm:px-10">
      <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.12em] text-lime uppercase">Pharmaciens</p>
          <h2 className="mt-2 text-[26px] leading-tight font-semibold tracking-tight">Rendez votre officine visible en ligne</h2>
          <ul className="mt-4 grid gap-2 text-sm text-white/80 sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <Store size={16} className="text-lime" /> Catalogue, prix et stocks en temps réel
            </li>
            <li className="flex items-center gap-2">
              <CalendarCheck size={16} className="text-lime" /> Réservations des clients du quartier
            </li>
            <li className="flex items-center gap-2">
              <BadgeCheck size={16} className="text-lime" /> Badge « Pharmacie certifiée » dès 50 produits
            </li>
            <li className="flex items-center gap-2">
              <Clock size={16} className="text-lime" /> Back-office pour toute votre équipe
            </li>
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/inscription?role=vendeur" className="btn btn-lime h-11 px-6">
            Inscrire ma pharmacie
          </Link>
          <Link href="/assistance" className="btn h-11 border border-white/25 px-6 text-white hover:bg-white/10">
            Nous contacter
          </Link>
        </div>
      </div>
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
