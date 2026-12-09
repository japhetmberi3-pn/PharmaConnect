import { BadgeCheck } from "lucide-react";

/**
 * Badge « Pharmacie certifiée PharmaConnect » : obtenu automatiquement à partir de 50 produits en vente.
 * `compact` : simple pictogramme à côté d'un nom (cartes produits, listes).
 */
export function CertifiedBadge({ certifiedAt, compact = false }: { certifiedAt?: string | null; compact?: boolean }) {
  if (!certifiedAt) return null;
  const title = "Pharmacie certifiée PharmaConnect : catalogue d’au moins 50 produits en vente";
  if (compact) return <BadgeCheck size={15} className="shrink-0 text-brand" aria-label="Pharmacie certifiée" role="img"><title>{title}</title></BadgeCheck>;
  return (
    <span title={title} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">
      <BadgeCheck size={14} /> Pharmacie certifiée
    </span>
  );
}
