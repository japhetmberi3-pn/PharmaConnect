"use client";

import { useEffect, useState } from "react";
import { openingStatus, type OpeningStatus } from "@/lib/hours";

/** Pastille « Ouvert · ferme à 20h » / « Fermé · ouvre à 8h », calculée à l'heure du visiteur (rien si horaires illisibles). */
export function OpenBadge({ hours, className = "" }: { hours: string | null | undefined; className?: string }) {
  // Calcul après l'affichage : l'heure du serveur n'est pas celle du visiteur.
  const [status, setStatus] = useState<OpeningStatus | null>(null);
  useEffect(() => {
    const update = () => setStatus(openingStatus(hours));
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 60000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [hours]);
  if (!status) return null;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${status.open ? "bg-[#e2f3e5] text-[#1e7b3a]" : "bg-[#fde2e2] text-[#b4232a]"} ${className}`}>
      <span className={`size-1.5 rounded-full ${status.open ? "bg-[#1e7b3a]" : "bg-[#e5484d]"}`} aria-hidden="true" />
      {status.label}
    </span>
  );
}
