"use client";

import Link from "next/link";
import { BadgeCheck, Clock, Mail, MessageCircle, Phone } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useSiteInfo } from "@/lib/site";
import { isPharmacist } from "@/lib/format";
import { textFor } from "@/lib/texts";
import { PaymentAndDeliveryBand } from "./PaymentMarks";

/**
 * Pied de page du site : présentation, liens par rubrique, contacts du support et mentions légales.
 * Contenus et coordonnées viennent du back-office (Contenus, Paramètres).
 * `inset` : version carte arrondie, dans la mise en page des comptes connectés.
 */
export function SiteFooter({ inset = false }: { inset?: boolean }) {
  const { user } = useAuth();
  const info = useSiteInfo();
  const s = info?.settings ?? {};
  const name = s.platform_name || "PharmaConnect";
  const legal = [s.company_name, s.company_rccm && `RCCM ${s.company_rccm}`, s.company_niu && `NIU ${s.company_niu}`, s.company_address].filter(Boolean);

  const col = (title: string, links: (false | null | undefined | { href: string; label: string; external?: boolean })[]) => (
    <div>
      <p className="mb-3 text-[11px] font-semibold tracking-[0.1em] text-lime uppercase">{title}</p>
      <ul className="space-y-2 text-[14px]">
        {links.filter(Boolean).map((l) => {
          const link = l as { href: string; label: string; external?: boolean };
          return (
            <li key={link.href}>
              {link.external ? (
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-white/75 transition-colors hover:text-white">
                  {link.label}
                </a>
              ) : (
                <Link href={link.href} className="text-white/75 transition-colors hover:text-white">
                  {link.label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <footer className={`bg-brand text-white print:hidden ${inset ? "rounded-3xl" : ""}`}>
      <div className={`mx-auto grid gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.3fr] ${inset ? "" : "max-w-6xl"}`}>
        <div className="sm:col-span-2 lg:col-span-1">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <svg width="26" height="26" viewBox="0 0 22 22" aria-hidden="true">
              <rect width="22" height="22" rx="6" fill="#d9f06b" />
              <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill="#0b3d36" />
            </svg>
            {name}
          </p>
          <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-white/70">{textFor("footer.about", info?.texts)}</p>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/85">
            <BadgeCheck size={14} className="text-lime" /> {textFor("footer.badge", info?.texts)}
          </p>
        </div>

        {col("Découvrir", [
          { href: "/produits", label: "Médicaments" },
          { href: "/pharmacies", label: "Pharmacies" },
          { href: "/recherche", label: "Rechercher" },
          (info?.faq.length ?? 0) > 0 && { href: "/faq", label: "Questions fréquentes" },
        ])}

        {col("Pharmacies", user && isPharmacist(user.role) ? [
          { href: "/pharmacie", label: "Espace pharmacie" },
          { href: "/pharmacie/abonnement", label: "Certification et abonnement" },
        ] : [
          { href: "/pharmacies", label: "Pharmacies partenaires" },
          { href: "/assistance", label: "Référencer ma pharmacie" },
        ])}

        {col("Aide", [
          { href: "/assistance", label: "Assistance" },
          { href: "/retours", label: "Donner un retour" },
          ...(info?.pages ?? []).map((p) => ({ href: `/pages/${p.slug}`, label: p.title })),
        ])}

        <div>
          <p className="mb-3 text-[11px] font-semibold tracking-[0.1em] text-lime uppercase">Contact</p>
          <ul className="space-y-2.5 text-[14px] text-white/75">
            {s.support_phone && (
              <li>
                <a href={`tel:${s.support_phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:text-white">
                  <Phone size={15} className="text-lime" /> {s.support_phone}
                </a>
              </li>
            )}
            {s.support_whatsapp && (
              <li>
                <a href={`https://wa.me/${s.support_whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-white">
                  <MessageCircle size={15} className="text-lime" /> WhatsApp
                </a>
              </li>
            )}
            {s.support_email && (
              <li>
                <a href={`mailto:${s.support_email}`} className="inline-flex items-center gap-2 break-all hover:text-white">
                  <Mail size={15} className="shrink-0 text-lime" /> {s.support_email}
                </a>
              </li>
            )}
            {s.support_hours && (
              <li className="inline-flex items-center gap-2">
                <Clock size={15} className="text-lime" /> {s.support_hours}
              </li>
            )}
            {!s.support_phone && !s.support_email && !s.support_whatsapp && (
              <li>
                <Link href="/assistance" className="hover:text-white">
                  Écrire au support
                </Link>
              </li>
            )}
          </ul>
          {(s.social_facebook || s.social_instagram) && (
            <div className="mt-4 flex gap-2">
              {s.social_facebook && (
                <a href={s.social_facebook} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20">
                  Facebook
                </a>
              )}
              {s.social_instagram && (
                <a href={s.social_instagram} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20">
                  Instagram
                </a>
              )}
            </div>
          )}
        </div>
      </div>
      {user && (
        <div className="border-t border-white/10">
          <div className={`mx-auto px-6 py-4 ${inset ? "" : "max-w-6xl"}`}>
            <PaymentAndDeliveryBand />
          </div>
        </div>
      )}
      <div className="border-t border-white/10">
        <div className={`mx-auto flex flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-white/55 ${inset ? "" : "max-w-6xl"}`}>
          <span>
            © 2026 {name}
            {legal.length ? ` · ${legal.join(" · ")}` : " · Congo-Brazzaville"}
          </span>
          <span>Réservation en ligne · retrait en pharmacie{s.delivery_enabled !== false ? " ou livraison" : ""}</span>
        </div>
      </div>
    </footer>
  );
}
