"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { recordActivity } from "@/lib/activity";
import { useAuth } from "@/components/AuthProvider";
import { ProductGrid } from "@/components/ProductCard";
import { Alert, Empty, Section, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { parseDetails } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";
import { idFromParam } from "@/lib/links";
import { Moon, Navigation } from "lucide-react";
import { dutyPeriod, dutyUntil } from "@/lib/duty";
import { RouteMap } from "@/components/maps/RouteMap";
import { directionsUrl, positionOf } from "@/lib/geo";
import { CertifiedBadge } from "@/components/CertifiedBadge";

/** `initial` : fiche déjà lue par le serveur (affichage immédiat, contenu visible des moteurs). */
export function PharmacyDetail({ initial = null }: { initial?: Pharmacy | null }) {
  return <Detail initial={initial} />;
}

function Detail({ initial }: { initial: Pharmacy | null }) {
  const params = useParams<{ id: string }>();
  const id = idFromParam(params.id);
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(initial?.id === id ? initial : null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    if (id === null || initial?.id === id) return;
    api<Pharmacy>(`/shops/${id}`).then(setPharmacy).catch((e) => setError(errorMessage(e)));
  }, [id, initial]);

  // Historique personnel : pharmacie consultée.
  const viewedId = pharmacy?.id;
  useEffect(() => {
    if (viewedId) recordActivity({ type: "pharmacy", id: viewedId });
  }, [viewedId]);

  if (id === null) return <Alert>Pharmacie introuvable.</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!pharmacy) return <Spinner />;

  const { fields, text } = parseDetails(pharmacy.description);
  const f = filter.toLowerCase();
  const products = (pharmacy.products ?? [])
    .filter((m) => !f || `${m.name} ${m.description ?? ""}`.toLowerCase().includes(f))
    .sort((a, b) => a.name.localeCompare(b.name))
    // le catalogue d'une boutique ne renvoie pas la relation "shop" : on la rattache
    .map((m) => ({ ...m, shop: pharmacy }));
  const phone = fields.find(([k]) => k.toLowerCase() === "téléphone")?.[1];

  return (
    <div>
      <Link href="/pharmacies" className="text-sm text-muted hover:text-ink">
        ← Pharmacies
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="eyebrow">Pharmacie partenaire</p>
          <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight">{pharmacy.name}</h1>
          {pharmacy.certified_at && (
            <div className="mt-2">
              <CertifiedBadge certifiedAt={pharmacy.certified_at} />
            </div>
          )}
          {pharmacy.next_duty && (
            <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${pharmacy.on_duty ? "bg-[#e2f3e5] text-[#1e7b3a]" : "bg-paper text-ink"}`}>
              <Moon size={15} />
              {pharmacy.on_duty
                ? `De garde ${dutyUntil(pharmacy.next_duty.ends_at)}`
                : `Prochaine garde : ${dutyPeriod(pharmacy.next_duty.starts_at, pharmacy.next_duty.ends_at)}`}
            </p>
          )}
          {text && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed whitespace-pre-line text-muted">{text}</p>}
        </div>
        <div className="panel self-start">
          <dl className="divide-y divide-line text-sm">
            {fields.length === 0 && <p className="px-4 py-3 text-muted">Coordonnées non renseignées.</p>}
            {fields.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[96px_1fr] gap-3 px-4 py-3">
                <dt className="text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-2 border-t border-line p-3">
            {user && user.id !== pharmacy.user_id && (
              <Link href={`/messages?to=${pharmacy.user_id}`} className="btn btn-primary w-full">
                Écrire à la pharmacie
              </Link>
            )}
            {phone && (
              <a href={`tel:${phone.replace(/\s/g, "")}`} className="btn btn-secondary w-full">
                Appeler la pharmacie
              </a>
            )}
            <a href={directionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full">
              <Navigation size={16} /> Itinéraire
            </a>
          </div>
        </div>
      </div>

      <Section title="Plan d’accès et itinéraire">
        {positionOf(pharmacy) ? (
          <RouteMap pharmacy={pharmacy} />
        ) : (
          <div className="panel flex flex-wrap items-center gap-x-4 gap-y-2 p-5 text-sm">
            <span className="text-muted">Cette pharmacie n’a pas encore indiqué sa position sur la carte : l’itinéraire pas à pas sera disponible dès qu’elle l’aura fait.</span>
            {user?.id === pharmacy.user_id ? (
              <Link href="/pharmacie/fiche" className="btn btn-primary">
                Placer ma pharmacie sur la carte
              </Link>
            ) : (
              <a href={directionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer" className="link">
                Chercher l’adresse dans Google Maps
              </a>
            )}
          </div>
        )}
      </Section>

      <Section
        title={`Catalogue · ${pharmacy.products?.length ?? 0}`}
        action={<input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Chercher dans ce catalogue" className="input w-64" />}
      >
        {products.length === 0 ? <Empty title="Aucun produit" /> : <ProductGrid products={products} showPharmacy={false} />}
      </Section>
    </div>
  );
}
