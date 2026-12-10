"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Calculator, ClipboardList, Inbox, Package, PackagePlus, TrendingUp, Wallet } from "lucide-react";
import { OrderTable } from "@/components/OrderTable";
import { Alert, BarChart, Spinner } from "@/components/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CertificationProgress } from "@/components/CertificationProgress";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, LOW_STOCK, monthTrend } from "@/lib/format";
import type { Medicine, Order, Pharmacy, PharmacyDashboard } from "@/lib/types";
import { cn } from "@/lib/utils";

const today = () => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

/** Tableau de bord du pharmacien : l'essentiel de la journée, puis les tendances sur 6 mois. */
export function PharmacyHome() {
  const [stats, setStats] = useState<PharmacyDashboard | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Medicine[]>([]);
  const [shop, setShop] = useState<Pharmacy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<PharmacyDashboard>("/seller/dashboard"), api<Order[]>("/orders"), api<Medicine[]>("/products"), api<Pharmacy>("/shop").catch(() => null)])
      .then(([s, o, p, shop]) => {
        setShop(shop);
        setStats(s);
        setOrders(o);
        setProducts(p);
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!stats) return <Spinner />;

  const pending = orders.filter((o) => o.status === "pending");
  const lowStock = products.filter((m) => m.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock);
  const outOfStock = lowStock.filter((m) => m.stock === 0).length;
  const months = stats.ventes_mensuelles;
  const thisMonth = months.at(-1)?.ca ?? 0;
  const lastMonth = months.at(-2)?.ca ?? 0;
  const trend = monthTrend(thisMonth, lastMonth);
  const topMax = Math.max(1, ...stats.top_produits.map((p) => p.quantite_vendue));

  return (
    <div className="space-y-6">
      {/* Bandeau du jour : salutation et actions fréquentes */}
      <section className="relative overflow-hidden rounded-[24px] bg-brand p-6 text-white sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-lime/10 blur-2xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm text-white/60 first-letter:uppercase">{today()}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">{shop?.name ?? "Votre pharmacie"}</h2>
            <p className="mt-1.5 text-sm text-white/75">
              {pending.length > 0 ? (
                <>
                  <strong className="text-lime">{pending.length}</strong> demande{pending.length > 1 ? "s" : ""} de client{pending.length > 1 ? "s" : ""} attend{pending.length > 1 ? "ent" : ""} votre réponse.
                </>
              ) : (
                "Aucune demande en attente : tout est à jour."
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="accent">
              <Link href="/pharmacie/caisse">
                <Calculator /> Nouvelle vente
              </Link>
            </Button>
            <Button asChild variant="glass">
              <Link href="/pharmacie/catalogue">
                <PackagePlus /> Ajouter un produit
              </Link>
            </Button>
            <Button asChild variant="glass">
              <Link href="/pharmacie/commandes">
                <Inbox /> Demandes
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {shop && <CertificationProgress certifiedAt={shop.certified_at} onSale={(shop.products ?? []).filter((m) => !m.archived_at).length} threshold={shop.certification_threshold ?? 50} />}

      {/* Indicateurs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Inbox} label="Demandes à traiter" value={String(pending.length)} tone={pending.length ? "warn" : "good"} hint={pending.length ? "À confirmer rapidement" : "Rien en attente"} href="/pharmacie/commandes" />
        <Kpi icon={ClipboardList} label="Demandes reçues" value={String(stats.commandes)} hint="Depuis l’ouverture" />
        <Kpi icon={Package} label="Produits au catalogue" value={String(stats.produits)} tone={outOfStock ? "warn" : "good"} hint={outOfStock ? `${outOfStock} en rupture · ${lowStock.length - outOfStock} en stock faible` : `${lowStock.length} en stock faible`} href="/pharmacie/catalogue" />
        <Kpi icon={Wallet} label="Chiffre d’affaires" value={formatPrice(stats.chiffre_affaires)} tone="dark" hint={`Ce mois-ci : ${formatPrice(thisMonth)}`} />
      </div>

      {pending.length > 0 && (
        <Card className="gap-3 pb-2">
          <CardHeader>
            <CardTitle>À traiter</CardTitle>
            <CardDescription>Les plus anciennes demandes en attente de confirmation.</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/pharmacie/commandes">
                  Toutes les demandes <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-2 sm:px-3">
            <OrderTable orders={pending.slice(0, 5)} showClient />
          </CardContent>
        </Card>
      )}

      {/* Tendances */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Chiffre d’affaires · 6 mois</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatPrice(thisMonth)}</CardTitle>
            <CardAction>
              {trend !== null && (
                <Badge variant={trend >= 0 ? "success" : "danger"}>
                  <TrendingUp className={cn(trend < 0 && "rotate-180")} /> {trend > 0 ? "+" : ""}
                  {trend} % vs mois dernier
                </Badge>
              )}
            </CardAction>
          </CardHeader>
          <CardContent>
            <BarChart data={months.map((m) => ({ label: m.mois, value: m.ca }))} format={formatPrice} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Demandes · 6 mois</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.commandes_mensuelles.at(-1)?.commandes ?? 0} <span className="text-sm font-normal text-muted">ce mois-ci</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={stats.commandes_mensuelles.map((m) => ({ label: m.mois, value: m.commandes }))} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-base">Les plus demandés</CardTitle>
            <CardDescription>Quantités réservées ou vendues.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.top_produits.length === 0 ? (
              <p className="py-2 text-sm text-muted">Pas encore de ventes.</p>
            ) : (
              <ol className="space-y-3">
                {stats.top_produits.map((p, i) => (
                  <li key={p.product_id} className="text-sm">
                    <div className="mb-1 flex items-center gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-semibold tabular-nums">{i + 1}</span>
                      <span className="flex-1 truncate">{p.nom ?? "Produit supprimé"}</span>
                      <span className="font-medium tabular-nums">{p.quantite_vendue}</span>
                    </div>
                    <div className="ml-9 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-brand/70" style={{ width: `${(p.quantite_vendue / topMax) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-base">Stock faible</CardTitle>
            <CardDescription>Produits à {LOW_STOCK} unités ou moins.</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/pharmacie/catalogue">
                  Gérer <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <Package className="size-4 shrink-0" /> Tous les stocks sont au-dessus du seuil.
              </div>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {lowStock.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex-1 truncate">{m.name}</span>
                    {m.stock === 0 ? <Badge variant="danger">Rupture</Badge> : <Badge variant="warning">{m.stock} restant{m.stock > 1 ? "s" : ""}</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

type Tone = "neutral" | "good" | "warn" | "dark";
const TONE: Record<Tone, string> = {
  neutral: "bg-secondary text-foreground",
  good: "bg-lime-soft text-brand",
  warn: "bg-amber-50 text-amber-700",
  dark: "bg-brand text-lime",
};

function Kpi({ icon: Icon, label, value, hint, tone = "neutral", href }: { icon: typeof Inbox; label: string; value: string; hint?: string; tone?: Tone; href?: string }) {
  const body = (
    <Card className={cn("h-full gap-3 py-4 transition-colors", href && "hover:border-foreground/20")}>
      <CardHeader className="px-4">
        <CardDescription className="text-[13px]">{label}</CardDescription>
        <CardAction>
          <span className={cn("grid size-9 place-items-center rounded-xl", TONE[tone])}>
            <Icon className="size-[18px]" />
          </span>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <p className="text-[26px] leading-none font-semibold tracking-tight tabular-nums">{value}</p>
        {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block rounded-[20px] focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}
