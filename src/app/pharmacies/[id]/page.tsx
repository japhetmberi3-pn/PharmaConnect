import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { Spinner } from "@/components/ui";
import { idFromParam } from "@/lib/links";
import { getPharmacy, pharmacyJsonLd, pharmacySeo } from "@/lib/seo";
import { PharmacyDetail } from "./PharmacyDetail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idFromParam((await params).id);
  const p = id ? await getPharmacy(id) : null;
  if (!p) return { title: "Pharmacie introuvable", robots: { index: false, follow: true } };

  const seo = pharmacySeo(p);
  return {
    title: `${seo.title} — pharmacie${seo.address ? ` à ${seo.address.split(",").pop()?.trim()}` : ""}`,
    description: seo.description,
    alternates: { canonical: seo.url },
    openGraph: { type: "website", url: seo.url, title: `${seo.title} · PharmaConnect`, description: seo.description },
  };
}

async function StructuredData({ params }: Props) {
  const id = idFromParam((await params).id);
  const p = id ? await getPharmacy(id) : null;
  return p ? <JsonLd data={pharmacyJsonLd(p)} /> : null;
}

/** Fiche rendue côté serveur avec les données déjà en cache (mêmes que pour les métadonnées). */
async function Content({ params }: Props) {
  const id = idFromParam((await params).id);
  return <PharmacyDetail initial={id ? await getPharmacy(id) : null} />;
}

export default function Page({ params }: Props) {
  return (
    <>
      <Suspense fallback={null}>
        <StructuredData params={params} />
      </Suspense>
      <Suspense fallback={<Spinner />}>
        <Content params={params} />
      </Suspense>
    </>
  );
}
