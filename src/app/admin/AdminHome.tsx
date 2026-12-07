"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Store, Users, Wallet } from "lucide-react";
import { Emails } from "./Emails";
import { Logs } from "./Logs";
import { AdminFeedback } from "./AdminFeedback";
import { AdminAudit } from "./AdminAudit";
import { BackOffice } from "@/components/BackOffice";
import { OrderTable } from "@/components/OrderTable";
import { ProductImage, UserAvatar } from "@/components/ProductImage";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, BarChart, Dot, Empty, PageTitle, Spinner, StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { availability, detail, formatDate, formatPrice, orderTotal, STATUS_LABEL } from "@/lib/format";
import type { AdminDashboard, Medicine, Order, OrderStatus, Pharmacy, User } from "@/lib/types";

type Tab = "stats" | "orders" | "pharmacies" | "products" | "clients" | "emails" | "feedback" | "logs" | "audit";
const TABS: { id: Tab; label: string }[] = [
  { id: "stats", label: "Vue d'ensemble" },
  { id: "orders", label: "Commandes" },
  { id: "pharmacies", label: "Pharmacies" },
  { id: "products", label: "Catalogue" },
  { id: "clients", label: "Clients" },
  { id: "emails", label: "E-mails (Gmail)" },
  { id: "feedback", label: "Retours" },
  { id: "logs", label: "Journal" },
  { id: "audit", label: "Audit" },
];

export function AdminHome() {
  return (
    <RequireAuth roles={["admin"]}>
      <Content />
    </RequireAuth>
  );
}

function Content() {
  // Onglet choisi dans la barre latérale : /admin?tab=…
  // Retour de Google après connexion du Gmail expéditeur : /admin?gmail=connected|error|missing-permission
  const params = useSearchParams();
  const requested = params.get("tab") as Tab | null;
  const tab: Tab = requested && TABS.some((t) => t.id === requested) ? requested : params.get("gmail") ? "emails" : "stats";
  return (
    <BackOffice
      nav={[
        ...TABS.map((t) => ({ label: t.label, active: tab === t.id, href: `/admin?tab=${t.id}` })),
        { label: "Messagerie", href: "/messages", active: false },
      ]}
    >
      {tab === "stats" && <Stats />}
      {tab === "orders" && <Orders />}
      {tab === "pharmacies" && <Pharmacies />}
      {tab === "products" && <Products />}
      {tab === "clients" && <Clients />}
      {tab === "emails" && <Emails />}
      {tab === "feedback" && <AdminFeedback />}
      {tab === "logs" && <Logs />}
      {tab === "audit" && <AdminAudit />}
    </BackOffice>
  );
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    api<T>(path).then(setData).catch((e) => setError(errorMessage(e)));
  }, [path, version]);
  return { data, error, reload: () => setVersion((v) => v + 1) };
}

function Stats() {
  const { data, error } = useLoad<AdminDashboard>("/admin/dashboard");
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  return (
    <div>
      <PageTitle title="Vue d'ensemble" />
      <StatStrip
        items={[
          { label: "Clients", value: data.clients, icon: Users, tone: "neutral", hint: "comptes clients" },
          { label: "Pharmacies", value: data.vendeurs, icon: Store, tone: "good", hint: "comptes pharmacie" },
          { label: "Commandes", value: data.commandes, icon: ClipboardList, tone: "warn", hint: "réservations reçues" },
          { label: "Volume", value: formatPrice(data.chiffre_affaires), icon: Wallet, tone: "dark", hint: "toutes pharmacies" },
        ]}
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="mb-5 text-sm font-medium">Volume des transactions · 6 mois</h2>
          <BarChart data={data.ventes_mensuelles.map((m) => ({ label: m.mois, value: m.ca }))} format={formatPrice} />
        </div>
        <div className="panel p-5">
          <h2 className="mb-5 text-sm font-medium">Commandes · 6 mois</h2>
          <BarChart data={data.commandes_mensuelles.map((m) => ({ label: m.mois, value: m.commandes }))} />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">
        {data.produits} produits référencés · {data.admins} administrateur{data.admins > 1 ? "s" : ""}
      </p>
    </div>
  );
}

function Orders() {
  const { data, error } = useLoad<Order[]>("/orders");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const list = data.filter((o) => status === "all" || o.status === status);
  const total = list.filter((o) => o.status !== "cancelled").reduce((s, o) => s + orderTotal(o.items), 0);
  return (
    <div>
      <PageTitle title="Commandes" subtitle={`${list.length} commande(s) · ${formatPrice(total)} hors annulations`}>
        <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | "all")} className="input w-48">
          <option value="all">Tous les statuts</option>
          {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </PageTitle>
      {list.length === 0 ? <Empty title="Aucune commande" /> : <OrderTable orders={list} showClient />}
    </div>
  );
}

function Pharmacies() {
  const shops = useLoad<Pharmacy[]>("/shops");
  const sellers = useLoad<User[]>("/sellers");
  if (shops.error) return <Alert>{shops.error}</Alert>;
  if (!shops.data) return <Spinner />;

  const owners = new Map((sellers.data ?? []).map((u) => [u.id, u]));
  const withoutShop = (sellers.data ?? []).filter((u) => !shops.data!.some((s) => s.user_id === u.id));

  return (
    <div>
      <PageTitle title="Pharmacies" subtitle={`${shops.data.length} fiche(s) publiée(s)`} />
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-paper/60">
            <tr>
              <th className="th">Pharmacie</th>
              <th className="th">Responsable</th>
              <th className="th text-right">Produits</th>
              <th className="th">Inscrite</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shops.data.map((s) => {
              const owner = owners.get(s.user_id);
              return (
                <tr key={s.id}>
                  <td className="td">
                    <Link href={`/pharmacies/${s.id}`} className="font-medium hover:underline">
                      {s.name}
                    </Link>
                    <p className="truncate text-xs text-muted">{detail(s.description, "Adresse") ?? "Adresse non renseignée"}</p>
                  </td>
                  <td className="td">
                    {owner?.name ?? `#${s.user_id}`}
                    {owner && <p className="text-xs text-muted">{owner.email}</p>}
                  </td>
                  <td className="td text-right tabular-nums">{s.products?.length ?? 0}</td>
                  <td className="td whitespace-nowrap text-muted">{formatDate(s.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {withoutShop.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-2 text-sm font-medium">Comptes pharmacie sans fiche ({withoutShop.length})</h2>
          <ul className="panel divide-y divide-line text-sm">
            {withoutShop.map((u) => (
              <li key={u.id} className="flex justify-between gap-4 px-4 py-2.5">
                <span>{u.name}</span>
                <span className="text-muted">{u.email}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Products() {
  const { data, error, reload } = useLoad<Medicine[]>("/products");
  const [filter, setFilter] = useState("");
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Détection simple des doublons : même nom dans la même pharmacie.
  const duplicates = useMemo(() => {
    const seen = new Map<string, number>();
    for (const m of data ?? []) {
      const k = `${m.shop_id}|${m.name.trim().toLowerCase()}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    return seen;
  }, [data]);
  const isDup = (m: Medicine) => (duplicates.get(`${m.shop_id}|${m.name.trim().toLowerCase()}`) ?? 0) > 1;

  async function remove(m: Medicine) {
    if (!confirm(`Supprimer « ${m.name} » (${m.shop?.name ?? "sans pharmacie"}) ?`)) return;
    try {
      await api(`/products/${m.id}`, "DELETE");
      reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const f = filter.toLowerCase();
  const list = data.filter((m) => (!f || `${m.name} ${m.shop?.name ?? ""}`.toLowerCase().includes(f)) && (!onlyDuplicates || isDup(m)));
  const dupCount = data.filter(isDup).length;

  return (
    <div>
      <PageTitle title="Catalogue" subtitle={`${data.length} produits, toutes pharmacies confondues`}>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Produit ou pharmacie" className="input w-60" />
      </PageTitle>
      {actionError && (
        <div className="mb-4">
          <Alert>{actionError}</Alert>
        </div>
      )}
      {dupCount > 0 && (
        <label className="mb-4 flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={onlyDuplicates} onChange={(e) => setOnlyDuplicates(e.target.checked)} className="accent-brand" />
          Doublons possibles uniquement <span className="tabular-nums text-xs text-muted">{dupCount}</span>
        </label>
      )}
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-paper/60">
            <tr>
              <th className="th">Produit</th>
              <th className="th">Pharmacie</th>
              <th className="th text-right">Prix</th>
              <th className="th">Stock</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((m) => {
              const a = availability(m.stock);
              return (
                <tr key={m.id}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <ProductImage src={m.image_url} alt="" className="size-9 rounded-lg" />
                      <span>
                        {m.name}
                        {isDup(m) && <span className="ml-2 text-xs text-amber-700">doublon possible</span>}
                      </span>
                    </div>
                  </td>
                  <td className="td text-muted">{m.shop?.name ?? "—"}</td>
                  <td className="td text-right tabular-nums whitespace-nowrap">{formatPrice(m.price)}</td>
                  <td className="td whitespace-nowrap">
                    <span className="inline-flex items-center gap-2 text-muted">
                      <Dot className={a.dot} /> {a.label}
                    </span>
                  </td>
                  <td className="td text-right">
                    <button onClick={() => remove(m)} className="btn btn-ghost h-8 px-2.5 hover:text-red-700">
                      Supprimer
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Clients() {
  const { data, error } = useLoad<User[]>("/clients");
  const [filter, setFilter] = useState("");
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;
  const f = filter.toLowerCase();
  const list = data.filter((u) => !f || `${u.name} ${u.email}`.toLowerCase().includes(f));
  return (
    <div>
      <PageTitle title="Clients" subtitle={`${data.length} compte(s)`}>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Nom ou e-mail" className="input w-60" />
      </PageTitle>
      {list.length === 0 ? (
        <Empty title="Aucun client" />
      ) : (
        <ul className="panel divide-y divide-line text-sm">
          {list.map((u) => (
            <li key={u.id} className="flex items-center gap-4 px-4 py-3">
              <UserAvatar user={u} className="size-8 text-xs" />
              <span className="flex-1 font-medium">{u.name}</span>
              <span className="text-muted">{u.email}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
