"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { recordActivity } from "@/lib/activity";
import { BadgeCheck, FileText, LocateFixed, Star } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ReserveButton } from "@/components/OfferList";
import { OpenBadge } from "@/components/OpenBadge";
import { ProductPhotoEditor } from "@/components/ProductPhotoEditor";
import { ListenButton } from "@/components/ListenButton";
import { autoDescription } from "@/lib/productText";
import { queue } from "@/lib/offline";
import { useSiteInfo } from "@/lib/site";
import { textFor } from "@/lib/texts";
import { Alert, Dot, Section, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, splitCategory } from "@/lib/categories";
import { availability, detail, formatDate, formatPrice, timeAgo } from "@/lib/format";
import { directionsUrl, formatDistance } from "@/lib/geo";
import { usePosition } from "@/lib/usePosition";
import type { Medicine, Pharmacy, Review } from "@/lib/types";
import { idFromParam, pharmacyHref, productHref } from "@/lib/links";

type Offer = Medicine & {
  shop: (Pharmacy & { certified?: boolean }) | null;
  distance_km: number | null;
};
type Comparison = { offers: Offer[]; summary: { pharmacies: number; in_stock: number; min_price: number | null; max_price: number | null } };

/** `initial` : fiche déjà lue par le serveur (affichage immédiat, contenu visible des moteurs). */
export function ProductDetail({ initial = null }: { initial?: Medicine | null }) {
  const params = useParams<{ id: string }>();
  const id = idFromParam(params.id);
  const { user } = useAuth();
  const [medicine, setMedicine] = useState<Medicine | null>(initial?.id === id ? initial : null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<"price" | "distance">("price");
  const geo = usePosition();
  const site = useSiteInfo();
  const [comparison, setComparison] = useState<Comparison | null>(null);

  useEffect(() => {
    if (id === null || initial?.id === id) return;
    api<Medicine>(`/products/${id}`).then(setMedicine).catch((e) => setError(errorMessage(e)));
  }, [id, initial]);

  // Historique personnel : médicament consulté.
  const viewedId = medicine?.id;
  useEffect(() => {
    if (viewedId) recordActivity({ type: "product", id: viewedId });
  }, [viewedId]);

  // Même médicament dans toutes les pharmacies : prix, stock, ouverture, distance.
  useEffect(() => {
    if (id === null) return;
    const where = geo.position ? `?lat=${geo.position.lat}&lng=${geo.position.lng}&sort=${sort}` : "";
    api<Comparison>(`/products/${id}/offers${where}`).then(setComparison).catch(() => setComparison(null));
  }, [id, geo.position, sort]);

  if (id === null) return <Alert>Médicament introuvable.</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!medicine) return <Spinner />;

  const split = splitCategory(medicine.description);
  const category = CATEGORIES.find((c) => c.label === split.category);
  // Description écrite (pharmacie ou PharmaConnect), sinon description automatique depuis la fiche.
  const description = split.text || autoDescription(medicine);
  const advice = textFor("product.advice", site?.texts);
  const offers = comparison?.offers ?? [];
  const summary = comparison?.summary;
  const best = offers.find((o) => o.stock > 0) ?? null;
  const facts = ([
    ["Substance active (DCI)", medicine.dci],
    ["Dosage", medicine.dosage],
    ["Forme", medicine.form],
    ["Conditionnement", medicine.packaging],
    ["Laboratoire", medicine.laboratory],
  ] as const).filter(([, v]) => v);

  const nearest = () => {
    setSort("distance");
    if (!geo.position) geo.locate();
  };

  return (
    <div>
      <nav className="text-sm text-muted" aria-label="Fil d’Ariane">
        <Link href="/produits" className="hover:text-ink">Médicaments</Link>
        {category && (
          <>
            {" "}/{" "}
            <Link href={`/recherche?cat=${category.slug}`} className="hover:text-ink">{category.label}</Link>
          </>
        )}
      </nav>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="rounded-[20px] bg-white p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <ProductPhotoEditor
              productId={medicine.id}
              src={medicine.image_url}
              alt={medicine.name}
              canEdit={!!user && (user.role === "admin" || ((user.role === "vendeur" || user.role === "seller") && (medicine.user_id === user.id || medicine.shop?.user_id === user.id)))}
              className="aspect-square w-full max-w-[180px] rounded-2xl sm:w-[160px]"
              onChange={(url) => setMedicine((m) => m && { ...m, image_url: url })}
            />
            <div className="min-w-0">
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{medicine.name}</h1>
              <div className="mt-3 flex flex-wrap gap-2">
                {category && <span className="rounded-full bg-chip px-3 py-1 text-xs font-medium text-brand">{category.label}</span>}
                {medicine.dosage && <span className="rounded-full bg-paper px-3 py-1 text-xs">{medicine.dosage}</span>}
                {medicine.form && <span className="rounded-full bg-paper px-3 py-1 text-xs">{medicine.form}</span>}
                {medicine.prescription_required && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fbf2b8] px-3 py-1 text-xs font-medium text-[#7a5a00]">
                    <FileText size={12} /> Sur ordonnance
                  </span>
                )}
              </div>
              <div data-tour="description" className="mt-4 max-w-2xl">
                <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink/80">{description}</p>
                <p className="mt-2 text-[13px] text-muted">{advice}</p>
                <div className="mt-3">
                  <ListenButton text={`${medicine.name}. ${description} ${advice}`} label="Écouter la description" />
                </div>
              </div>
            </div>
          </div>
          {facts.length > 0 && (
            <dl className="mt-6 grid gap-x-8 gap-y-3 border-t border-line pt-5 text-sm sm:grid-cols-2">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="mt-0.5 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {medicine.prescription_required && (
            <p className="mt-5 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
              Ce médicament est délivré <strong className="text-ink">sur présentation d’une ordonnance</strong>. Pensez à l’apporter au retrait.
            </p>
          )}
        </div>

        <aside data-tour="best-price" className="rounded-[20px] bg-brand p-6 text-white lg:sticky lg:top-24">
          {!comparison ? (
            <p className="text-sm text-white/70">Recherche des pharmacies…</p>
          ) : best ? (
            <>
              <p className="text-sm text-white/70">Meilleur prix disponible</p>
              <p className="mt-1 text-[34px] leading-none font-semibold tracking-tight tabular-nums">{formatPrice(best.price)}</p>
              <p className="mt-2 text-sm text-white/80">
                chez <strong className="text-white">{best.shop?.name}</strong>
                {best.distance_km !== null && <> · {formatDistance(best.distance_km)}</>}
              </p>
              <OpenBadge hours={best.shop ? detail(best.shop.description, "Horaires") : null} className="mt-3" />
              <div className="mt-5 [&_.btn-primary]:bg-lime [&_.btn-primary]:text-brand [&_.btn-primary:hover]:brightness-95"><ReserveButton medicine={best} primary /></div>
              <p className="mt-4 border-t border-white/15 pt-4 text-sm text-white/80">
                En stock dans <strong className="text-white">{summary?.in_stock}</strong> pharmacie{(summary?.in_stock ?? 0) > 1 ? "s" : ""} sur {summary?.pharmacies}
                {summary && summary.min_price !== null && summary.max_price !== null && summary.max_price > summary.min_price && (
                  <> · de {formatPrice(summary.min_price)} à {formatPrice(summary.max_price)}</>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold">En rupture partout pour le moment</p>
              <p className="mt-2 text-sm text-white/80">Aucune pharmacie partenaire ne l’a en stock. Revenez plus tard ou demandez conseil à une pharmacie.</p>
            </>
          )}
        </aside>
      </div>

      <section className="mt-10" data-tour="compare">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold">Comparer les pharmacies {summary && <span className="font-normal text-muted">({summary.pharmacies})</span>}</h2>
          <div className="flex gap-1 rounded-full bg-white p-1 text-sm" role="tablist" aria-label="Trier">
            <button type="button" role="tab" aria-selected={sort === "price"} onClick={() => setSort("price")} className={`h-9 cursor-pointer rounded-full px-4 ${sort === "price" ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
              Moins cher
            </button>
            <button type="button" role="tab" aria-selected={sort === "distance"} onClick={nearest} className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 ${sort === "distance" ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
              <LocateFixed size={14} /> {geo.locating ? "Localisation…" : "Plus proche"}
            </button>
          </div>
        </div>
        {geo.error && <Alert>{geo.error}</Alert>}
        {!comparison ? (
          <Spinner rows={3} />
        ) : (
          <ul className="space-y-3">
            {offers.map((o) => {
              const hours = o.shop ? detail(o.shop.description, "Horaires") : null;
              const address = o.shop ? detail(o.shop.description, "Adresse") : null;
              const avail = availability(o.stock);
              return (
                <li key={o.id} className={`grid gap-4 rounded-[20px] bg-white p-5 sm:grid-cols-[1fr_auto_auto] sm:items-center ${o.id === medicine.id ? "ring-2 ring-brand/20" : ""} ${o.stock <= 0 ? "opacity-70" : ""}`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {o.shop ? (
                        <Link href={pharmacyHref(o.shop)} className="font-semibold hover:underline hover:underline-offset-2">{o.shop.name}</Link>
                      ) : (
                        <span className="font-semibold">Pharmacie</span>
                      )}
                      {o.shop?.certified && <BadgeCheck size={16} className="text-brand" aria-label="Pharmacie certifiée" />}
                      <OpenBadge hours={hours} />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {address ?? "Adresse non renseignée"}
                      {o.distance_km !== null && <> · <strong className="font-medium text-ink">{formatDistance(o.distance_km)}</strong></>}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Prix mis à jour {timeAgo(o.updated_at)}
                      {o.shop && (
                        <>
                          {" · "}
                          <a href={directionsUrl(o.shop)} target="_blank" rel="noopener noreferrer" className="text-ink underline-offset-2 hover:underline">Itinéraire</a>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 sm:block sm:text-right">
                    <p className="text-lg font-semibold tabular-nums">{formatPrice(o.price)}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted"><Dot className={avail.dot} /> {avail.label}</p>
                  </div>
                  <ReserveButton medicine={o} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
  const [rating, setRating] = useState(0); // aucune étoile tant que le client n'a pas choisi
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
    if (!rating) {
      setMsg({ tone: "error", text: "Choisissez d’abord une note, de 1 à 5 étoiles." });
      return;
    }
    if (!navigator.onLine) {
      queue(`/products/${productId}/reviews`, { rating, comment: comment || null }, "Avis sur un médicament");
      setComment("");
      setRating(0);
      setMsg({ tone: "success", text: "Vous êtes hors connexion : votre avis est enregistré et sera publié dès le retour du réseau." });
      return;
    }
    try {
      await api(`/products/${productId}/reviews`, "POST", { rating, comment: comment || null });
      setComment("");
      setRating(0);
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
          <div className="flex items-center gap-2">
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} sur 5`} aria-pressed={rating === n} className="cursor-pointer p-0.5">
                  <Star size={22} strokeWidth={1.5} className={n <= rating ? "fill-amber-400 text-amber-400" : "text-line"} />
                </button>
              ))}
            </div>
            <span className="text-sm text-muted">{rating ? `${rating} / 5` : "Touchez les étoiles pour noter"}</span>
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Accueil, délai, conseils… (évitez les informations médicales personnelles)"
            className="input"
          />
          <button className="btn btn-secondary" disabled={!rating}>
            Publier
          </button>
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
