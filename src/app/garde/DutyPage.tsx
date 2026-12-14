"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Moon, Navigation, Phone, Store } from "lucide-react";
import { Alert, Empty, PageTitle, Spinner } from "@/components/ui";
import { CertifiedBadge } from "@/components/CertifiedBadge";
import { api, errorMessage } from "@/lib/api";
import { detail } from "@/lib/format";
import { directionsUrl } from "@/lib/geo";
import { pharmacyHref } from "@/lib/links";
import { dutyDay, dutyPeriod, dutyUntil } from "@/lib/duty";
import type { DutyShift } from "@/lib/types";

type Data = { now: DutyShift[]; upcoming: DutyShift[] };

/** Pharmacies de garde : celles ouvertes maintenant, puis le calendrier des 14 prochains jours. */
export function DutyPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Data>("/duty").then(setData).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  const groups: { key: string; label: string; items: DutyShift[] }[] = [];
  for (const s of data.upcoming) {
    const d = dutyDay(s.starts_at);
    const g = groups.find((x) => x.key === d.key);
    if (g) g.items.push(s);
    else groups.push({ ...d, items: [s] });
  }

  return (
    <>
      <PageTitle title="Pharmacies de garde" subtitle="Ouvertes la nuit, le week-end et les jours fériés, selon le calendrier publié par PharmaConnect." />

      <section aria-labelledby="now">
        <h2 id="now" className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#1e7b3a] opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[#1e7b3a]" />
          </span>
          De garde maintenant
        </h2>
        {data.now.length === 0 ? (
          <Empty title="Aucune pharmacie de garde en ce moment">
            Les pharmacies habituellement ouvertes restent disponibles aux horaires affichés sur leur fiche.
          </Empty>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {data.now.map((s) => (
              <DutyCard key={s.id} shift={s} highlight />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="next" className="mt-10">
        <h2 id="next" className="mb-3 flex items-center gap-2 text-lg font-semibold">
          <CalendarDays size={18} className="text-muted" /> Prochaines gardes
        </h2>
        {groups.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-muted">Aucune garde programmée pour les 14 prochains jours.</p>
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <div key={g.key}>
                <h3 className="mb-2 text-sm font-semibold text-muted">{g.label}</h3>
                <ul className="grid gap-3 md:grid-cols-2">
                  {g.items.map((s) => (
                    <DutyCard key={s.id} shift={s} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function DutyCard({ shift, highlight = false }: { shift: DutyShift; highlight?: boolean }) {
  const p = shift.shop;
  if (!p) return null;
  const address = detail(p.description, "Adresse");
  const phone = detail(p.description, "Téléphone");
  return (
    <li className={`flex flex-col rounded-[20px] bg-white p-5 ${highlight ? "ring-2 ring-[#1e7b3a]/40" : ""}`}>
      <div className="flex items-start gap-4">
        <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${highlight ? "bg-[#e2f3e5] text-[#1e7b3a]" : "bg-brand-soft text-brand"}`}>
          {highlight ? <Moon size={22} /> : <Store size={22} />}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={pharmacyHref(p)} className="flex items-center gap-1.5 text-[16px] font-semibold hover:underline hover:underline-offset-2">
            <span className="truncate">{p.name}</span> <CertifiedBadge certifiedAt={p.certified_at} compact />
          </Link>
          <p className="mt-0.5 text-sm text-muted">{address ?? "Adresse non renseignée"}</p>
          <p className={`mt-2 text-sm font-medium ${highlight ? "text-[#1e7b3a]" : "text-ink"}`}>
            {highlight ? `De garde ${dutyUntil(shift.ends_at)}` : dutyPeriod(shift.starts_at, shift.ends_at)}
          </p>
          {shift.note && <p className="mt-1 text-sm text-muted">{shift.note}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        {phone && (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="btn btn-primary h-9">
            <Phone size={15} /> Appeler
          </a>
        )}
        <a href={directionsUrl(p)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary h-9">
          <Navigation size={15} /> Itinéraire
        </a>
        <Link href={pharmacyHref(p)} className="btn btn-secondary h-9">Voir la pharmacie</Link>
      </div>
    </li>
  );
}
