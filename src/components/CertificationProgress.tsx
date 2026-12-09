import { BadgeCheck } from "lucide-react";

/** Progression vers la certification PharmaConnect (espace pharmacie). */
export function CertificationProgress({ certifiedAt, onSale, threshold }: { certifiedAt?: string | null; onSale: number; threshold: number }) {
  const pct = Math.min(100, Math.round((onSale / threshold) * 100));
  return (
    <div className="panel flex flex-wrap items-center gap-4 p-5">
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${certifiedAt ? "bg-brand text-lime" : "bg-chip text-muted"}`}>
        <BadgeCheck size={22} />
      </span>
      <div className="min-w-[220px] flex-1">
        <p className="font-medium">{certifiedAt ? "Votre pharmacie est certifiée PharmaConnect" : "Certification PharmaConnect"}</p>
        <p className="text-sm text-muted">
          {certifiedAt
            ? `Le badge apparaît sur votre fiche et vos produits, et votre abonnement PharmaConnect est activé. Gardez au moins ${threshold} produits en vente pour le conserver.`
            : `Encore ${Math.max(0, threshold - onSale)} produit${threshold - onSale > 1 ? "s" : ""} en vente pour l’obtenir (${onSale} / ${threshold}).`}
        </p>
        <div className="mt-2 h-2 rounded-full bg-chip" role="progressbar" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={onSale} aria-label="Produits en vente">
          <div className="h-2 rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
