import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { Spinner } from "@/components/ui";
import { idFromParam } from "@/lib/links";
import { getProduct, productJsonLd, productSeo } from "@/lib/seo";
import { ProductDetail } from "./ProductDetail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idFromParam((await params).id);
  const m = id ? await getProduct(id) : null;
  if (!m) return { title: "Médicament introuvable", robots: { index: false, follow: true } };

  const seo = productSeo(m);
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.url },
    openGraph: { type: "website", url: seo.url, title: `${seo.title} · PharmaConnect`, description: seo.description, ...(m.image_url ? { images: [{ url: m.image_url, alt: m.name }] } : {}) },
  };
}

async function StructuredData({ params }: Props) {
  const id = idFromParam((await params).id);
  const m = id ? await getProduct(id) : null;
  return m ? <JsonLd data={productJsonLd(m)} /> : null;
}

/** Fiche rendue côté serveur avec les données déjà en cache (mêmes que pour les métadonnées). */
async function Content({ params }: Props) {
  const id = idFromParam((await params).id);
  return <ProductDetail initial={id ? await getProduct(id) : null} />;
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
