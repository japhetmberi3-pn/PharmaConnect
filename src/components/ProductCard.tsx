"use client";

import Link from "next/link";
import { Pill, Scale, Store } from "lucide-react";
import { CATEGORIES, splitCategory } from "@/lib/categories";
import { formatPrice, LOW_STOCK, timeAgo } from "@/lib/format";
import type { Medicine } from "@/lib/types";
import { ReserveButton } from "./OfferList";
import { DescriptionButton } from "./DescriptionButton";
import { pharmacyHref, productHref } from "@/lib/links";
import { CertifiedBadge } from "./CertifiedBadge";

/*
 * Carte produit (page Médicaments, recherche, catalogue d'une pharmacie) :
 * photo ou icône de la catégorie, pastilles catégorie / disponibilité,
 * nom, substance, pharmacie, prix et bouton « Réserver ».
 */

/** Grille de cartes, 2 à 4 colonnes selon la largeur. */
export function ProductGrid({
  products,
  showPharmacy = true,
  className = "",
}: {
  products: Medicine[];
  showPharmacy?: boolean;
  className?: string;
}) {
  return (
    <ul className={`grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5 ${className}`}>
      {products.map((m) => (
        <ProductCard key={m.id} medicine={m} showPharmacy={showPharmacy} />
      ))}
    </ul>
  );
}

const STOCK_BADGE = (stock: number) =>
  stock <= 0
    ? { label: "Rupture", className: "bg-red-50 text-red-700 ring-red-200" }
    : stock <= LOW_STOCK
      ? { label: `Plus que ${stock}`, className: "bg-amber-50 text-amber-800 ring-amber-200" }
      : { label: "En stock", className: "bg-[#e2f3e5] text-[#1e7b3a] ring-[#bfe3c6]" };

export function ProductCard({ medicine: m, showPharmacy = true }: { medicine: Medicine; showPharmacy?: boolean }) {
  const { category, text } = splitCategory(m.description);
  const Icon = CATEGORIES.find((c) => c.label === category)?.icon ?? Pill;
  const badge = STOCK_BADGE(m.stock);
  const out = m.stock <= 0;

  return (
    <li className="group flex flex-col overflow-hidden rounded-[20px] border border-line/70 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-brand/25 hover:shadow-[0_14px_34px_-18px_rgba(11,61,54,0.35)]">
      <Link href={productHref(m)} className="relative block aspect-[16/10] overflow-hidden bg-gradient-to-br from-[#f3f8ea] via-[#eef5e4] to-[#e3eedb]" tabIndex={-1} aria-hidden="true">
        {m.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL fournie par l'API (stockage Laravel)
          <img src={m.image_url} alt="" loading="lazy" className={`h-full w-full bg-white object-contain p-3 transition duration-300 group-hover:scale-[1.04] ${out ? "opacity-60 grayscale" : ""}`} />
        ) : (
          <span className="grid h-full place-items-center">
            <span className="grid size-16 place-items-center rounded-2xl bg-white/80 text-brand shadow-sm ring-1 ring-brand/10 transition duration-300 group-hover:scale-105">
              <Icon size={28} strokeWidth={1.6} />
            </span>
          </span>
        )}
        <span className={`absolute top-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 backdrop-blur ${badge.className}`}>{badge.label}</span>
        {category && <span className="absolute top-3 left-3 max-w-[60%] truncate rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-ink/80 ring-1 ring-black/5 backdrop-blur">{category}</span>}
      </Link>

      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
        <Link href={productHref(m)} className="line-clamp-2 text-[15px] leading-snug font-semibold tracking-tight hover:text-brand">
          {m.name}
        </Link>
        {text && <p className="mt-1 line-clamp-1 text-[13px] text-muted">{text}</p>}

        {showPharmacy && m.shop && (
          <Link href={pharmacyHref(m.shop)} className="mt-2.5 inline-flex max-w-full items-center gap-1.5 self-start text-[13px] text-ink/75 hover:text-brand">
            <Store size={14} className="shrink-0 text-brand/70" aria-hidden="true" />
            <span className="truncate">{m.shop.name}</span>
            <CertifiedBadge certifiedAt={m.shop.certified_at} compact />
          </Link>
        )}

        {m.comparison && m.comparison.pharmacies > 1 && (
          <Link href={productHref(m)} className="mt-2.5 inline-flex items-center gap-1.5 self-start rounded-full bg-chip px-2.5 py-1 text-[12px] font-medium text-brand hover:bg-brand hover:text-white">
            <Scale size={13} aria-hidden="true" /> Comparer {m.comparison.pharmacies} pharmacies
            {m.comparison.in_stock > 0 && <> · dès {formatPrice(m.comparison.min_price)}</>}
          </Link>
        )}

        <div className="mt-auto pt-4">
          <div className="mb-3 flex items-baseline justify-between gap-2 border-t border-dashed border-line pt-3">
            <p className="text-lg font-semibold tracking-tight tabular-nums">
              {formatPrice(m.price).replace(/\s?FCFA$/, "")}
              <span className="ml-1 text-xs font-medium text-muted">FCFA</span>
            </p>
            <span className="text-[11px] text-muted">{timeAgo(m.updated_at)}</span>
          </div>
          <div className="space-y-2">
            <ReserveButton medicine={m} primary />
            <DescriptionButton medicine={m} />
          </div>
        </div>
      </div>
    </li>
  );
}
