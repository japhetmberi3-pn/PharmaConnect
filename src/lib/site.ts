"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

/** Contenus publiés et coordonnées du support (géré dans le back-office : Contenus, Paramètres). */
export type SiteInfo = {
  pages: { slug: string; title: string }[];
  faq: { slug: string; title: string; body: string | null }[];
  banner: { title: string; body: string | null } | null;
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
    pharmacy_registration_open?: boolean;
    delivery_enabled?: boolean;
    min_order_amount?: number;
    max_quantity_per_item?: number;
    low_stock_threshold?: number;
  };
};

let cache: Promise<SiteInfo | null> | null = null;

/** Chargé une fois par visite (pied de page, bandeau, page Assistance). */
export function useSiteInfo(): SiteInfo | null {
  const [info, setInfo] = useState<SiteInfo | null>(null);
  useEffect(() => {
    let alive = true;
    // Réponse incomplète (ancienne version du backend, proxy…) : valeurs par défaut, le site ne plante pas.
    cache ??= api<Partial<SiteInfo> | null>("/site")
      .then((d) => (d && typeof d === "object" ? { pages: d.pages ?? [], faq: d.faq ?? [], banner: d.banner ?? null, settings: d.settings ?? {} } : null))
      .catch(() => null);
    cache.then((d) => alive && setInfo(d));
    return () => {
      alive = false;
    };
  }, []);
  return info;
}
