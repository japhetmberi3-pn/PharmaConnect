import { api } from "./api";

/**
 * Historique personnel (façon « Mon activité » de Google) : le site signale les recherches
 * et les consultations ; le serveur calcule le libellé et le lien. Supprimé après 30 jours.
 */

export type ActivityType = "search" | "product" | "pharmacy" | "order";

export interface ActivityItem {
  id: number;
  type: ActivityType;
  label: string;
  detail: string | null;
  url: string;
  at: string;
}

export interface ActivityPage {
  items: ActivityItem[];
  page: number;
  last_page: number;
  total: number;
  counts: Partial<Record<ActivityType, number>>;
  retention_days: number;
}

export const ACTIVITY_TYPES: { key: ActivityType; label: string }[] = [
  { key: "search", label: "Recherches" },
  { key: "product", label: "Médicaments" },
  { key: "pharmacy", label: "Pharmacies" },
  { key: "order", label: "Commandes" },
];

/** Enregistre sans bloquer la page (une erreur réseau n'a aucune conséquence). */
export function recordActivity(entry: { type: "search"; q: string } | { type: "product" | "pharmacy"; id: number }) {
  api("/history", "POST", entry).catch(() => {});
}

/** Lien interne uniquement (le serveur ne renvoie que des chemins du site). */
export const isInternal = (url: string) => /^\/(?![\/\\])/.test(url);
