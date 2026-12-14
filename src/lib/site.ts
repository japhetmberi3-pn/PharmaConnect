"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

/** Contenus publiés et coordonnées du support (géré dans le back-office : Contenus, Paramètres). */
export type SiteInfo = {
  pages: { slug: string; title: string }[];
  faq: { slug: string; title: string; body: string | null }[];
  banner: { title: string; body: string | null } | null;
  /** Images du carrousel de l'accueil (Contenus → Images de l'accueil). */
  slides: SiteSlide[];
  /** Textes modifiés dans le back-office (Textes du site) : clé → texte. */
  texts: Record<string, string>;
  settings: {
    platform_name?: string;
    platform_tagline?: string | null;
    company_name?: string | null;
    company_rccm?: string | null;
    company_niu?: string | null;
    company_address?: string | null;
    support_email?: string | null;
    support_phone?: string | null;
    support_whatsapp?: string | null;
    support_hours?: string | null;
    social_facebook?: string | null;
    social_instagram?: string | null;
    maintenance_mode?: boolean;
    maintenance_message?: string | null;
    client_registration_open?: boolean;
    delivery_enabled?: boolean;
    /** Frais ajoutés à une livraison à domicile (FCFA), payés au livreur. */
    delivery_fee?: number;
    min_order_amount?: number;
    max_quantity_per_item?: number;
    low_stock_threshold?: number;
  };
};

export type SiteSlide = { title: string; body: string | null; image_url: string; link: string | null };

/** Réponse incomplète ou d'une ancienne version du backend : valeurs par défaut, le site ne plante pas. */
export function normalizeSite(d: unknown): SiteInfo | null {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const x = d as Partial<SiteInfo>;
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    pages: list(x.pages),
    faq: list(x.faq),
    banner: x.banner ?? null,
    slides: list<SiteSlide>(x.slides).filter((s) => !!s && typeof s.image_url === "string" && s.image_url !== "" && typeof s.title === "string"),
    settings: x.settings && typeof x.settings === "object" ? x.settings : {},
    texts: x.texts && typeof x.texts === "object" && !Array.isArray(x.texts) ? Object.fromEntries(Object.entries(x.texts).filter(([, v]) => typeof v === "string")) : {},
  };
}

let cache: Promise<SiteInfo | null> | null = null;

/** Chargé une fois par visite (pied de page, bandeau, page Assistance). */
export function useSiteInfo(): SiteInfo | null {
  const [info, setInfo] = useState<SiteInfo | null>(null);
  useEffect(() => {
    let alive = true;
    cache ??= api<unknown>("/site")
      .then(normalizeSite)
      .catch(() => null);
    cache.then((d) => alive && setInfo(d));
    return () => {
      alive = false;
    };
  }, []);
  return info;
}
