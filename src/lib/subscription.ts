/** Abonnement de la pharmacie (attribué à la certification, géré par PharmaConnect), tel que renvoyé par /shop/subscription. */
export type SubscriptionOverview = {
  certification: { certified_at: string | null; products_on_sale: number; threshold: number };
  subscription: null | {
    id: number;
    plan: { id: number; name: string; description: string | null; price: number; duration_months: number; features: string[] | null };
    status: "active" | "suspended" | "expired" | "cancelled";
    suspension_reason: string | null;
    started_at: string;
    ends_at: string;
    days_left: number;
    payments: { amount: number; method: string; period_end: string; paid_at: string }[];
  };
};

export const period = (m: number) => (m === 12 ? "an" : m === 1 ? "mois" : `${m} mois`);
