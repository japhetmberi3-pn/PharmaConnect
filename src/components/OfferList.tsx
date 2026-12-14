"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { splitCategory } from "@/lib/categories";
import { availability, detail, formatPrice, timeAgo } from "@/lib/format";
import type { Medicine } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { REFRESH_EVENT } from "./Header";
import { ProductImage } from "./ProductImage";
import { Dot } from "./ui";
import { pharmacyHref, productHref } from "@/lib/links";
import { useOnline } from "./Offline";

/**
 * Liste d'offres : un médicament proposé par une pharmacie, avec prix,
 * stock déclaré, date de mise à jour et bouton de réservation.
 */
export function OfferList({
  offers,
  showPharmacy = true,
  byPharmacy = false,
  highlightId,
}: {
  offers: Medicine[];
  showPharmacy?: boolean;
  /** Comparaison d'un même médicament : la pharmacie devient le libellé principal. */
  byPharmacy?: boolean;
  highlightId?: number;
}) {
  return (
    <ul className="panel divide-y divide-line overflow-hidden">
      {offers.map((m) => (
        <li key={m.id} className={`grid gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-[1fr_auto_auto] sm:items-center ${m.id === highlightId ? "bg-brand-soft/50" : ""}`}>
          {byPharmacy ? <PharmacyLabel medicine={m} /> : <MedicineLabel medicine={m} showPharmacy={showPharmacy} />}
          <Price medicine={m} />
          <ReserveButton medicine={m} />
        </li>
      ))}
    </ul>
  );
}

function MedicineLabel({ medicine, showPharmacy }: { medicine: Medicine; showPharmacy: boolean }) {
  const { category, text } = splitCategory(medicine.description);
  return (
    <div className="flex min-w-0 items-center gap-4">
      <Link href={productHref(medicine)} tabIndex={-1} aria-hidden="true">
        <ProductImage src={medicine.image_url} alt="" />
      </Link>
    <div className="min-w-0">
      <Link href={productHref(medicine)} className="font-medium hover:underline hover:underline-offset-2">
        {medicine.name}
      </Link>
      {text && <p className="mt-0.5 line-clamp-1 text-sm text-muted">{text}</p>}
      <p className="mt-1.5 text-xs text-muted">
        {category && (
          <>
            <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-ink">{category}</span>
            <span className="mx-1.5">·</span>
          </>
        )}
        {showPharmacy && medicine.shop && (
          <>
            <Link href={pharmacyHref(medicine.shop)} className="text-ink hover:underline">
              {medicine.shop.name}
            </Link>
            <span className="mx-1.5">·</span>
          </>
        )}
        {timeAgo(medicine.updated_at)}
      </p>
    </div>
    </div>
  );
}

function PharmacyLabel({ medicine }: { medicine: Medicine }) {
  const shop = medicine.shop;
  const address = detail(shop?.description ?? null, "Adresse");
  return (
    <div className="min-w-0">
      {shop ? (
        <Link href={pharmacyHref(shop)} className="font-medium hover:underline hover:underline-offset-2">
          {shop.name}
        </Link>
      ) : (
        <span className="font-medium">Pharmacie</span>
      )}
      {address && <p className="mt-0.5 truncate text-sm text-muted">{address}</p>}
      <p className="mt-1.5 text-xs text-muted">
        <Link href={productHref(medicine)} className="text-ink hover:underline">
          {medicine.name}
        </Link>
        <span className="mx-1.5">·</span>
        {timeAgo(medicine.updated_at)}
      </p>
    </div>
  );
}

function Price({ medicine }: { medicine: Medicine }) {
  const avail = availability(medicine.stock);
  return (
    <div className="flex items-center justify-between gap-4 sm:block sm:text-right">
      <p className="text-[15px] font-medium tabular-nums">{formatPrice(medicine.price)}</p>
      <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted">
        <Dot className={avail.dot} /> {avail.label}
      </p>
    </div>
  );
}

export function ReserveButton({ medicine, primary = false }: { medicine: Medicine; /** Bouton plein (cartes produits). */ primary?: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "added">("idle");
  const [error, setError] = useState<string | null>(null);
  const online = useOnline();

  if (user && user.role !== "client") return primary ? null : <span className="hidden sm:block sm:w-28" />;

  async function reserve() {
    if (!user) {
      router.push(`/connexion?next=${encodeURIComponent(`/produits/${medicine.id}`)}`);
      return;
    }
    setState("loading");
    setError(null);
    try {
      await api("/cart", "POST", { product_id: medicine.id, quantity: 1 });
      window.dispatchEvent(new Event(REFRESH_EVENT));
      setState("added");
    } catch (e) {
      setError(errorMessage(e));
      setState("idle");
    }
  }

  return (
    <div className={primary ? "w-full" : "sm:w-28"}>
      {state === "added" ? (
        <Link href="/panier" className="btn btn-secondary w-full text-brand">
          <Check size={15} /> Ajouté · voir
        </Link>
      ) : (
        <button
          onClick={reserve}
          disabled={medicine.stock <= 0 || state === "loading" || !online}
          title={online ? undefined : "Hors connexion : réserver demande Internet (le stock a pu changer)."}
          className={`btn w-full ${primary ? "btn-primary gap-2" : "btn-secondary"}`}
        >
          {primary && medicine.stock > 0 && <ShoppingBag size={15} aria-hidden="true" />}
          {state === "loading" ? "…" : medicine.stock <= 0 ? (primary ? "Indisponible" : "Réserver") : "Réserver"}
        </button>
      )}
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
