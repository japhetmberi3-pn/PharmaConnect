"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock, Search } from "lucide-react";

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

  function go(value: string) {
    const v = value.trim();
    if (!v) return;
    pushHistory(v);
    setOpen(false);
    router.push(`/recherche?q=${encodeURIComponent(v)}`);
  }

  // Suggestions : recherches précédentes qui commencent par la saisie.
  const suggestions = history.filter((h) => h.toLowerCase().includes(q.trim().toLowerCase()) && h !== q).slice(0, 5);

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
          placeholder="Nom du médicament ou substance active"
          aria-label="Rechercher un médicament"
          className={`input pl-10 ${large ? "h-12 text-base" : "h-10"}`}
        />
        {open && suggestions.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQ(s);
                    go(s);
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-2 text-left text-sm hover:bg-paper"
                >
                  <Clock size={14} className="text-muted" /> {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button className={`btn btn-primary ${large ? "h-12 px-6 text-[15px]" : "h-10"}`}>Rechercher</button>
    </form>
  );
}
