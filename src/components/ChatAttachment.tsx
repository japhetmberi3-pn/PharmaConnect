"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, FileText, ImageOff, Loader2 } from "lucide-react";
import { apiBlob } from "@/lib/api";
import { fileSize } from "@/lib/attachments";
import type { ChatAttachment } from "@/lib/types";

export { ACCEPT_DOCUMENTS, ACCEPT_IMAGES, checkAttachment, fileSize } from "@/lib/attachments";

/** Les fichiers sont privés : on les charge avec le jeton de session, une fois par message. */
const cache = new Map<string, Promise<string>>();
function objectUrl(path: string): Promise<string> {
  let p = cache.get(path);
  if (!p) {
    p = apiBlob(path).then((b) => URL.createObjectURL(b));
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

function useObjectUrl(path: string, enabled: boolean) {
  const [state, setState] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    objectUrl(path).then(
      (url) => alive && setState({ url, failed: false }),
      () => alive && setState({ url: null, failed: true }),
    );
    return () => void (alive = false);
  }, [path, enabled]);
  return state;
}

/** Pièce jointe dans une bulle : vignette pour une photo, carte cliquable pour un document. */
export function AttachmentView({ file, mine }: { file: ChatAttachment; mine: boolean }) {
  const { url, failed } = useObjectUrl(file.url, file.is_image);
  const [opening, setOpening] = useState(false);

  async function open() {
    setOpening(true);
    try {
      const u = await objectUrl(file.url);
      const a = document.createElement("a");
      a.href = u;
      if (file.is_image || file.mime === "application/pdf") a.target = "_blank";
      else a.download = file.name;
      a.rel = "noopener";
      a.click();
    } finally {
      setOpening(false);
    }
  }

  if (file.is_image) {
    return (
      <button type="button" onClick={open} title={`Ouvrir ${file.name}`} className="block cursor-zoom-in overflow-hidden rounded-xl">
        {url ? (
          // Image privée chargée en mémoire (blob:) : pas d'optimisation Next possible.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file.name} className="max-h-64 w-full max-w-[260px] object-cover" />
        ) : (
          <span className={`grid h-40 w-[220px] place-items-center ${mine ? "bg-white/10" : "bg-paper"}`}>
            {failed ? <ImageOff size={22} className="opacity-60" /> : <Loader2 size={22} className="animate-spin opacity-60" />}
          </span>
        )}
      </button>
    );
  }

  const Icon = /\.(xlsx?|csv)$/i.test(file.name) ? FileSpreadsheet : FileText;
  return (
    <button
      type="button"
      onClick={open}
      className={`flex w-full max-w-[280px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left ${mine ? "bg-white/10 hover:bg-white/15" : "bg-paper hover:bg-stone-200/70"}`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${mine ? "bg-white/15" : "bg-white"}`}>
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className={`text-xs ${mine ? "text-white/70" : "text-muted"}`}>{fileSize(file.size)}</span>
      </span>
      {opening ? <Loader2 size={16} className="shrink-0 animate-spin" /> : <Download size={16} className="shrink-0 opacity-70" />}
    </button>
  );
}
