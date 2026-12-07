"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { openReceipt } from "@/lib/receipt";

/*
 * Modèle du reçu, affiché AVANT l'impression (comme les fiches d'Eduverse) :
 * l'aperçu vient du même gabarit Blade que le PDF mPDF (GET /orders/{id}/receipt-preview).
 * « Imprimer » ouvre ensuite le PDF mPDF dans un nouvel onglet ; « Télécharger » l'enregistre.
 */

export function Receipt() {
  return (
    <RequireAuth>
      <ReceiptPreview />
    </RequireAuth>
  );
}

function ReceiptPreview() {
  const { id } = useParams<{ id: string }>();
  const [preview, setPreview] = useState<{ html: string; tracking_number: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"print" | "download" | null>(null);

  useEffect(() => {
    api<{ html: string; tracking_number: string | null }>(`/orders/${id}/receipt-preview`)
      .then(setPreview)
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const run = async (kind: "print" | "download") => {
    setBusy(kind);
    setError(null);
    try {
      await openReceipt(id, kind === "download");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-5xl">
      <Link href={`/commandes/${id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} /> Retour à la commande
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">Modèle du reçu</h1>
          <p className="mt-1 text-[15px] text-muted">
            Vérifiez le reçu
            {preview?.tracking_number && (
              <>
                {" "}
                <span className="font-mono font-medium text-ink">{preview.tracking_number}</span>
              </>
            )}{" "}
            avant de l’imprimer.
          </p>
        </div>
        {preview && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run("download")} disabled={busy !== null} className="btn btn-ghost h-10 gap-2">
              <Download size={16} /> {busy === "download" ? "Préparation…" : "Télécharger le PDF"}
            </button>
            <button type="button" onClick={() => run("print")} disabled={busy !== null} className="btn btn-primary h-10 gap-2">
              <Printer size={16} /> {busy === "print" ? "Ouverture…" : "Imprimer"}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-5">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="mt-6">
        {!preview && !error && (
          <div className="grid h-[60vh] place-items-center rounded-[20px] bg-white">
            <Spinner />
          </div>
        )}
        {preview && (
          <iframe
            // Aperçu sans script ni accès à la page (données déjà échappées côté serveur).
            sandbox=""
            srcDoc={preview.html}
            title="Modèle du reçu"
            className="h-[calc(100vh-220px)] min-h-[640px] w-full rounded-[20px] border border-line bg-[#e9eeec]"
          />
        )}
      </div>
    </div>
  );
}
