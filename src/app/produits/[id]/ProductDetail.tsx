"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { OfferList } from "@/components/OfferList";
import { ProductImage } from "@/components/ProductImage";
import { Alert, Section, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, splitCategory } from "@/lib/categories";
import { formatDate, formatPrice } from "@/lib/format";
import type { Medicine, Review } from "@/lib/types";
import { idFromParam, productHref } from "@/lib/links";

/** `initial` : fiche déjà lue par le serveur (affichage immédiat, contenu visible des moteurs). */
export function ProductDetail({ initial = null }: { initial?: Medicine | null }) {
  const params = useParams<{ id: string }>();
  const id = idFromParam(params.id);
  const { user } = useAuth();
  const [medicine, setMedicine] = useState<Medicine | null>(initial?.id === id ? initial : null);
  // Avant la comparaison avec les autres pharmacies : au moins l'offre de cette fiche.
  const [offers, setOffers] = useState<Medicine[]>(initial?.id === id && initial ? [initial] : []);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id === null) return;
    (initial?.id === id ? Promise.resolve(initial) : api<Medicine>(`/products/${id}`))
      .then(async (m) => {
        setMedicine(m);
        // Même médicament dans les autres pharmacies, pour comparer les prix.
        const list = await api<Medicine[]>(`/products/search?q=${encodeURIComponent(m.name)}`).catch(() => [m]);
        const all = list.some((o) => o.id === m.id) ? list : [m, ...list];
        setOffers(all.sort((a, b) => Number(a.price) - Number(b.price)));
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id, initial]);

  if (id === null) return <Alert>Médicament introuvable.</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!medicine) return <Spinner />;

  const split = splitCategory(medicine.description);
  const category = CATEGORIES.find((c) => c.label === split.category);
  const description = split.text;
  const inStock = offers.filter((o) => o.stock > 0);
  const prices = inStock.map((o) => Number(o.price));

  return (
    <div className="max-w-4xl">
      <Link href={`/recherche?q=${encodeURIComponent(medicine.name)}`} className="text-sm text-muted hover:text-ink">
        ← Recherche
      </Link>

      <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-start">
        <ProductImage src={medicine.image_url} alt={medicine.name} className="aspect-square w-full max-w-[220px] rounded-2xl sm:w-[200px]" />
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{medicine.name}</h1>
          {category && (
            <Link href={`/recherche?cat=${category.slug}`} className="mt-3 inline-block rounded bg-black/[0.05] px-2 py-0.5 text-sm hover:bg-black/[0.08]">
              {category.label}
            </Link>
          )}
          {description && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed whitespace-pre-line text-muted">{description}</p>}
        </div>
      </div>

      <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-y border-line py-4 text-sm">
        <div>
          <dt className="text-muted">Pharmacies</dt>
          <dd className="mt-0.5 tabular-nums">{new Set(offers.map((o) => o.shop_id)).size}</dd>
        </div>
        <div>
          <dt className="text-muted">En stock dans</dt>
          <dd className="mt-0.5 tabular-nums">{new Set(inStock.map((o) => o.shop_id)).size}</dd>
        </div>
        {prices.length > 0 && (
          <div>
            <dt className="text-muted">Prix constatés</dt>
            <dd className="mt-0.5 tabular-nums">
              {Math.min(...prices) === Math.max(...prices)
                ? formatPrice(prices[0])
                : `${formatPrice(Math.min(...prices))} – ${formatPrice(Math.max(...prices))}`}
            </dd>
          </div>
        )}
      </dl>

      <Section title="Où le trouver">
        <OfferList offers={offers} byPharmacy highlightId={medicine.id} />
      </Section>

      <Section title="Avis">
        {user ? (
          <Reviews productId={medicine.id} canReview={user.role === "client"} />
        ) : (
          <p className="text-sm text-muted">
            <Link href={`/connexion?next=${productHref(medicine)}`} className="link">
              Connectez-vous
            </Link>{" "}
            pour lire et publier des avis.
          </p>
        )}
      </Section>
    </div>
  );
}

type ReviewData = { reviews: Review[]; average: number; count: number };

function Reviews({ productId, canReview }: { productId: number; canReview: boolean }) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api<ReviewData>(`/products/${productId}/reviews`)
      .then(setData)
      .catch(() => setData({ reviews: [], average: 0, count: 0 }));
  }, [productId, version]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api(`/products/${productId}/reviews`, "POST", { rating, comment: comment || null });
      setComment("");
      setMsg({ tone: "success", text: "Merci, votre avis a été publié." });
      setVersion((v) => v + 1);
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    }
  }

  if (!data) return <Spinner rows={2} />;

  return (
    <div className="space-y-6">
      {data.count > 0 ? (
        <div className="flex items-center gap-3 text-sm">
          <Stars value={Math.round(data.average)} />
          <span className="tabular-nums">{data.average}/5</span>
          <span className="text-muted">· {data.count} avis</span>
        </div>
      ) : (
        <p className="text-sm text-muted">Aucun avis pour le moment.</p>
      )}

      {data.reviews.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {data.reviews.map((r) => (
            <li key={r.id} className="py-4">
              <div className="flex items-center gap-3 text-sm">
                <Stars value={r.rating} />
                <span className="font-medium">{r.user?.name}</span>
                <span className="text-muted">{formatDate(r.created_at)}</span>
              </div>
              {r.comment && <p className="mt-1.5 text-[15px] leading-relaxed">{r.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      {canReview && (
        <form onSubmit={submit} className="max-w-xl space-y-3">
          <p className="text-sm font-medium">Donner votre avis</p>
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} sur 5`} className="cursor-pointer p-0.5">
                <Star size={20} strokeWidth={1.5} className={n <= rating ? "fill-amber-400 text-amber-400" : "text-line"} />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Accueil, délai, conseils… (évitez les informations médicales personnelles)"
            className="input"
          />
          <button className="btn btn-secondary">Publier</button>
        </form>
      )}
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex" aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={13} strokeWidth={1.5} className={n <= value ? "fill-amber-400 text-amber-400" : "text-line"} />
      ))}
    </span>
  );
}
