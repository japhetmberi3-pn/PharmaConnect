/** Historique de la pharmacie (GET /shop/history). */

export type HistoryType = "vente" | "commande" | "stock" | "caisse";

export interface HistoryEvent {
  type: HistoryType;
  at: string;
  title: string;
  detail: string | null;
  amount: number | null;
  actor: string | null;
  tag: string | null;
  url: string;
}

export interface HistoryPage {
  from: string;
  to: string;
  counts: Record<HistoryType, number>;
  total: number;
  truncated: boolean;
  page: number;
  last_page: number;
  events: HistoryEvent[];
  products: { id: number; name: string }[];
}

export const HISTORY_TYPES: { key: HistoryType; label: string }[] = [
  { key: "vente", label: "Ventes" },
  { key: "commande", label: "Commandes" },
  { key: "stock", label: "Stock" },
  { key: "caisse", label: "Caisse" },
];

/** Regroupe les événements par jour (« Aujourd'hui », « Hier », « lundi 8 décembre »), dans l'ordre reçu. */
export function groupByDay(events: HistoryEvent[], now: Date = new Date()): { day: string; label: string; events: HistoryEvent[] }[] {
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = key(now);
  const yesterday = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const groups: { day: string; label: string; events: HistoryEvent[] }[] = [];
  for (const e of events) {
    const d = new Date(e.at);
    const day = key(d);
    let g = groups[groups.length - 1];
    if (!g || g.day !== day) {
      const label =
        day === today ? "Aujourd’hui" : day === yesterday ? "Hier" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
      g = { day, label, events: [] };
      groups.push(g);
    }
    g.events.push(e);
  }
  return groups;
}

/** Date limite d'affichage d'une commande terminée dans l'historique du client (30 jours). */
export const CLIENT_HISTORY_DAYS = 30;

export function historyExpiry(status: string, updatedAt: string | null | undefined): Date | null {
  if (!updatedAt || !["delivered", "cancelled", "completed"].includes(status)) return null;
  const d = new Date(updatedAt);
  d.setDate(d.getDate() + CLIENT_HISTORY_DAYS);
  return d;
}
