"use client";

import { useEffect, useState } from "react";
import { Clock, Moon, Truck, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";

/*
 * « Choisir un service de livraison » : cartes cliquables (GET /delivery-methods),
 * avec logo, délai, prix et partenaire — comme sur les grands sites marchands.
 * Le prix du service choisi devient les frais de livraison de la commande.
 */

export type DeliveryMethodOption = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  delay_label: string | null;
  kind: string;
  logo_url: string | null;
  partner: string | null;
};

const ICONS: Record<string, typeof Truck> = { express: Zap, night: Moon, scheduled: Clock };

let cache: Promise<DeliveryMethodOption[]> | null = null;
export function loadDeliveryMethods() {
  cache ??= api<DeliveryMethodOption[]>("/delivery-methods").catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

export function DeliveryChoice({
  value,
  onChange,
  name,
  onLoaded,
}: {
  value: DeliveryMethodOption | null;
  onChange: (m: DeliveryMethodOption | null) => void;
  name: string;
  onLoaded?: (list: DeliveryMethodOption[]) => void;
}) {
  const [methods, setMethods] = useState<DeliveryMethodOption[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadDeliveryMethods()
      .then((list) => {
        if (!alive) return;
        setMethods(list);
        onLoaded?.(list);
        if (!value && list[0]) onChange(list[0]);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <fieldset>
      <legend className="sr-only">Choisir un service de livraison</legend>
      {failed && <p className="mt-1 text-sm text-red-700">Impossible de charger les services de livraison. Rechargez la page.</p>}
      {!methods && !failed && <div className="mt-1 h-[72px] animate-pulse rounded-xl bg-chip" />}
      {methods?.length === 0 && <p className="mt-1 text-sm text-muted">Aucun service de livraison pour le moment.</p>}

      <div className="mt-1 space-y-2.5">
        {methods?.map((m) => {
          const checked = value?.id === m.id;
          const Icon = ICONS[m.kind] ?? Truck;
          return (
            <label
              key={m.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${
                checked ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "border-line hover:border-brand/40"
              }`}
            >
              <input type="radio" name={name} value={m.id} checked={checked} onChange={() => onChange(m)} className="sr-only" />
              {m.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.logo_url} alt="" className="size-11 shrink-0 rounded-lg border border-line bg-white object-contain p-1" />
              ) : (
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-lime text-brand">
                  <Icon size={20} aria-hidden="true" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{m.name}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-2 text-[13px] text-muted">
                  {m.delay_label && <span>{m.delay_label}</span>}
                  {m.partner && <span>· Livré par {m.partner}</span>}
                </span>
                {m.description && <span className="mt-0.5 block text-[12px] text-muted">{m.description}</span>}
              </span>
              <span className={`shrink-0 whitespace-nowrap text-sm font-semibold ${m.price === 0 ? "text-[#1e7b3a]" : ""}`}>
                {m.price === 0 ? "Gratuit" : formatPrice(m.price)}
              </span>
              <span aria-hidden="true" className={`grid size-[18px] shrink-0 place-items-center rounded-full border-2 ${checked ? "border-brand" : "border-line"}`}>
                {checked && <span className="size-2 rounded-full bg-brand" />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
