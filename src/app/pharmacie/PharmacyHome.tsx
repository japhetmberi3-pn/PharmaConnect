"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardList, Inbox, Package, Wallet } from "lucide-react";
import { OrderTable } from "@/components/OrderTable";
import { Alert, BarChart, Dot, PageTitle, Section, Spinner, StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, LOW_STOCK } from "@/lib/format";
import type { Medicine, Order, Pharmacy, PharmacyDashboard } from "@/lib/types";
import { CertificationProgress } from "@/components/CertificationProgress";

export function PharmacyHome() {
  const [stats, setStats] = useState<PharmacyDashboard | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lowStock, setLowStock] = useState<Medicine[]>([]);
  const [shop, setShop] = useState<Pharmacy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<PharmacyDashboard>("/seller/dashboard"), api<Order[]>("/orders"), api<Medicine[]>("/products"), api<Pharmacy>("/shop").catch(() => null)])
      .then(([s, o, p, shop]) => {
        setShop(shop);
        setStats(s);
        setOrders(o);
        setLowStock(p.filter((m) => m.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!stats) return <Spinner />;

  const pending = orders.filter((o) => o.status === "pending");

  return (
    <div>
      <PageTitle title="Tableau de bord" />

      {shop && (
        <div className="mb-6">
          <CertificationProgress certifiedAt={shop.certified_at} onSale={(shop.products ?? []).filter((m) => !m.archived_at).length} threshold={shop.certification_threshold ?? 50} />
        </div>
      )}

      <StatStrip
        items={[
          { label: "Demandes à traiter", value: pending.length, icon: Inbox, tone: pending.length ? "warn" : "good" },
          { label: "Demandes reçues", value: stats.commandes, icon: ClipboardList, tone: "neutral" },
          { label: "Produits au catalogue", value: stats.produits, icon: Package, tone: "good", hint: `${lowStock.length} en stock faible` },
          { label: "CA déclaré", value: formatPrice(stats.chiffre_affaires), icon: Wallet, tone: "dark" },
        ]}
      />

      {pending.length > 0 && (
        <Section
          title="À traiter"
          action={
            <Link href="/pharmacie/commandes" className="text-sm text-muted hover:text-ink">
              Toutes les demandes
            </Link>
          }
        >
          <OrderTable orders={pending.slice(0, 5)} showClient />
        </Section>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-5 text-sm font-medium">Chiffre d&apos;affaires · 6 mois</h2>
          <BarChart data={stats.ventes_mensuelles.map((m) => ({ label: m.mois, value: m.ca }))} format={formatPrice} />
        </div>
        <div className="panel p-5">
          <h2 className="mb-5 text-sm font-medium">Demandes · 6 mois</h2>
          <BarChart data={stats.commandes_mensuelles.map((m) => ({ label: m.mois, value: m.commandes }))} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="panel">
          <h2 className="border-b border-line px-5 py-3 text-sm font-medium">Les plus demandés</h2>
          {stats.top_produits.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">Pas encore de ventes.</p>
          ) : (
            <ol className="divide-y divide-line text-sm">
              {stats.top_produits.map((p, i) => (
                <li key={p.product_id} className="flex items-center gap-4 px-5 py-2.5">
                  <span className="w-4 tabular-nums text-muted">{i + 1}</span>
                  <span className="flex-1 truncate">{p.nom ?? "Produit supprimé"}</span>
                  <span className="tabular-nums text-muted">{p.quantite_vendue}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="text-sm font-medium">Stock faible (≤ {LOW_STOCK})</h2>
            <Link href="/pharmacie/catalogue" className="text-sm text-muted hover:text-ink">
              Gérer
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">Tous les stocks sont au-dessus du seuil.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {lowStock.slice(0, 6).map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
                  <Dot className={m.stock === 0 ? "bg-red-500" : "bg-amber-500"} />
                  <span className="flex-1 truncate">{m.name}</span>
                  <span className="tabular-nums text-muted">{m.stock === 0 ? "rupture" : m.stock}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
