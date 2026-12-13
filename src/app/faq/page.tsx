import type { Metadata } from "next";
import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { Empty, Spinner } from "@/components/ui";
import { getSiteContent, SITE_URL } from "@/lib/seo";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

export const metadata: Metadata = {
  title: "Questions fréquentes",
  description: "Réponses aux questions fréquentes sur PharmaConnect : réservation de médicaments, pharmacies, compte et paiement.",
  alternates: { canonical: `${SITE_URL}/faq` },
};

/** FAQ publiée depuis le back-office (Contenus), avec données structurées FAQPage pour Google. */
async function Faq() {
  const faq = (await getSiteContent())?.faq ?? [];
  if (faq.length === 0) return <Empty title="Aucune question pour le moment" />;
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((q) => ({ "@type": "Question", name: q.title, acceptedAnswer: { "@type": "Answer", text: q.body ?? "" } })) }} />
      <div className="panel divide-y divide-line">
        {faq.map((q) => (
          <details key={q.slug} className="group px-5 py-4">
            <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">{q.title}</summary>
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-muted">{q.body}</p>
          </details>
        ))}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-[30px] leading-tight font-semibold tracking-tight">Questions fréquentes</h1>
      <Suspense fallback={<Spinner />}>
        <Faq />
      </Suspense>
    </div>
  );
}
