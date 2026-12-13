"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, Banknote, ClipboardList, Package, Receipt, Search } from "lucide-react";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { downloadPdf } from "@/lib/cash";
import { formatPrice } from "@/lib/format";
import { groupByDay, HISTORY_TYPES, type HistoryPage, type HistoryType } from "@/lib/history";

const ICON = { vente: Receipt, commande: ClipboardList, stock: Package, caisse: Banknote } as const;
const TONE: Record<HistoryType, string> = {
  vente: "bg-[#e2f3e5] text-[#1e7b3a]",
  commande: "bg-sky-50 text-sky-700",
  stock: "bg-[#fbf2b8] text-[#7a5a00]",
  caisse: "bg-violet-50 text-violet-700",
};

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const PERIODS = [
  { key: "7", label: "7 jours", days: 7 },
  { key: "30", label: "30 jours", days: 30 },
  { key: "90", label: "3 mois", days: 90 },
  { key: "365", label: "1 an", days: 365 },
];

/** Historique de la pharmacie : tout ce qui s'est passé, du plus récent au plus ancien. Consultation seule. */
export function ShopHistory() {
  const [type, setType] = useState<HistoryType | "">("");
  const [period, setPeriod] = useState("30");
  const [product, setProduct] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<HistoryPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const query = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - (PERIODS.find((p) => p.key === period)?.days ?? 30) + 1);
    const q = new URLSearchParams({ from: iso(from), to: iso(to) });
    if (type) q.set("type", type);
    if (product) q.set("product_id", product);
    return q;
  }, [type, period, product]);

  useEffect(() => {
    let cancelled = false;
    const q = new URLSearchParams(query);
    q.set("page", String(page));
    api<HistoryPage>(`/shop/history?${q}`)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      })
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [query, page]);

  const groups = useMemo(() => groupByDay(data?.events ?? []), [data]);
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  async function exportCsv() {
    setBusy(true);
    try {
      await downloadPdf(`/shop/history?${query}&format=csv`, `historique-${query.get("from")}-${query.get("to")}.csv`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <PageTitle title="Historique" subtitle="Tout ce qui s’est passé dans votre pharmacie : ventes, commandes, stock et caisse. Rien ne peut y être modifié ni supprimé.">
        <button onClick={exportCsv} disabled={busy || !data?.total} className="btn btn-secondary">
          <ArrowDownToLine size={16} /> Exporter (Excel)
        </button>
      </PageTitle>

      <div className="panel mb-5 flex flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Type">
          <Chip active={type === ""} onClick={() => change(setType)("")}>
            Tout {data && <span className="text-muted">· {Object.values(data.counts).reduce((a, b) => a + b, 0)}</span>}
          </Chip>
          {HISTORY_TYPES.map((t) => (
            <Chip key={t.key} active={type === t.key} onClick={() => change(setType)(t.key)}>
              {t.label} {data && type === "" && <span className="text-muted">· {data.counts[t.key]}</span>}
            </Chip>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <select aria-label="Période" className="input sm:w-44" value={period} onChange={(e) => change(setPeriod)(e.target.value)}>
            {PERIODS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
          <label className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <select aria-label="Produit" className="input pl-9" value={product} onChange={(e) => change(setProduct)(e.target.value)}>
              <option value="">Tous les produits</option>
              {data?.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {!data && !error && <Spinner />}
      {data?.truncated && <Alert>Trop d’événements sur cette période : seuls les 3 000 plus récents sont affichés. Choisissez une période plus courte ou un produit.</Alert>}
      {data && data.total === 0 && <Empty title="Rien sur cette période" />}

      {groups.map((g) => (
        <section key={g.day} className="mb-5">
          <h2 className="mb-2 text-sm font-semibold first-letter:uppercase text-muted">{g.label}</h2>
          <ul className="panel divide-y divide-line">
            {g.events.map((e, i) => {
              const Icon = ICON[e.type];
              return (
                <li key={`${e.at}-${i}`} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${TONE[e.type]}`}>
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <Link href={e.url} className="font-medium hover:underline">
                        {e.title}
                      </Link>
                      {e.tag && <span className="rounded-full bg-paper px-2 py-0.5 text-xs text-muted">{e.tag}</span>}
                    </div>
                    {e.detail && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{e.detail}</p>}
                    <p className="mt-0.5 text-xs text-muted">
                      {new Date(e.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                      {e.actor && ` · ${e.actor}`}
                    </p>
                  </div>
                  {e.amount !== null && e.amount !== 0 && (
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${e.amount < 0 ? "text-red-600" : ""}`}>{formatPrice(e.amount)}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {data && data.last_page > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Pages">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn btn-secondary">
            Plus récents
          </button>
          <span className="text-sm text-muted">
            Page {data.page} sur {data.last_page}
          </span>
          <button disabled={page >= data.last_page} onClick={() => setPage(page + 1)} className="btn btn-secondary">
            Plus anciens
          </button>
        </nav>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-brand bg-brand text-white [&_span]:text-white/70" : "border-line bg-white hover:bg-paper"}`}
    >
      {children}
    </button>
  );
}
