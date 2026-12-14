"use client";

import { Bike, Car, Check, Footprints, KeyRound, Phone, TriangleAlert, Truck } from "lucide-react";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";

const STEPS = [
  { key: "to_assign", label: "Livraison en préparation" },
  { key: "assigned", label: "Livreur choisi" },
  { key: "on_the_way", label: "En route" },
  { key: "delivered", label: "Livrée" },
] as const;

const VEHICLE: Record<string, { label: string; Icon: typeof Bike }> = {
  moto: { label: "à moto", Icon: Bike },
  velo: { label: "à vélo", Icon: Bike },
  voiture: { label: "en voiture", Icon: Car },
  pied: { label: "à pied", Icon: Footprints },
};

/** Suivi de la livraison à domicile, côté client : étapes, livreur et code de remise. */
export function DeliveryTracker({ order, isOwner }: { order: Order; isOwner: boolean }) {
  if (order.order_type !== "delivery" || !order.delivery_status || order.status === "cancelled") return null;

  const status = order.delivery_status;
  const failed = status === "failed";
  const step = failed ? 1 : STEPS.findIndex((s) => s.key === status);
  const courier = order.courier;
  const vehicle = courier?.vehicle ? VEHICLE[courier.vehicle] : undefined;

  return (
    <section className="panel mt-6 p-5">
      <div className="flex items-center gap-2">
        <Truck size={18} className="text-brand" />
        <h2 className="font-semibold">Suivi de la livraison</h2>
        {(order.delivery_fee ?? 0) > 0 && (
          <span className="ml-auto text-sm text-muted">
            {order.delivery_method_name ? `${order.delivery_method_name} · ` : "Frais de livraison : "}
            <span className="font-medium text-ink">{formatPrice(order.delivery_fee ?? 0)}</span>
          </span>
        )}
      </div>

      <ol className="mt-4 grid grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li
            key={s.key}
            className={`border-t-2 pt-2 text-xs sm:text-sm ${i <= step && !failed ? "border-brand text-ink" : "border-line text-muted"} ${i === step ? "font-medium" : ""}`}
          >
            {i < step || status === "delivered" ? <Check size={13} className="mr-1 inline text-brand" /> : null}
            {s.label}
          </li>
        ))}
      </ol>

      {failed && (
        <div className="mt-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" />
          <p>
            Le livreur n&apos;a pas pu vous remettre la commande
            {order.delivery_failed_reason ? ` (${order.delivery_failed_reason})` : ""}. La pharmacie va vous recontacter pour un
            nouveau passage.
          </p>
        </div>
      )}

      {courier && status !== "delivered" && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-paper p-3 text-sm">
          {vehicle ? <vehicle.Icon size={18} className="text-muted" /> : <Truck size={18} className="text-muted" />}
          <p>
            Votre livreur : <span className="font-medium">{courier.name}</span>
            {vehicle ? ` ${vehicle.label}` : ""}
            {status === "on_the_way" && order.out_for_delivery_at ? `, parti à ${new Date(order.out_for_delivery_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </p>
          {courier.phone && (
            <a href={`tel:${courier.phone.replace(/\s/g, "")}`} className="btn btn-ghost ml-auto h-9 gap-2 text-sm">
              <Phone size={15} /> Appeler {courier.phone}
            </a>
          )}
        </div>
      )}

      {isOwner && order.delivery_code && status !== "delivered" && (
        <div className="mt-4 flex items-center gap-4 rounded-lg border border-dashed border-brand/40 p-4">
          <KeyRound size={22} className="shrink-0 text-brand" />
          <div>
            <p className="text-sm text-muted">Donnez ce code au livreur à la remise du colis :</p>
            <p className="mt-0.5 font-mono text-3xl font-semibold tracking-[0.35em]">{order.delivery_code}</p>
            <p className="mt-1 text-xs text-muted">Ne le communiquez qu&apos;au moment où vous recevez vos médicaments.</p>
          </div>
        </div>
      )}

      {status === "delivered" && (
        <p className="mt-4 text-sm text-[#1e7b3a]">
          <Check size={15} className="mr-1 inline" />
          Livrée{order.delivered_at ? ` le ${formatDate(order.delivered_at, true)}` : ""}.
        </p>
      )}
    </section>
  );
}
