"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ProductGrid } from "@/components/ProductCard";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, Section, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { parseDetails } from "@/lib/format";
import type { Pharmacy } from "@/lib/types";

export function PharmacyDetail() {
  return (
    <RequireAuth>
      <Detail />
    </RequireAuth>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    api<Pharmacy>(`/shops/${id}`).then(setPharmacy).catch((e) => setError(errorMessage(e)));
  }, [id]);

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
          </div>
        </div>
      </div>

      <Section
        title={`Catalogue · ${pharmacy.products?.length ?? 0}`}
        action={<input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Chercher dans ce catalogue" className="input w-64" />}
      >
        {products.length === 0 ? <Empty title="Aucun produit" /> : <ProductGrid products={products} showPharmacy={false} />}
      </Section>
    </div>
  );
}
