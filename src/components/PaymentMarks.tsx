"use client";

import { useEffect, useState } from "react";
import { Banknote } from "lucide-react";
import { api } from "@/lib/api";
import type { PaymentMethodOption } from "@/lib/types";
import { loadDeliveryMethods, type DeliveryMethodOption } from "./DeliveryChoice";

/*
 * Pastilles des moyens de paiement et des services de livraison (pied de page, panier),
 * comme les logos « Visa / PayPal / DHL » des grands sites. Simples pastilles de texte
 * aux couleurs de chaque opérateur : pas de logo de marque copié.
 */

/** Pastilles d'un mode de paiement (Mobile Money = MTN MoMo + Airtel Money). */
export function PaymentChips({ code, muted = false }: { code: string; muted?: boolean }) {
  const base = "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide";
  if (code === "mobile_money")
    return (
      <>
        <span className={`${base} bg-[#ffcc00] text-black ${muted ? "opacity-60" : ""}`}>MTN MoMo</span>
        <span className={`${base} bg-[#e40000] text-white ${muted ? "opacity-60" : ""}`}>Airtel Money</span>
      </>
    );
  if (code === "cash_on_delivery")
    return (
      <span className={`${base} bg-[#e2f3e5] text-[#1e7b3a] ${muted ? "opacity-60" : ""}`}>
        <Banknote size={12} aria-hidden="true" /> Espèces
      </span>
    );
  return null;
}

let payCache: Promise<PaymentMethodOption[]> | null = null;

/** Bandeau « Paiements acceptés · Livraison » (données du back-office ; rien si non connecté). */
export function PaymentAndDeliveryBand() {
  const [pay, setPay] = useState<PaymentMethodOption[]>([]);
  const [deliv, setDeliv] = useState<DeliveryMethodOption[]>([]);

  useEffect(() => {
    let alive = true;
    payCache ??= api<PaymentMethodOption[]>("/payment-methods?all=1").catch(() => ((payCache = null), []));
    payCache.then((l) => alive && setPay(l.filter((m) => m.enabled))).catch(() => {});
    loadDeliveryMethods().then((l) => alive && setDeliv(l)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!pay.length && !deliv.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {pay.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold tracking-[0.1em] text-lime uppercase">Paiements acceptés</span>
          {pay.map((m) => (
            <span key={m.code} className="flex items-center gap-1.5" title={m.coming_soon ? `${m.name} : bientôt` : m.name}>
              <PaymentChips code={m.code} muted={m.coming_soon} />
              {m.coming_soon && <span className="text-[11px] text-white/55">(bientôt)</span>}
            </span>
          ))}
        </div>
      )}
      {deliv.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold tracking-[0.1em] text-lime uppercase">Livraison</span>
          {deliv.map((m) => (
            <span key={m.id} className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-0.5 text-[11px] text-white/85">
              {m.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.logo_url} alt="" className="size-4 rounded-sm bg-white object-contain" />
              )}
              {m.name}
              {m.partner ? ` · ${m.partner}` : ""}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
