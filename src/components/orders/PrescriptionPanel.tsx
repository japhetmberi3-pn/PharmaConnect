"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Alert } from "@/components/ui";
import { api, apiBlob, errorMessage } from "@/lib/api";
import type { PrescriptionInfo } from "@/lib/types";

export const PRESCRIPTION_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

/** Envoie la photo de l'ordonnance d'une commande. */
export async function uploadPrescription(orderId: number, file: File): Promise<PrescriptionInfo> {
  const form = new FormData();
  form.append("file", file);
  const r = await api<{ prescription: PrescriptionInfo }>(`/orders/${orderId}/prescription`, "POST", form);
  return r.prescription;
}

const LABEL: Record<PrescriptionInfo["status"], string> = { pending: "En attente de vérification", accepted: "Acceptée", rejected: "Refusée" };
const TONE: Record<PrescriptionInfo["status"], string> = { pending: "bg-amber-50 text-amber-800", accepted: "bg-emerald-50 text-emerald-800", rejected: "bg-red-50 text-red-700" };

/** Ordonnance d'une commande : le client l'envoie, la pharmacie l'ouvre et la vérifie. */
export function PrescriptionPanel({ orderId, info, isOwner, canReview, open, required = false, onChange }: { orderId: number; info: PrescriptionInfo | null; isOwner: boolean; canReview: boolean; open: boolean; required?: boolean; onChange: (p: PrescriptionInfo) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");

  if (!info && !(isOwner && open) && !(canReview && required)) return null;

  async function run(fn: () => Promise<PrescriptionInfo>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await fn());
      setRefusing(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function view() {
    setError(null);
    try {
      const url = URL.createObjectURL(await apiBlob(`/orders/${orderId}/prescription`));
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const review = (status: "accepted" | "rejected") => run(() => api<{ prescription: PrescriptionInfo }>(`/orders/${orderId}/prescription`, "PATCH", { status, reason: reason || null }).then((r) => r.prescription));
  const canUpload = isOwner && open && info?.status !== "accepted";

  return (
    <section className="panel mt-6 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <FileText size={18} className="text-muted" />
        <span className="font-medium">Ordonnance</span>
        {info ? <span className={`rounded-full px-2.5 py-0.5 text-xs ${TONE[info.status]}`}>{LABEL[info.status]}</span> : required && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800">{isOwner ? "Demandée pour ces médicaments" : "Aucune ordonnance jointe"}</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          {info?.available && (
            <button type="button" onClick={view} className="btn btn-ghost h-9 text-sm">
              Voir
            </button>
          )}
          {canUpload && (
            <label className={`btn h-9 cursor-pointer text-sm ${info ? "btn-ghost" : "btn-primary"}`}>
              {info ? "Envoyer une autre photo" : "Joindre l’ordonnance"}
              <input type="file" accept={PRESCRIPTION_ACCEPT} className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(() => uploadPrescription(orderId, f)); }} />
            </label>
          )}
          {canReview && info?.available && info.status !== "accepted" && open && !refusing && (
            <>
              <button type="button" disabled={busy} onClick={() => setRefusing(true)} className="btn btn-danger h-9 text-sm">
                Refuser
              </button>
              <button type="button" disabled={busy} onClick={() => review("accepted")} className="btn btn-primary h-9 text-sm">
                Accepter
              </button>
            </>
          )}
        </div>
      </div>
      {info?.status === "rejected" && info.rejection_reason && <p className="mt-2 text-muted">Motif : {info.rejection_reason}</p>}
      {info && !info.available && <p className="mt-2 text-muted">Fichier effacé après le délai de conservation.</p>}
      {refusing && (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); review("rejected"); }}>
          <input className="input min-w-0 flex-1" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif (illisible, périmée…)" maxLength={500} required minLength={3} autoFocus />
          <button type="button" onClick={() => setRefusing(false)} className="btn btn-ghost">Annuler</button>
          <button disabled={busy} className="btn btn-danger">Refuser</button>
        </form>
      )}
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    </section>
  );
}
