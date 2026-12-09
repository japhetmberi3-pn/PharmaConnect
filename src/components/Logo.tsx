"use client";

import { useSiteInfo } from "@/lib/site";

/** Croix de pharmacie + nom. `light` : sur fond vert foncé (barre latérale). */
export function Logo({ light = false }: { light?: boolean }) {
  const name = useSiteInfo()?.settings.platform_name || "PharmaConnect";
  return (
    <span className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 22 22" aria-hidden="true">
        <rect width="22" height="22" rx="6" fill={light ? "#d9f06b" : "#0b3d36"} />
        <path d="M9 4.5h4V9h4.5v4H13v4.5H9V13H4.5V9H9z" fill={light ? "#0b3d36" : "#d9f06b"} />
      </svg>
      <span className={`text-[19px] font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>{name}</span>
    </span>
  );
}
