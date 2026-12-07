"use client";

import { useEffect, useRef, useState } from "react";
import { Crop, ImagePlus, Pill, Trash2, UserRound } from "lucide-react";
import { ACCEPT_ATTR, ACCEPTED } from "@/lib/image";
import { ImageCropper } from "./ImageCropper";

/*
 * Choix d'une image (photo de produit ou de profil) : bouton ou glisser-déposer,
 * puis recadrage (zone, zoom, rotation), aperçu immédiat, retrait.
 * Le parent décide quand envoyer le fichier recadré.
 */
export function ImagePicker({
  current,
  onPick,
  onRemove,
  shape = "square",
  busy = false,
  label = "Photo",
  aspect = shape === "round" ? 1 : 4 / 3,
}: {
  /** Image affichée (URL du serveur), si aucun nouveau fichier n'est choisi. */
  current?: string | null;
  onPick: (file: File) => void;
  onRemove?: () => void;
  shape?: "square" | "round";
  busy?: boolean;
  label?: string;
  /** Proportions de la zone recadrée (1 = carré). */
  aspect?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  /** Photo d'origine : ouverte dans l'outil de recadrage, gardée pour « Recadrer » à nouveau. */
  const [original, setOriginal] = useState<File | null>(null);
  const [cropping, setCropping] = useState(false);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!ACCEPTED.includes(file.type)) return setError("Format non accepté : choisissez une image JPG, PNG ou WebP.");
    if (file.size > 25 * 1024 * 1024) return setError("Image trop lourde (25 Mo maximum).");
    setOriginal(file);
    setCropping(true);
  }

  function cropped(file: File) {
    setCropping(false);
    setPreview(URL.createObjectURL(file));
    onPick(file);
  }

  const shown = preview ?? current ?? null;
  const round = shape === "round";
  const Placeholder = round ? UserRound : Pill;

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            choose(e.dataTransfer.files[0]);
          }}
          disabled={busy}
          aria-label={shown ? "Changer l'image" : "Choisir une image"}
          className={`group relative grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden border-2 border-dashed transition ${
            round ? "rounded-full" : "rounded-2xl"
          } ${over ? "border-brand bg-brand-soft" : shown ? "border-transparent" : "border-line bg-paper hover:border-brand/50"}`}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local ou URL de l'API
            <img src={shown} alt="" className="h-full w-full object-cover" />
          ) : (
            <Placeholder size={30} strokeWidth={1.5} className="text-muted" aria-hidden="true" />
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/45 text-white opacity-0 transition group-hover:opacity-100">
            <ImagePlus size={22} aria-hidden="true" />
          </span>
          {busy && <span className="absolute inset-0 animate-pulse bg-white/60" />}
        </button>

        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-secondary h-9 gap-1.5 px-3">
              <ImagePlus size={15} /> {shown ? "Changer" : "Choisir une image"}
            </button>
            {preview && original && (
              <button type="button" onClick={() => setCropping(true)} disabled={busy} className="btn btn-ghost h-9 gap-1.5 px-3">
                <Crop size={15} /> Recadrer
              </button>
            )}
            {shown && onRemove && (
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setOriginal(null);
                  onRemove();
                }}
                disabled={busy}
                className="btn btn-ghost h-9 gap-1.5 px-3 text-red-700 hover:text-red-800"
              >
                <Trash2 size={15} /> Retirer
              </button>
            )}
          </div>
          <p className="text-xs text-muted">JPG, PNG ou WebP · glissez-déposez ou cliquez · vous choisirez ensuite la zone à garder.</p>
          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>
      </div>

      {cropping && original && (
        <ImageCropper
          file={original}
          aspect={aspect}
          round={round}
          outputWidth={round ? 800 : 1200}
          title={round ? "Recadrer la photo de profil" : "Recadrer la photo du produit"}
          onCancel={() => setCropping(false)}
          onConfirm={cropped}
        />
      )}

      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
