"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageSquareText, Star, ThumbsDown, ThumbsUp } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RequireAuth } from "@/components/RequireAuth";
import { Stars } from "@/components/Stars";
import { Alert, PageTitle, Spinner, StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, isPharmacist } from "@/lib/format";
import type { Review } from "@/lib/types";
import { productHref } from "@/lib/links";

/*
 * Avis et évaluations (GET /reviews, selon le rôle) :
 * - client : les avis qu'il a écrits ;
 * - pharmacie : les avis sur ses médicaments ;
 * - admin : tous les avis, avec suppression (modération).
 */

interface ReviewsResponse {
  stats: { count: number; average: number; distribution: Record<string, number> };
  reviews: Review[];
}

export function Reviews() {
  return (
    <RequireAuth>
      <Content />
    </RequireAuth>
  );
}

function Content() {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (rating) params.set("rating", String(rating));
    if (query) params.set("q", query);
    let cancelled = false;
    api<ReviewsResponse>(`/reviews?${params}`)
      .then((r) => !cancelled && (setData(r), setError("")))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [rating, query, tick]);

  if (!user) return null;
  const admin = user.role === "admin";
  const pharmacy = isPharmacist(user.role);

  const remove = async (r: Review) => {
    if (!confirm("Supprimer cet avis ?")) return;
    try {
      await api(`/reviews/${r.id}`, "DELETE");
      setTick((n) => n + 1);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const title = admin ? "Avis et évaluations" : pharmacy ? "Avis de vos clients" : "Mes avis";
  const subtitle = admin
    ? "Toutes les évaluations laissées sur les médicaments. Supprimez celles qui ne respectent pas les règles."
    : pharmacy
      ? "Ce que vos clients pensent des médicaments de votre pharmacie."
      : "Les évaluations que vous avez laissées sur les médicaments.";

  const stats = data?.stats;
  const positive = stats ? (stats.distribution["5"] ?? 0) + (stats.distribution["4"] ?? 0) : 0;
  const negative = stats ? (stats.distribution["1"] ?? 0) + (stats.distribution["2"] ?? 0) : 0;

  return (
    <div className="space-y-6">
      <PageTitle title={title} />
      <p className="-mt-4 text-sm text-muted">{subtitle}</p>

      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Spinner />
      ) : (
        <>
          <StatStrip
            items={[
              { label: "Note moyenne", value: stats!.count ? `${stats!.average} / 5` : "—", icon: Star, tone: "warn" },
              { label: "Avis", value: stats!.count, icon: MessageSquareText, tone: "neutral" },
              { label: "Positifs (4-5★)", value: positive, icon: ThumbsUp, tone: "good" },
              { label: "Négatifs (1-2★)", value: negative, icon: ThumbsDown, tone: negative ? "bad" : "dark" },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
            {/* Répartition des notes : un clic filtre la liste */}
            <aside className="panel h-fit p-6">
              <p className="text-sm text-muted">Répartition</p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{stats!.count ? stats!.average : "—"}</span>
                <Stars value={stats!.average} />
              </div>
              <ul className="mt-5 space-y-2">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = stats!.distribution[String(n)] ?? 0;
                  const pct = stats!.count ? Math.round((count / stats!.count) * 100) : 0;
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        onClick={() => setRating(rating === n ? 0 : n)}
                        aria-pressed={rating === n}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-sm transition ${rating === n ? "bg-lime-soft" : "hover:bg-paper"}`}
                      >
                        <span className="w-6 tabular-nums">{n}★</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-chip">
                          <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-8 text-right tabular-nums text-muted">{count}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {rating > 0 && (
                <button type="button" onClick={() => setRating(0)} className="mt-4 text-sm text-muted underline underline-offset-2 hover:text-ink">
                  Voir toutes les notes
                </button>
              )}
            </aside>

            <section className="panel">
              <div className="flex flex-wrap items-center justify-between gap-3 p-6">
                <h2 className="text-lg font-semibold">
                  {rating ? `Avis ${rating}★` : "Tous les avis"} <span className="text-sm font-normal text-muted">({data.reviews.length})</span>
                </h2>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={admin || pharmacy ? "Médicament, client, commentaire" : "Médicament, commentaire"}
                  aria-label="Rechercher un avis"
                  className="input h-10 sm:w-72"
                />
              </div>

              {data.reviews.length === 0 ? (
                <div className="px-6 pb-10 text-center text-sm text-muted">
                  {admin || pharmacy ? (
                    "Aucun avis pour le moment."
                  ) : (
                    <>
                      Vous n&apos;avez pas encore donné d&apos;avis.{" "}
                      <Link href="/commandes" className="link">
                        Évaluer un médicament réservé
                      </Link>
                    </>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-line/70">
                  {data.reviews.map((r) => (
                    <li key={r.id} className="flex gap-4 px-6 py-5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                        {(r.user?.name ?? "?").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-sm font-medium">{r.user?.name ?? "Compte supprimé"}</span>
                          <Stars value={r.rating} size={14} />
                          <span className="text-xs text-muted">{formatDate(r.created_at)}</span>
                        </div>
                        {r.product && (
                          <p className="mt-0.5 text-[13px] text-muted">
                            sur{" "}
                            <Link href={productHref(r.product)} className="link">
                              {r.product.name}
                            </Link>
                            {r.product.shop && ` · ${r.product.shop.name}`}
                          </p>
                        )}
                        <p className="mt-2 text-sm text-ink/85">{r.comment || <span className="text-muted italic">Pas de commentaire.</span>}</p>
                      </div>
                      {(admin || r.user_id === user.id || r.user?.id === user.id) && (
                        <button type="button" onClick={() => remove(r)} className="h-8 shrink-0 self-start rounded-full px-3 text-xs text-red-600 hover:bg-red-50">
                          Supprimer
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
