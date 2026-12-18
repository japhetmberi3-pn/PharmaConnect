import type { AppNotification } from "./types";

/** Présentation des notifications par type (icône, couleur, titre court), comme dans les grandes applications. */
export type NotifKind = "order" | "message" | "stock" | "account" | "support" | "announcement" | "other";

export const TYPE_KIND: Record<string, NotifKind> = {
  new_order: "order",
  order_status: "order",
  delivery: "order",
  delivery_update: "order",
  product_purchased: "order",
  order_paid: "order",
  prescription_received: "order",
  prescription_reviewed: "order",
  message_received: "message",
  stock_report: "stock",
  certification: "account",
  subscription: "account",
  support: "support",
  announcement: "announcement",
};

export const KIND_TITLE: Record<string, string> = {
  new_order: "Nouvelle commande",
  order_status: "Suivi de commande",
  delivery: "Votre livraison",
  delivery_update: "Livraison",
  product_purchased: "Commande enregistrée",
  order_paid: "Paiement reçu",
  prescription_received: "Ordonnance à vérifier",
  prescription_reviewed: "Votre ordonnance",
  message_received: "Nouveau message",
  stock_report: "État du stock",
  certification: "Certification",
  subscription: "Abonnement",
  support: "Assistance",
  announcement: "Annonce",
};

export const kindOf = (n: AppNotification): NotifKind => TYPE_KIND[n.data.type] ?? "other";
export const titleOf = (n: AppNotification): string => (typeof n.data.title === "string" && n.data.title) || KIND_TITLE[n.data.type] || "PharmaConnect";

/** Lien de la notification : uniquement une page du site, sinon la page Notifications. */
export function linkOf(n: AppNotification): string {
  const url = n.data.url;
  return typeof url === "string" && /^\/(?![\/\\])/.test(url) ? url : "/notifications";
}

/** Change le compteur tout de suite (avant la relecture du serveur) : -1 lue, -n tout lu, etc. */
export const NOTIF_DELTA_EVENT = "pharma:notif-delta";
export function notifDelta(delta: number | "reset") {
  window.dispatchEvent(new CustomEvent(NOTIF_DELTA_EVENT, { detail: delta }));
}

/** Compteur affiché sur la cloche : « 9+ » au-delà de 9. */
export const badge = (count: number): string | null => (count <= 0 ? null : count > 9 ? "9+" : String(count));

export interface NotifCategory {
  key: string;
  label: string;
  description: string;
  push: boolean;
}
