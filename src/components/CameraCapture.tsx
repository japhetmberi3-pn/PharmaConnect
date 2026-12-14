"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, RefreshCw, RotateCcw, SwitchCamera, X } from "lucide-react";

/** La prise de vue dans la page est possible (HTTPS ou localhost, navigateur récent). */
export function canUseCamera(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof window !== "undefined" && window.isSecureContext;
}

function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "L’accès à la caméra est refusé. Autorisez-le dans le navigateur (icône à gauche de l’adresse), puis réessayez.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Aucune caméra n’a été trouvée sur cet appareil.";
  if (name === "NotReadableError") return "La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez.";
  return "Impossible d’ouvrir la caméra.";
}

/**
 * Fenêtre « Prendre une photo » : aperçu de la caméra, déclencheur, puis
 * « Reprendre » ou « Utiliser la photo ». La photo est rendue en JPEG.
 */
export function CameraCapture({ onPhoto, onClose, onFallback }: { onPhoto: (file: File) => void; onClose: () => void; onFallback?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [shot, setShot] = useState<{ url: string; blob: Blob } | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Ouvre (ou rouvre, si on change de caméra) le flux vidéo ; le coupe en partant.
  useEffect(() => {
    if (shot) return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
      })
      .catch((e) => !cancelled && setError(cameraError(e)));
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setReady(false);
    };
  }, [facing, shot, attempt]);

  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function take() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((blob) => blob && setShot({ url: URL.createObjectURL(blob), blob }), "image/jpeg", 0.88);
  }

  function use() {
    if (!shot) return;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
    onPhoto(new File([shot.blob], `photo-${stamp}.jpg`, { type: "image/jpeg" }));
    onClose();
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Prendre une photo" className="fixed inset-0 z-[100] flex flex-col bg-black/90 p-3 sm:items-center sm:justify-center sm:p-6">
      <div className="flex w-full max-w-2xl flex-1 flex-col overflow-hidden rounded-2xl bg-black sm:flex-none">
        <div className="flex items-center justify-between px-4 py-3 text-white">
          <span className="font-medium">{shot ? "Aperçu" : "Prendre une photo"}</span>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-white/10">
            <X size={20} />
          </button>
        </div>

        <div className="relative grid min-h-[280px] flex-1 place-items-center bg-black sm:aspect-[4/3] sm:flex-none">
          {error ? (
            <div className="max-w-sm px-6 text-center text-sm text-white/85">
              <Camera size={28} className="mx-auto mb-3 opacity-70" />
              {error}
              <button type="button" onClick={() => { setError(null); setAttempt((n) => n + 1); }} className="mx-auto mt-4 flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-4 py-2 hover:bg-white/20">
                <RefreshCw size={14} /> Réessayer
              </button>
              {onFallback && (
                <button type="button" onClick={() => { onClose(); onFallback(); }} className="mx-auto mt-2 block cursor-pointer text-white/80 underline underline-offset-2 hover:text-white">
                  Choisir une image à la place
                </button>
              )}
            </div>
          ) : shot ? (
            // Photo prise, en mémoire (blob:).
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot.url} alt="Photo prise" className="max-h-full max-w-full object-contain" />
          ) : (
            <>
              <video
                ref={video}
                playsInline
                muted
                onLoadedMetadata={() => setReady(true)}
                className={`max-h-full max-w-full object-contain ${facing === "user" ? "-scale-x-100" : ""}`}
              />
              {!ready && <span className="absolute text-sm text-white/70">Ouverture de la caméra…</span>}
            </>
          )}
        </div>

        <div className="flex items-center justify-center gap-6 px-4 py-5">
          {shot ? (
            <>
              <button type="button" onClick={() => setShot(null)} className="flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/20">
                <RotateCcw size={16} /> Reprendre
              </button>
              <button type="button" onClick={use} className="flex cursor-pointer items-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-semibold text-brand hover:brightness-95">
                Utiliser la photo
              </button>
            </>
          ) : (
            <>
              <span className="size-11" />
              <button
                type="button"
                onClick={take}
                disabled={!ready || !!error}
                aria-label="Prendre la photo"
                className="grid size-16 cursor-pointer place-items-center rounded-full border-4 border-white/80 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="size-12 rounded-full bg-white" />
              </button>
              <button
                type="button"
                onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
                disabled={!!error}
                aria-label="Changer de caméra"
                className="grid size-11 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              >
                <SwitchCamera size={18} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
