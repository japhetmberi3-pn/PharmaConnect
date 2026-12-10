import type { OrderStatus, Role } from "./types";

const fcfa = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export function formatPrice(value: string | number | null | undefined): string {
  return `${fcfa.format(Number(value ?? 0))} FCFA`;
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** « il y a 3 h », puis la date au-delà d'une semaine. */
export function timeAgo(value: string | null | undefined): string {
  if (!value) return "—";
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
  return formatDate(value);
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  shipped: "Prête",
  delivered: "Terminée",
  cancelled: "Annulée",
};

export const STATUS_DOT: Record<OrderStatus, string> = {
  pending: "bg-amber-500",
  confirmed: "bg-sky-600",
  preparing: "bg-indigo-500",
  shipped: "bg-violet-500",
  delivered: "bg-brand",
  cancelled: "bg-stone-400",
};

export const ROLE_LABEL: Record<Role, string> = {
  client: "Client",
  vendeur: "Pharmacie",
  seller: "Pharmacie",
  admin: "Administrateur",
};

export const isPharmacist = (role?: Role) => role === "vendeur" || role === "seller";

/** Seuil d'alerte de stock faible. */
export const LOW_STOCK = 5;

export function availability(stock: number): { label: string; dot: string } {
  if (stock <= 0) return { label: "Rupture", dot: "bg-red-500" };
  if (stock <= LOW_STOCK) return { label: `Stock faible · ${stock}`, dot: "bg-amber-500" };
  return { label: `En stock · ${stock}`, dot: "bg-brand" };
}

export function orderTotal(items: { price: string | number; quantity: number }[]): number {
  return items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
}

/**
 * La description d'une pharmacie contient des lignes « Adresse : … », « Téléphone : … ».
 * On les sépare du texte libre pour les afficher proprement.
 */
export function parseDetails(description: string | null): { fields: [string, string][]; text: string } {
  const fields: [string, string][] = [];
  const rest: string[] = [];
  for (const line of (description ?? "").split("\n")) {
    const m = line.match(/^\s*([A-Za-zÀ-ÿ' ]{3,20}?)\s*:\s*(.+)$/);
    if (m) fields.push([m[1].trim(), m[2].trim()]);
    else if (line.trim()) rest.push(line.trim());
  }
  return { fields, text: rest.join("\n") };
}

export function detail(description: string | null, key: string): string | undefined {
  return parseDetails(description).fields.find(([k]) => k.toLowerCase() === key.toLowerCase())?.[1];
}

/** Mois courts en français, même si le serveur les renvoie en anglais (« Jul » → « juil. »). */
const MONTHS_FR: Record<string, string> = { jan: "janv.", feb: "févr.", mar: "mars", apr: "avr.", may: "mai", jun: "juin", jul: "juil.", aug: "août", sep: "sept.", oct: "oct.", nov: "nov.", dec: "déc." };
export function monthFr(label: string): string {
  return MONTHS_FR[label.trim().slice(0, 3).toLowerCase()] ?? label;
}

/** Évolution en % d'un mois sur l'autre (null si le mois précédent est à zéro : pas de comparaison possible). */
export function monthTrend(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
