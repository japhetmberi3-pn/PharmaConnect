"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { ProductImage } from "./ProductImage";
import { ImageCropper } from "./ImageCropper";
import { ACCEPT_ATTR, ACCEPTED } from "@/lib/image";
import { api, errorMessage } from "@/lib/api";

/*
 * Photo de la fiche d'un médicament. Pour la pharmacie qui le vend (ou l'admin) :
 * survol / bouton « Changer la photo » → choix de l'image → recadrage carré → envoi.
 * Pour les autres visiteurs : simple affichage.
 */
export function ProductPhotoEditor({
  productId,
  src,
  alt,
  canEdit,
  className,
  onChange,
}: {
  productId: number;
  src: string | null | undefined;
  alt: string;
  canEdit: boolean;
  className: string;
  onChange: (url: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!canEdit) return <ProductImage src={src} alt={alt} className={className} />;

  function choose(f: File | undefined) {
    setMsg(null);
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) return setMsg({ ok: false, text: "Format non accepté : JPG, PNG ou WebP." });
    if (f.size > 25 * 1024 * 1024) return setMsg({ ok: false, text: "Image trop lourde (25 Mo maximum)." });
    setFile(f);
  }

  async function send(cropped: File | null) {
    setFile(null);
    setBusy(true);
    setMsg(null);
    try {
      if (cropped) {
        const form = new FormData();
        form.append("image", cropped);
        const r = await api<{ product: { image_url: string | null } }>(`/products/${productId}/image`, "POST", form);
        onChange(r.product.image_url);
        setMsg({ ok: true, text: "Photo enregistrée." });
      } else {
        await api(`/products/${productId}/image`, "DELETE");
        onChange(null);
        setMsg({ ok: true, text: "Photo retirée." });
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full max-w-[180px] flex-col gap-2 sm:w-[160px]">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={src ? "Changer la photo du médicament" : "Ajouter une photo du médicament"}
        className="group relative block w-full"
      >
        <ProductImage src={src} alt={alt} className={className} />
        <span className="absolute inset-0 grid place-items-center rounded-2xl bg-black/45 text-center text-xs font-medium text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
          <span className="grid place-items-center gap-1">
            <ImagePlus size={22} aria-hidden="true" />
            {src ? "Changer la photo" : "Ajouter une photo"}
          </span>
        </span>
        {busy && <span className="absolute inset-0 animate-pulse rounded-2xl bg-white/60" />}
      </button>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn btn-secondary h-8 gap-1 px-2.5 text-xs">
          <ImagePlus size={13} /> {src ? "Changer" : "Ajouter une photo"}
        </button>
        {src && (
          <button type="button" onClick={() => send(null)} disabled={busy} className="btn btn-ghost h-8 gap-1 px-2.5 text-xs text-red-700">
            <Trash2 size={13} /> Retirer
          </button>
        )}
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-brand" : "text-red-700"}`}>{msg.text}</p>}
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {file && (
        <ImageCropper
          file={file}
          aspect={1}
          outputWidth={1000}
          title="Recadrer la photo du médicament"
          onCancel={() => setFile(null)}
          onConfirm={send}
        />
      )}
    </div>
  );
}
