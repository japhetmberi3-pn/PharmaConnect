"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Smartphone } from "lucide-react";
import { Alert } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";

type Payment = { id: number; operator: "mtn" | "airtel"; amount: number; status: "pending" | "success" | "failed" | "expired"; failure_reason: string | null; phone: string; expires_at: string };
type State = { payment: Payment | null; order: { payment_status: string }; amount: number; test: boolean; cancel_at: string | null };

const OPERATORS = [
  ["mtn", "MTN MoMo"],
  ["airtel", "Airtel Money"],
] as const;

/** Paiement Mobile Money d'une commande : numéro, puis validation sur le téléphone (état relu toutes les 3 s). */
export function MobileMoneyPay({ orderId, phone, onPaid }: { orderId: number; phone: string | null; onPaid: () => void }) {
  const [state, setState] = useState<State | null>(null);
  const [operator, setOperator] = useState<"mtn" | "airtel">("mtn");
  const [number, setNumber] = useState(phone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<State>(`/orders/${orderId}/payment`).then(setState, (e) => setError(errorMessage(e))), [orderId]);
  useEffect(() => {
    void load();
  }, [load]);

  const waiting = state?.payment?.status === "pending";
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void load(), 3000);
    return () => clearInterval(t);
  }, [waiting, load]);

  const paid = state?.order.payment_status === "paid";
  useEffect(() => {
    if (paid) onPaid();
  }, [paid, onPaid]);

  if (!state) return null;
  if (paid) {
    return (
      <div className="panel mt-6 flex items-center gap-3 p-4 text-sm">
        <CheckCircle2 className="text-[#1e7b3a]" size={22} />
        <span>Paiement reçu. Merci !</span>
      </div>
    );
  }

  const last = state.payment;
  async function simulate(accepted: boolean) {
    setBusy(true);
    try {
      await api(`/orders/${orderId}/payment/simulate`, "POST", { accepted });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      void load();
    }
  }
  return (
    <section className="panel mt-6 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lime text-brand">
          <Smartphone size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-medium">Payer {formatPrice(state.amount)} par Mobile Money</h2>
          {state.cancel_at && (
            <p className="mt-0.5 text-xs text-muted">
              La pharmacie prépare la commande une fois le paiement reçu. Sans paiement avant {new Date(state.cancel_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}, elle est annulée.
            </p>
          )}
          {waiting ? (
            <p className="mt-1 text-sm text-muted">
              Une demande a été envoyée au {last?.phone}. Validez le paiement sur votre téléphone avec votre code secret.
              <span className="mt-2 flex items-center gap-2 text-ink/80">
                <span className="size-2 animate-pulse rounded-full bg-brand" /> En attente de votre validation…
              </span>
              {state.test && (
                <span className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-3">
                  <span className="text-xs text-muted">Mode test (aucun vrai paiement) :</span>
                  <button type="button" disabled={busy} onClick={() => simulate(true)} className="btn btn-primary h-8 text-xs">
                    Simuler la validation
                  </button>
                  <button type="button" disabled={busy} onClick={() => simulate(false)} className="btn btn-secondary h-8 text-xs">
                    Simuler un refus
                  </button>
                </span>
              )}
            </p>
          ) : (
            <form
              className="mt-3 space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError(null);
                try {
                  await api(`/orders/${orderId}/pay`, "POST", { operator, phone: number });
                } catch (err) {
                  setError(errorMessage(err));
                } finally {
                  setBusy(false);
                  void load();
                }
              }}
            >
              {last && last.status !== "success" && (
                <Alert>{last.status === "expired" ? "Le paiement n’a pas été validé à temps. Vous pouvez réessayer." : (last.failure_reason ?? "Le paiement a échoué.")}</Alert>
              )}
              {error && error !== last?.failure_reason && <Alert>{error}</Alert>}
              <div className="flex gap-2" role="radiogroup" aria-label="Opérateur">
                {OPERATORS.map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={operator === code}
                    onClick={() => setOperator(code)}
                    className={`btn h-10 flex-1 ${operator === code ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "btn-secondary"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="block text-sm">
                <span className="text-muted">Numéro à débiter</span>
                <input className="input mt-1" inputMode="tel" autoComplete="tel" placeholder="06 123 45 67" value={number} onChange={(e) => setNumber(e.target.value)} required />
              </label>
              <button className="btn btn-primary h-11 w-full" disabled={busy}>
                {busy ? "Envoi…" : `Payer ${formatPrice(state.amount)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
