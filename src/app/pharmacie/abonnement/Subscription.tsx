"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { CertificationProgress } from "@/components/CertificationProgress";
import { Alert, PageTitle, Section, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { period, type SubscriptionOverview } from "@/lib/subscription";

const STATUS: Record<string, [string, string]> = {
  active: ["Actif", "bg-emerald-50 text-emerald-800"],
  suspended: ["Suspendu", "bg-amber-50 text-amber-800"],
  expired: ["Expiré", "bg-red-50 text-red-700"],
  cancelled: ["Résilié", "bg-chip text-muted"],
};

/**
 * Abonnement de la pharmacie : attribué automatiquement dès la certification (50 produits en vente).
 * Paiement, renouvellement et changement d'offre se règlent directement avec l'équipe PharmaConnect.
 */
export function Subscription() {
  const [data, setData] = useState<SubscriptionOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<SubscriptionOverview>("/shop/subscription").then(setData).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const { certification: c, subscription: sub } = data;

  return (
    <div className="max-w-3xl">
      <PageTitle title="Mon abonnement" subtitle={`Votre abonnement PharmaConnect est activé dès que votre pharmacie est certifiée (${c.threshold} produits en vente).`} />

      <CertificationProgress certifiedAt={c.certified_at} onSale={c.products_on_sale} threshold={c.threshold} />

      {!c.certified_at ? (
        <div className="mt-6">
          <Alert tone="info">
            Ajoutez et mettez en vente vos produits : à {c.threshold} produits, votre pharmacie sera certifiée et votre abonnement activé.{" "}
            <Link href="/pharmacie/catalogue" className="link">
              Gérer mon catalogue
            </Link>
          </Alert>
        </div>
      ) : !sub ? (
        <div className="mt-6">
          <Alert tone="info">Votre pharmacie est certifiée : l’équipe PharmaConnect vous contactera pour activer votre abonnement.</Alert>
        </div>
      ) : (
        <>
          <Section title="Votre abonnement">
            <div className="panel p-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-lg font-semibold">{sub.plan.name}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[sub.status][1]}`}>{STATUS[sub.status][0]}</span>
              </div>
              {sub.plan.description && <p className="text-sm text-muted">{sub.plan.description}</p>}
              <p className="mt-2 text-sm">
                {formatPrice(sub.plan.price)} / {period(sub.plan.duration_months)} · depuis le {formatDate(sub.started_at)} · échéance le <strong>{formatDate(sub.ends_at)}</strong>
                {sub.status === "active" && <span className={sub.days_left <= 15 ? "text-amber-800" : "text-muted"}> (dans {sub.days_left} j)</span>}
              </p>
              {sub.suspension_reason && <p className="mt-2 text-sm text-amber-800">Motif : {sub.suspension_reason}</p>}
              {(sub.plan.features ?? []).length > 0 && (
                <ul className="mt-4 space-y-1 text-sm">
                  {(sub.plan.features ?? []).map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <Check size={15} className="mt-0.5 shrink-0 text-brand" /> {f}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Paiement, renouvellement ou changement d’offre : l’équipe PharmaConnect s’en occupe avec vous.</p>
            </div>
          </Section>

          {sub.payments.length > 0 && (
            <Section title="Paiements enregistrés">
              <div className="panel divide-y divide-line text-sm">
                {sub.payments.map((p, i) => (
                  <div key={i} className="flex flex-wrap justify-between gap-3 px-5 py-3">
                    <span>
                      {formatDate(p.paid_at)} · {formatPrice(p.amount)} · {p.method}
                    </span>
                    <span className="text-muted">période jusqu’au {formatDate(p.period_end)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  );
}
