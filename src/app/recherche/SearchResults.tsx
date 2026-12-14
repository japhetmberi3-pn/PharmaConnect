"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { recordActivity } from "@/lib/activity";
import { CategoryBar, CategoryGrid } from "@/components/CategoryGrid";
import { ProductGrid } from "@/components/ProductCard";
import { readHistory, SearchBar } from "@/components/SearchBar";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { categoryBySlug } from "@/lib/categories";
import { useHydrated } from "@/lib/hooks";
import type { Medicine } from "@/lib/types";

type Sort = "price_asc" | "price_desc" | "recent";

export function SearchResults() {
  const params = useSearchParams();
  const category = categoryBySlug(params.get("cat"));
  const q = params.get("q")?.trim() ?? "";
  // Mode catégorie : on cherche chaque mot-clé de la catégorie ; sinon le texte saisi.
  const term = category ? `cat:${category.slug}` : q;
  const title = category ? category.label : `« ${q} »`;

  // Historique personnel : recherche effectuée (pas les catégories).
  useEffect(() => {
    if (!category && q) recordActivity({ type: "search", q });
  }, [category, q]);

  // Résultat associé au terme qui l'a produit : tant qu'il ne correspond pas, on affiche le chargement.
  const [response, setResponse] = useState<{ term: string; data?: Medicine[]; error?: string } | null>(null);
  const results = response?.term === term ? (response.data ?? null) : null;
  const error = response?.term === term ? (response.error ?? null) : null;
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<Sort>("price_asc");
  const hydrated = useHydrated();
  const history = hydrated ? readHistory() : [];

  useEffect(() => {
    if (!term) return;
    const words: readonly string[] = category ? category.keywords : [q];
    Promise.all(words.map((w) => api<Medicine[]>(`/products/search?q=${encodeURIComponent(w)}`)))
      .then((lists) => {
        // fusion sans doublons (un produit peut correspondre à plusieurs mots-clés)
        const byId = new Map(lists.flat().map((m) => [m.id, m]));
        setResponse({ term, data: [...byId.values()] });
      })
      .catch((e) => setResponse({ term, error: errorMessage(e) }));
    // category et q sont entièrement décrits par term
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  // « Vouliez-vous dire » : mots proches du catalogue quand la saisie contient une faute.
  const [similar, setSimilar] = useState<{ q: string; items: string[] } | null>(null);
  useEffect(() => {
    if (category || q.length < 3) return;
    api<{ suggestions: { text: string }[] }>(`/products/suggest?q=${encodeURIComponent(q)}`)
      .then((r) => setSimilar({ q, items: r.suggestions.map((x) => x.text) }))
      .catch(() => setSimilar({ q, items: [] }));
  }, [category, q]);
  const didYouMean = similar?.q === q && !category ? similar.items : [];

  const filtered = useMemo(() => {
    if (!results) return [];
    const max = Number(maxPrice);
    return results
      .filter((m) => (!onlyAvailable || m.stock > 0) && (!maxPrice || Number(m.price) <= max))
      .sort((a, b) =>
        sort === "recent"
          ? b.updated_at.localeCompare(a.updated_at)
          : (Number(a.price) - Number(b.price)) * (sort === "price_asc" ? 1 : -1),
      );
  }, [results, onlyAvailable, maxPrice, sort]);

  const pharmacyCount = new Set(filtered.map((m) => m.shop_id)).size;
  const hidden = (results?.length ?? 0) - filtered.length;

  return (
    <div>
      <div className="max-w-2xl">
        <SearchBar key={q} initial={q} />
      </div>

      {!term ? (
        <div className="mt-10 space-y-10">
          <section>
            <h2 className="mb-3 text-[15px] font-semibold">Catégories</h2>
            <CategoryGrid />
          </section>
          {history.length > 0 && (
            <section className="max-w-2xl">
              <h2 className="mb-3 text-[15px] font-semibold">Recherches récentes</h2>
              <ul className="panel divide-y divide-line">
                {history.map((h) => (
                  <li key={h}>
                    <Link href={`/recherche?q=${encodeURIComponent(h)}`} className="block px-4 py-2.5 text-sm hover:bg-paper/70">
                      {h}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6">
            <CategoryBar active={category?.slug} />
          </div>

          <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-4">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {results && (
              <p className="text-sm text-muted tabular-nums">
                {filtered.length} offre{filtered.length > 1 ? "s" : ""} · {pharmacyCount} pharmacie{pharmacyCount > 1 ? "s" : ""}
              </p>
            )}
          </div>

          {didYouMean.length > 0 && results && filtered.length < 3 && (
            <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Vouliez-vous dire :</span>
              {didYouMean.map((t) => (
                <Link key={t} href={`/recherche?q=${encodeURIComponent(t)}`} className="pill bg-brand-soft font-medium text-brand hover:bg-lime">
                  {t}
                </Link>
              ))}
            </p>
          )}

          <div className="mt-6 grid gap-8 lg:grid-cols-[200px_1fr] lg:gap-10">
            <aside className="space-y-5 text-sm lg:sticky lg:top-6 lg:self-start">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="accent-brand" />
                En stock
              </label>
              <label className="block">
                <span className="label">Prix maximum</span>
                <div className="relative">
                  <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="input pr-14" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted">FCFA</span>
                </div>
              </label>
              <label className="block">
                <span className="label">Trier</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input">
                  <option value="price_asc">Prix croissant</option>
                  <option value="price_desc">Prix décroissant</option>
                  <option value="recent">Mise à jour récente</option>
                </select>
              </label>
            </aside>

            <section>
              {error && <Alert>{error}</Alert>}
              {!results && !error && <Spinner />}
              {results &&
                (filtered.length === 0 ? (
                  <Empty title="Aucun résultat">
                    {hidden > 0 && (
                      <button onClick={() => setOnlyAvailable(false)} className="link cursor-pointer">
                        Voir {hidden} produit{hidden > 1 ? "s" : ""} en rupture
                      </button>
                    )}
                  </Empty>
                ) : (
                  <ProductGrid products={filtered} />
                ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
