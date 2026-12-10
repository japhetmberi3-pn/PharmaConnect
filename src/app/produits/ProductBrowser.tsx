"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductGrid } from "@/components/ProductCard";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, categoryBySlug } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import type { Medicine } from "@/lib/types";

/*
 * « Médicaments » : tous les produits, filtrés côté serveur (GET /products/browse).
 * Les filtres sont dans l'adresse (?q=…&cat=…) : on peut partager ou recharger la page.
 */

type Browse = {
  data: Medicine[];
  current_page: number;
  last_page: number;
  total: number;
  facets: { shops: { id: number; name: string; count: number }[]; min_price: number; max_price: number };
};

const SORTS = [
  { id: "recent", label: "Mise à jour récente" },
  { id: "price_asc", label: "Prix croissant" },
  { id: "price_desc", label: "Prix décroissant" },
  { id: "name", label: "Nom (A → Z)" },
] as const;

const AVAILABILITY = [
  { id: "", label: "Tous" },
  { id: "in_stock", label: "En stock" },
  { id: "low", label: "Stock faible" },
  { id: "out", label: "Rupture" },
] as const;

/** Clés de filtre dans l'adresse. */
type Key = "q" | "cat" | "shop" | "min" | "max" | "dispo" | "photo" | "tri" | "page";

export function ProductBrowser() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const get = (k: Key) => params.get(k) ?? "";

  const [result, setResult] = useState<{ key: string; data?: Browse; error?: string } | null>(null);
  const [text, setText] = useState(get("q"));
  const [showFilters, setShowFilters] = useState(false);

  /** Change un ou plusieurs filtres (retour à la page 1, sauf changement de page). */
  const set = (changes: Partial<Record<Key, string>>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in changes)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: "page" in changes });
  };

  // Recherche texte : envoyée 350 ms après la dernière frappe.
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() !== get("q")) set({ q: text.trim() });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const apiQuery = useMemo(() => {
    const q = new URLSearchParams({ per_page: "24" });
    const category = categoryBySlug(params.get("cat"));
    if (params.get("q")) q.set("q", params.get("q")!);
    if (category) {
      q.set("category", category.label);
      category.keywords.forEach((k) => q.append("kw[]", k));
    }
    if (params.get("shop")) q.set("shop_id", params.get("shop")!);
    if (params.get("min")) q.set("min_price", params.get("min")!);
    if (params.get("max")) q.set("max_price", params.get("max")!);
    if (params.get("dispo")) q.set("availability", params.get("dispo")!);
    if (params.get("photo")) q.set("with_image", "1");
    q.set("sort", params.get("tri") || "recent");
    q.set("page", params.get("page") || "1");
    return q.toString();
  }, [params]);

  useEffect(() => {
    let alive = true;
    api<Browse>(`/products/browse?${apiQuery}`)
      .then((data) => alive && setResult({ key: apiQuery, data }))
      .catch((e) => alive && setResult({ key: apiQuery, error: errorMessage(e) }));
    return () => {
      alive = false;
    };
  }, [apiQuery]);

  const current = result?.key === apiQuery ? result : null;
  const data = current?.data ?? (result?.data || null); // garde l'ancienne liste pendant le chargement
  const loading = !current;
  const facets = data?.facets;

  const category = categoryBySlug(get("cat"));
  const shopName = facets?.shops.find((s) => String(s.id) === get("shop"))?.name;
  const chips: { label: string; clear: Partial<Record<Key, string>> }[] = [
    get("q") && { label: `« ${get("q")} »`, clear: { q: "" } },
    category && { label: category.label, clear: { cat: "" } },
    get("shop") && { label: shopName ?? "Pharmacie", clear: { shop: "" } },
    get("min") && { label: `Dès ${formatPrice(get("min"))}`, clear: { min: "" } },
    get("max") && { label: `Jusqu’à ${formatPrice(get("max"))}`, clear: { max: "" } },
    get("dispo") && { label: AVAILABILITY.find((a) => a.id === get("dispo"))?.label ?? "", clear: { dispo: "" } },
    get("photo") && { label: "Avec photo", clear: { photo: "" } },
  ].filter(Boolean) as { label: string; clear: Partial<Record<Key, string>> }[];

  const resetAll = () => {
    setText("");
    router.replace(pathname);
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Médicaments</h1>
          <p className="mt-1 text-[15px] text-muted">Filtrez les produits de toutes les pharmacies.</p>
        </div>
        <label className="relative w-full max-w-md">
          <Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Nom, substance active…" aria-label="Rechercher un produit" className="input h-11 w-full pl-11" />
        </label>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        {/* Filtres */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <button type="button" onClick={() => setShowFilters((v) => !v)} className="btn btn-secondary mb-3 w-full gap-2 lg:hidden" aria-expanded={showFilters}>
            <SlidersHorizontal size={16} /> Filtres{chips.length > 0 && ` (${chips.length})`}
          </button>

          <div className={`panel space-y-5 p-5 text-sm ${showFilters ? "block" : "hidden"} lg:block`}>
            <label className="block">
              <span className="label">Catégorie</span>
              <select value={get("cat")} onChange={(e) => set({ cat: e.target.value })} className="input">
                <option value="">Toutes</option>
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="label">Pharmacie</span>
              <select value={get("shop")} onChange={(e) => set({ shop: e.target.value })} className="input">
                <option value="">Toutes</option>
                {facets?.shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
            </label>

            <fieldset>
              <legend className="label">Prix (FCFA)</legend>
              <div className="flex items-center gap-2">
                <PriceInput key={`min-${get("min")}`} value={get("min")} placeholder="Min" onCommit={(v) => set({ min: v })} label="Prix minimum" />
                <span className="text-muted">–</span>
                <PriceInput key={`max-${get("max")}`} value={get("max")} placeholder="Max" onCommit={(v) => set({ max: v })} label="Prix maximum" />
              </div>
              {facets && facets.max_price > 0 && (
                <p className="mt-1.5 text-xs text-muted">
                  De {formatPrice(Math.floor(facets.min_price))} à {formatPrice(Math.ceil(facets.max_price))}
                </p>
              )}
            </fieldset>

            <fieldset>
              <legend className="label">Disponibilité</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {AVAILABILITY.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => set({ dispo: a.id })}
                    aria-pressed={get("dispo") === a.id}
                    className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[13px] transition ${
                      get("dispo") === a.id ? "border-brand bg-brand-soft/60 font-medium text-brand" : "border-line hover:border-brand/40"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={!!get("photo")} onChange={(e) => set({ photo: e.target.checked ? "1" : "" })} className="accent-brand" />
              <ImageIcon size={15} className="text-muted" aria-hidden="true" /> Avec photo uniquement
            </label>

            <label className="block">
              <span className="label">Trier par</span>
              <select value={get("tri") || "recent"} onChange={(e) => set({ tri: e.target.value === "recent" ? "" : e.target.value })} className="input">
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            {chips.length > 0 && (
              <button type="button" onClick={resetAll} className="link cursor-pointer text-sm">
                Réinitialiser les filtres
              </button>
            )}
          </div>
        </aside>

        {/* Résultats */}
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="mr-2 text-sm text-muted tabular-nums" aria-live="polite">
              {data ? `${data.total} produit${data.total > 1 ? "s" : ""}` : "Chargement…"}
            </p>
            {chips.map((c) => (
              <button key={c.label} type="button" onClick={() => { if ("q" in c.clear) setText(""); set(c.clear); }} className="pill cursor-pointer gap-1 bg-brand-soft/70 text-brand hover:bg-brand-soft">
                {c.label} <X size={12} aria-label="Retirer ce filtre" />
              </button>
            ))}
          </div>

          {current?.error && <Alert>{current.error}</Alert>}
          {!data && !current?.error && <Spinner />}
          {data && data.data.length === 0 && (
            <Empty title="Aucun produit ne correspond">
              {chips.length > 0 && (
                <button type="button" onClick={resetAll} className="link cursor-pointer">
                  Réinitialiser les filtres
                </button>
              )}
            </Empty>
          )}

          {data && data.data.length > 0 && (
            <ProductGrid products={data.data} className={loading ? "opacity-60 transition-opacity" : ""} />
          )}

          {data && data.last_page > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
              <button type="button" disabled={data.current_page <= 1} onClick={() => set({ page: String(data.current_page - 1) })} className="btn btn-secondary h-9 gap-1 px-3">
                <ChevronLeft size={16} /> Précédent
              </button>
              <span className="tabular-nums text-muted">
                Page {data.current_page} / {data.last_page}
              </span>
              <button type="button" disabled={data.current_page >= data.last_page} onClick={() => set({ page: String(data.current_page + 1) })} className="btn btn-secondary h-9 gap-1 px-3">
                Suivant <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

/** Champ de prix appliqué à la sortie du champ ou sur Entrée (pas à chaque frappe). */
function PriceInput({ value, placeholder, onCommit, label }: { value: string; placeholder: string; onCommit: (v: string) => void; label: string }) {
  // Le parent remonte le champ (key) quand la valeur change ailleurs (filtre retiré…).
  const [v, setV] = useState(value);
  const commit = () => v !== value && onCommit(v && Number(v) >= 0 ? String(Math.floor(Number(v))) : "");
  return (
    <input
      type="number"
      min={0}
      inputMode="numeric"
      value={v}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
      className="input min-w-0 tabular-nums"
    />
  );
}
