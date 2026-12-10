import Link from "next/link";

/** Recherches fréquentes, pour démarrer en un clic. */
const POPULAR = ["Paracétamol", "Coartem", "Amoxicilline", "Ibuprofène", "Vitamine C", "Sirop contre la toux", "SRO"];

export function PopularSearches() {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
      <span className="text-white/60">Souvent recherchés :</span>
      {POPULAR.map((q) => (
        <Link key={q} href={`/recherche?q=${encodeURIComponent(q)}`} className="rounded-full bg-white/10 px-3 py-1 text-white/90 ring-1 ring-white/15 transition hover:bg-white/20">
          {q}
        </Link>
      ))}
    </div>
  );
}
