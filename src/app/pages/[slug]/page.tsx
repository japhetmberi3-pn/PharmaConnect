import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { clip, getPage, SITE_URL } from "@/lib/seo";

// Site réservé aux comptes connectés : page affichée après lecture de la session (voir app/layout.tsx).
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page) return { title: "Page introuvable", robots: { index: false } };
  return { title: page.title, description: clip(page.body ?? page.title), alternates: { canonical: `${SITE_URL}/pages/${page.slug}` } };
}

/** Page d'information publiée depuis le back-office (Contenus). */
async function Content({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-[30px] leading-tight font-semibold tracking-tight">{page.title}</h1>
      <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-ink/85">
        {(page.body ?? "").split(/\n\s*\n/).map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </div>
    </article>
  );
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<Spinner />}>
      <Content params={params} />
    </Suspense>
  );
}
