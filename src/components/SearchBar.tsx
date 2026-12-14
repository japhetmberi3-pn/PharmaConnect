"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Clock, Pill, Search, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { productHref } from "@/lib/links";
import type { Medicine } from "@/lib/types";

const HISTORY_KEY = "pharma_connect_search_history";

export function readHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function pushHistory(q: string) {
  const next = [q, ...readHistory().filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(0, 8);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function SearchBar({ initial = "", large = false }: { initial?: string; large?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [history, setHistory] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ q: string; items: Medicine[] } | null>(null);
  const [close, setClose] = useState<{ q: string; items: string[] } | null>(null);
  const term = q.trim();

  // Suggestions en direct : vrais médicaments des pharmacies, après une courte pause de frappe.
  useEffect(() => {
    if (term.length < 2) return;
    const t = setTimeout(() => {
      api<{ data: Medicine[] }>(`/products/browse?q=${encodeURIComponent(term)}&per_page=6`)
        .then((r) => setFound({ q: term, items: r.data }))
        .catch(() => setFound({ q: term, items: [] }));
      // Mots proches (fautes de frappe) : « paracetamole » → Paracétamol.
      if (term.length >= 3)
        api<{ suggestions: { text: string }[] }>(`/products/suggest?q=${encodeURIComponent(term)}`)
          .then((r) => setClose({ q: term, items: r.suggestions.map((x) => x.text) }))
          .catch(() => setClose({ q: term, items: [] }));
    }, 250);
    return () => clearTimeout(t);
  }, [term]);

  // Un même médicament n'apparaît qu'une fois (les autres pharmacies sont sur sa fiche).
  const live = term.length >= 2 && found?.q === term
    ? found.items.filter((m, i, all) => all.findIndex((x) => x.name.toLowerCase() === m.name.toLowerCase() && x.dosage === m.dosage) === i).slice(0, 5)
    : [];

  // « Vouliez-vous dire » : mots proches qui ne sont pas déjà dans les médicaments trouvés.
  const shown = new Set(live.map((m) => m.name.toLowerCase()));
  const similar = term.length >= 3 && close?.q === term ? close.items.filter((t) => !shown.has(t.toLowerCase())).slice(0, live.length ? 3 : 5) : [];

  function go(value: string) {
    const v = value.trim();
    if (!v) return;
    pushHistory(v);
    setOpen(false);
    router.push(`/recherche?q=${encodeURIComponent(v)}`);
  }

  // Suggestions : recherches précédentes qui commencent par la saisie.
  const suggestions = history.filter((h) => h.toLowerCase().includes(term.toLowerCase()) && h !== q).slice(0, live.length ? 2 : 5);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
      className="relative flex gap-2"
    >
      <div className="relative flex-1">
        <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => {
            setHistory(readHistory());
            setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          placeholder={large ? "Paracétamol, Coartem, amoxicilline…" : "Médicament ou substance active"}
          aria-label="Rechercher un médicament"
          className={`input pl-10 ${large ? "h-12 text-base" : "h-10"}`}
        />
        {open && (suggestions.length > 0 || live.length > 0 || similar.length > 0) && (
          <ul className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-2xl border border-line bg-white py-1.5 text-ink shadow-[0_14px_34px_-12px_rgba(0,0,0,0.25)]">
            {live.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pushHistory(m.name);
                    setOpen(false);
                    router.push(productHref(m));
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left hover:bg-paper"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><Pill size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{m.name}{m.dosage ? ` ${m.dosage}` : ""}</span>
                    <span className="block truncate text-xs text-muted">
                      {m.comparison && m.comparison.pharmacies > 1 ? `${m.comparison.pharmacies} pharmacies` : m.shop?.name}
                      {m.comparison && m.comparison.in_stock > 0 ? ` · dès ${formatPrice(m.comparison.min_price)}` : m.stock > 0 ? ` · ${formatPrice(m.price)}` : " · en rupture"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {similar.length > 0 && (
              <li className="px-4 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">Vouliez-vous dire</li>
            )}
            {similar.map((t) => (
              <li key={`sim-${t}`}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQ(t);
                    go(t);
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm hover:bg-paper"
                >
                  <Sparkles size={14} className="text-brand" /> {t}
                </button>
              </li>
            ))}
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQ(s);
                    go(s);
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm hover:bg-paper"
                >
                  <Clock size={14} className="text-muted" /> {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* Accueil (fond vert) : bouton citron ; sur téléphone, simple loupe pour laisser la place à la saisie. */}
      <button aria-label="Rechercher" className={`btn shrink-0 ${large ? "btn-lime h-12 px-4 text-[15px] sm:px-6" : "btn-primary h-10"}`}>
        {large && <Search size={18} className="sm:hidden" aria-hidden="true" />}
        <span className={large ? "hidden sm:inline" : ""}>Rechercher</span>
      </button>
    </form>
  );
}
