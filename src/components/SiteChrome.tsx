"use client";

import Link from "next/link";
import { useState } from "react";
import { Megaphone, Wrench, X } from "lucide-react";
import { useSiteInfo } from "@/lib/site";

/** Bandeau d'annonce (contenu « bandeau » publié, ou message d'information des Paramètres). */
export function SiteBanner() {
  const info = useSiteInfo();
  const [hidden, setHidden] = useState(false);
  const text = info?.settings.maintenance_message || info?.banner?.title;
  if (!text || hidden) return null;
  const detail = !info?.settings.maintenance_message ? info?.banner?.body : null;
  return (
    <div className="flex items-center justify-center gap-2 bg-brand px-4 py-2 text-center text-[13px] text-white print:hidden" role="status">
      <Megaphone size={15} className="shrink-0 text-lime" />
      <span>
        {text}
        {detail && <span className="text-white/75"> — {detail}</span>}
      </span>
      <button type="button" className="ml-2 cursor-pointer text-white/70 hover:text-white" onClick={() => setHidden(true)} aria-label="Masquer l’annonce">
        <X size={15} />
      </button>
    </div>
  );
}

/** Liens du pied de page : pages publiées, FAQ, assistance et contacts du support. */
export function FooterLinks() {
  const info = useSiteInfo();
  const s = info?.settings ?? {};
  return (
    <>
      {info?.pages.map((p) => (
        <Link key={p.slug} href={`/pages/${p.slug}`} className="hover:text-ink">
          {p.title}
        </Link>
      ))}
      {(info?.faq.length ?? 0) > 0 && (
        <Link href="/faq" className="hover:text-ink">
          Questions fréquentes
        </Link>
      )}
      <Link href="/assistance" className="hover:text-ink">
        Assistance
      </Link>
      {s.support_phone && (
        <a href={`tel:${s.support_phone.replace(/\s/g, "")}`} className="hover:text-ink">
          {s.support_phone}
        </a>
      )}
      {s.support_email && (
        <a href={`mailto:${s.support_email}`} className="hover:text-ink">
          {s.support_email}
        </a>
      )}
      {s.support_hours && <span>Support : {s.support_hours}</span>}
      {s.social_facebook && (
        <a href={s.social_facebook} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
          Facebook
        </a>
      )}
      {s.social_instagram && (
        <a href={s.social_instagram} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
          Instagram
        </a>
      )}
    </>
  );
}

/** « Inscrire ma pharmacie » : masqué si les inscriptions de pharmacies sont fermées (Paramètres). */
export function PharmacySignupLink() {
  const info = useSiteInfo();
  if (info && info.settings.pharmacy_registration_open === false) return null;
  return (
    <Link href="/inscription?role=vendeur" className="hover:text-ink">
      Inscrire ma pharmacie
    </Link>
  );
}

/** Mode maintenance (Paramètres) : page d'attente pour les visiteurs et les clients. */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const info = useSiteInfo();
  if (!info?.settings.maintenance_mode) return <>{children}</>;
  const s = info.settings;
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
        <Wrench size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">{s.platform_name ?? "PharmaConnect"} est en maintenance</h1>
      <p className="mt-3 text-muted">{s.maintenance_message || "Nous améliorons la plateforme. Les réservations reprendront très bientôt."}</p>
      {(s.support_phone || s.support_email) && (
        <p className="mt-5 text-sm text-muted">
          Besoin urgent ? {s.support_phone && <a className="link" href={`tel:${s.support_phone.replace(/\s/g, "")}`}>{s.support_phone}</a>}
          {s.support_phone && s.support_email && " · "}
          {s.support_email && <a className="link" href={`mailto:${s.support_email}`}>{s.support_email}</a>}
        </p>
      )}
    </div>
  );
}

/** Mentions légales du pied de page (Paramètres : raison sociale, RCCM, NIU, adresse). */
export function LegalLine() {
  const s = useSiteInfo()?.settings;
  const parts = [s?.company_name, s?.company_rccm && `RCCM ${s.company_rccm}`, s?.company_niu && `NIU ${s.company_niu}`, s?.company_address].filter(Boolean);
  return <span>© 2026 {s?.platform_name ?? "PharmaConnect"}{parts.length ? ` · ${parts.join(" · ")}` : " · Congo-Brazzaville"}</span>;
}

/** Grand titre de l'accueil : slogan des Paramètres (« Trouvez votre médicament. » par défaut). */
export function Tagline() {
  const tagline = useSiteInfo()?.settings.platform_tagline;
  return <>{tagline || "Trouvez votre médicament."}</>;
}
