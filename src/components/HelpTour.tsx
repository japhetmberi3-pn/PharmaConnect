"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, Gauge, Volume2, VolumeX, X } from "lucide-react";
import { useSiteInfo } from "@/lib/site";
import { textFor, type TextKey } from "@/lib/texts";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";

/*
 * Aide guidée : bouton « Aide » toujours visible. Au clic (et à la première visite de chaque page),
 * l'écran s'assombrit, l'élément expliqué est mis en lumière et une bulle l'explique ;
 * l'explication peut être lue à voix haute. Les textes se modifient dans le back-office
 * (Textes du site → Aide guidée).
 */

type Step = { target?: string; key: string };

/** Étapes par page (cible = attribut data-tour ; sans cible, la bulle s'affiche au centre). */
const TOURS: { match: (p: string) => boolean; steps: Step[] }[] = [
  { match: (p) => p === "/", steps: [{ target: "search", key: "home1" }, { target: "categories", key: "home2" }, { target: "menu", key: "home3" }, { target: "bell", key: "home4" }] },
  { match: (p) => /^\/produits\/[^/]+/.test(p), steps: [{ target: "best-price", key: "product1" }, { target: "description", key: "product2" }, { target: "compare", key: "product3" }] },
  { match: (p) => p === "/pharmacies", steps: [{ target: "near-me", key: "pharmacies1" }, { target: "map", key: "pharmacies2" }] },
  { match: (p) => p === "/panier", steps: [{ target: "mode", key: "cart1" }, { target: "payment", key: "cart2" }, { target: "total", key: "cart3" }] },
];
const GENERIC: Step[] = [{ key: "page1" }, { target: "menu", key: "page2" }, { target: "search-top", key: "page3" }];

const SEEN_KEY = "pc_tour_seen";
const AUTO_KEY = "pc_tour_auto";
const VOICE_KEY = "pc_tour_voice";
const RATE_KEY = "pc_tour_rate";
const RATES = [0.8, 1, 1.25];

const store = {
  get: (k: string) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      /* navigation privée */
    }
  },
};

function visible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

export function HelpTour() {
  const pathname = usePathname();
  const info = useSiteInfo();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState<Step[]>([]);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [voice, setVoice] = useState(true);
  const [rate, setRate] = useState(1);
  const [speaking, setSpeaking] = useState(false);

  const all = useMemo(() => TOURS.find((t) => t.match(pathname))?.steps ?? GENERIC, [pathname]);
  const text = useCallback((key: string, part: "title" | "text") => textFor(`tour.${key}_${part}` as TextKey, info?.texts), [info?.texts]);

  // Préférences (voix, vitesse) gardées sur l'appareil.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- lecture des préférences locales au montage */
    setVoice(store.get(VOICE_KEY) !== "0");
    setRate(Number(store.get(RATE_KEY)) || 1);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const start = useCallback(() => {
    // Seules les étapes dont l'élément est visible sur cet écran (téléphone ou ordinateur).
    const present = all.filter((s) => !s.target || visible(document.querySelector(`[data-tour="${s.target}"]`)));
    setSteps(present.length ? present : [GENERIC[0]]);
    setIndex(0);
    setOpen(true);
  }, [all]);

  const close = useCallback(() => {
    setOpen(false);
    stopSpeaking();
    setSpeaking(false);
  }, []);

  // Première visite d'une page : l'aide se lance toute seule (sauf si coupée).
  useEffect(() => {
    if (store.get(AUTO_KEY) === "0") return;
    const seen: string[] = JSON.parse(store.get(SEEN_KEY) ?? "[]");
    const key = TOURS.findIndex((t) => t.match(pathname)) >= 0 ? pathname.replace(/\/\d+.*/, "/:id") : "*";
    if (seen.includes(key)) return;
    // Marquée « vue » seulement à l'ouverture (laisse la page se charger d'abord).
    const t = window.setTimeout(() => {
      store.set(SEEN_KEY, JSON.stringify([...seen, key].slice(-50)));
      start();
    }, 1500);
    return () => window.clearTimeout(t);
  }, [pathname, start]);

  // Fermer en changeant de page.
  useEffect(() => close, [pathname, close]);

  const step = steps[index];

  // Position de l'élément mis en lumière (suivie au défilement et au redimensionnement).
  useLayoutEffect(() => {
    if (!open || !step) return;
    const el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
    if (!visible(el)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pas d'élément : bulle au centre
      setRect(null);
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const update = () => setRect(el.getBoundingClientRect());
    update();
    const t = window.setTimeout(update, 400);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, step]);

  // Lecture à voix haute de chaque étape.
  useEffect(() => {
    if (!open || !step || !voice || !canSpeak()) return;
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- état de la lecture en cours */
    setSpeaking(true);
    speak(`${text(step.key, "title")}. ${text(step.key, "text")}`, rate, () => setSpeaking(false));
  }, [open, step, voice, rate, text]);

  // Clavier : Échap ferme, flèches pour naviguer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, steps.length, close]);

  const toggleVoice = () => {
    const next = !voice;
    setVoice(next);
    store.set(VOICE_KEY, next ? "1" : "0");
    if (!next) {
      stopSpeaking();
      setSpeaking(false);
    }
  };
  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length] ?? 1;
    setRate(next);
    store.set(RATE_KEY, String(next));
  };

  // Bulle : sous l'élément s'il y a la place, sinon au-dessus ; au centre sans élément.
  const pad = 8;
  const W = 340;
  let bubble: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect && typeof window !== "undefined") {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - W / 2), vw - W - 12);
    bubble = rect.bottom + 220 < vh ? { left, top: rect.bottom + pad + 10 } : rect.top > 230 ? { left, bottom: vh - rect.top + pad + 10 } : { left, top: Math.max(12, vh - 250) };
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="help-pulse fixed right-4 bottom-24 z-40 inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2.5 text-sm font-semibold text-brand shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)] hover:brightness-95 lg:bottom-6 print:hidden"
        aria-label="Aide : explications de cette page"
      >
        <CircleHelp size={18} /> Aide
      </button>

      {open && step && (
        <div className="fixed inset-0 z-[100] print:hidden" role="dialog" aria-modal="true" aria-labelledby="help-tour-title">
          {/* Fond assombri, avec un « trou » lumineux autour de l'élément expliqué */}
          <div className="absolute inset-0" onClick={close} />
          {rect ? (
            <div
              className="help-hole pointer-events-none fixed rounded-xl transition-all duration-200"
              style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
            />
          ) : (
            <div className="pointer-events-none fixed inset-0 bg-black/55" />
          )}

          <div className="fixed w-[340px] max-w-[calc(100vw-24px)] rounded-2xl bg-white p-4 text-ink shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)]" style={bubble}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                Aide · {index + 1} / {steps.length}
              </p>
              <button type="button" onClick={close} className="-mt-1 -mr-1 grid size-8 place-items-center rounded-full text-muted hover:bg-paper" aria-label="Fermer l’aide">
                <X size={16} />
              </button>
            </div>
            <h2 id="help-tour-title" className="mt-1 text-[16px] font-semibold">
              {text(step.key, "title")}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-ink/80">{text(step.key, "text")}</p>

            <div className="mt-4 flex items-center gap-1.5">
              {canSpeak() && (
                <>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`grid size-9 place-items-center rounded-full border ${voice ? "border-brand/30 bg-brand-soft text-brand" : "border-line text-muted"}`}
                    aria-label={voice ? "Couper la voix" : "Lire à voix haute"}
                    title={voice ? "Voix activée" : "Voix coupée"}
                  >
                    {voice ? <Volume2 size={16} className={speaking ? "animate-pulse" : ""} /> : <VolumeX size={16} />}
                  </button>
                  <button type="button" onClick={cycleRate} className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-2.5 text-xs text-muted" title="Vitesse de la voix">
                    <Gauge size={14} /> {rate === 1 ? "Normal" : rate < 1 ? "Lent" : "Rapide"}
                  </button>
                </>
              )}
              <div className="ml-auto flex gap-1.5">
                {index > 0 && (
                  <button type="button" onClick={() => setIndex(index - 1)} className="btn btn-secondary h-9 px-3" aria-label="Étape précédente">
                    <ChevronLeft size={16} />
                  </button>
                )}
                {index < steps.length - 1 ? (
                  <button type="button" onClick={() => setIndex(index + 1)} className="btn btn-primary h-9 px-4">
                    Suivant <ChevronRight size={16} />
                  </button>
                ) : (
                  <button type="button" onClick={close} className="btn btn-primary h-9 px-4">
                    J’ai compris
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                store.set(AUTO_KEY, "0");
                close();
              }}
              className="mt-3 block w-full text-center text-[11px] text-muted underline hover:text-ink"
            >
              Ne plus ouvrir l’aide automatiquement
            </button>
          </div>
        </div>
      )}
    </>
  );
}
