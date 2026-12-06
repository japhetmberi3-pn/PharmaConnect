"use client";

import { Star } from "lucide-react";

/** Étoiles en lecture seule. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={1.5} className={n <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-line"} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Choix d'une note de 1 à 5. */
export function StarInput({ value, onChange, size = 28 }: { value: number; onChange: (v: number) => void; size?: number }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Note">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
          onClick={() => onChange(value === n ? 0 : n)}
          className="cursor-pointer rounded-md p-0.5 transition hover:scale-110"
        >
          <Star size={size} strokeWidth={1.5} className={n <= value ? "fill-amber-400 text-amber-400" : "text-line"} />
        </button>
      ))}
    </div>
  );
}
