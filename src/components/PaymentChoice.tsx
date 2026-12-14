"use client";

import { useEffect, useState } from "react";
import { Banknote, Smartphone, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import type { PaymentMethodOption } from "@/lib/types";
import { PaymentChips } from "./PaymentMarks";

/*
 * « Choisir un mode de paiement » : cartes cliquables (GET /payment-methods?all=1).
 * - mode activé par l'admin : sélectionnable, badge « Disponible » ;
 * - mode « À venir » (pas encore intégré) : affiché grisé, non sélectionnable.
 * La valeur est le code envoyé au backend dans `payment_method` de la commande.
 */

const ICONS: Record<string, typeof Wallet> = {
  cash_on_delivery: Banknote,
  mobile_money: Smartphone,
};

/** Charge les modes une seule fois pour toute la page (plusieurs pharmacies = plusieurs formulaires). */
let cache: Promise<PaymentMethodOption[]> | null = null;
function loadMethods() {
  cache ??= api<PaymentMethodOption[]>("/payment-methods?all=1").catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

/** Libellés selon le mode de réception : on ne paie pas « à la livraison » quand on retire en pharmacie. */
const CASH_TEXT = {
  purchase: { name: "Payer sur place, à la pharmacie", description: "En espèces ou Mobile Money au comptoir, en récupérant votre commande." },
  delivery: { name: "Payer à la livraison", description: "En espèces au livreur, quand il vous remet la commande." },
} as const;

export function PaymentChoice({ value, onChange, name, mode }: { value: string; onChange: (code: string) => void; name: string; mode?: "purchase" | "delivery" }) {
  const [methods, setMethods] = useState<PaymentMethodOption[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadMethods()
      .then((list) => {
        if (!alive) return;
        setMethods(list);
        // Présélectionne le premier mode disponible.
        const first = list.find((m) => m.enabled && !m.coming_soon);
        if (first && !list.some((m) => m.code === value && m.enabled)) onChange(first.code);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // onChange/value : seulement au premier chargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <fieldset>
      <legend className="sr-only">Choisir un mode de paiement</legend>

      {failed && <p className="mt-1 text-sm text-red-700">Impossible de charger les modes de paiement. Rechargez la page.</p>}
      {!methods && !failed && <div className="mt-1 h-[72px] animate-pulse rounded-xl bg-chip" />}

      <div className="mt-1 space-y-2.5">
        {methods?.map((m) => {
          const available = m.enabled && !m.coming_soon;
          const checked = available && value === m.code;
          const Icon = ICONS[m.code] ?? Wallet;

          return (
            <label
              key={m.code}
              className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                !available
                  ? "cursor-not-allowed border-dashed border-line bg-paper/60 opacity-70"
                  : checked
                    ? "cursor-pointer border-brand bg-brand-soft/50 ring-1 ring-brand"
                    : "cursor-pointer border-line hover:border-brand/40"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={m.code}
                checked={checked}
                disabled={!available}
                onChange={() => onChange(m.code)}
                className="sr-only"
              />
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${available ? "bg-lime text-brand" : "bg-chip text-muted"}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{m.code === "cash_on_delivery" && mode ? CASH_TEXT[mode].name : m.name}</span>
                  {available ? (
                    <span className="pill bg-[#e2f3e5] text-[#1e7b3a]">Disponible</span>
                  ) : (
                    <span className="pill bg-chip text-ink/60">À venir</span>
                  )}
                </span>
                {(m.code === "cash_on_delivery" && mode ? CASH_TEXT[mode].description : m.description) && (
                  <span className="mt-0.5 block text-[13px] text-muted">{m.code === "cash_on_delivery" && mode ? CASH_TEXT[mode].description : m.description}</span>
                )}
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <PaymentChips code={m.code} muted={!available} />
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`mt-1 grid size-[18px] shrink-0 place-items-center rounded-full border-2 ${checked ? "border-brand" : "border-line"}`}
              >
                {checked && <span className="size-2 rounded-full bg-brand" />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export const PAYMENT_LABELS: Record<string, string> = {
  cash_on_delivery: "Paiement à la livraison",
  mobile_money: "MTN MoMo / Airtel Money",
};

export const PAYMENT_STATUS: Record<string, string> = {
  pending: "À régler à la remise",
  paid: "Payée",
  refunded: "Remboursée",
};
