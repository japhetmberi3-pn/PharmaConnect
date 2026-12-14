"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Fenêtre modale simple (Échap ou clic à côté pour fermer). */
/**
 * Affichée directement dans <body> (portail) : une carte qui bouge au survol (transform)
 * ne peut donc pas l'enfermer. `size="lg"` : fenêtre plus large, sans prendre tout l'écran.
 */
export function Dialog({ title, onClose, children, size = "md" }: { title: string; onClose: () => void; children: React.ReactNode; size?: "md" | "lg" }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- le portail n'existe qu'après le montage
    setMounted(true);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full rounded-[20px] bg-white shadow-xl ${size === "lg" ? "max-h-[85vh] max-w-2xl overflow-y-auto p-7 sm:p-8" : "max-w-md p-6"}`}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-paper" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
