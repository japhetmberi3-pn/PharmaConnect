"use client";

import { PAYMENT_LABELS, PAYMENT_STATUS } from "@/components/PaymentChoice";
import Link from "next/link";
import { Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { ProductImage } from "@/components/ProductImage";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Spinner, StatusBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, isPharmacist, orderTotal, STATUS_LABEL } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { productHref } from "@/lib/links";
import { DeliveryTracker } from "@/components/orders/DeliveryTracker";
import { MobileMoneyPay } from "@/components/orders/MobileMoneyPay";
import { PrescriptionPanel } from "@/components/orders/PrescriptionPanel";

const FLOW: OrderStatus[] = ["pending", "confirmed", "preparing", "shipped", "delivered"];

/** Action suivante proposée au pharmacien selon le statut courant. */
const NEXT_ACTION: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "confirmed", label: "Confirmer la disponibilité" },
  confirmed: { status: "preparing", label: "Passer en préparation" },
  preparing: { status: "shipped", label: "Signaler que c'est prêt" },
  shipped: { status: "delivered", label: "Marquer comme remise" },
};

export function OrderDetail() {
  return (
    <RequireAuth>
      <Detail />
    </RequireAuth>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Order>(`/orders/${id}`).then(setOrder).catch((e) => setError(errorMessage(e)));
  }, [id]);

  async function changeStatus(status: OrderStatus) {
    if (status === "cancelled" && !confirm("Refuser ou annuler cette commande ?")) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ order: Order }>(`/orders/${id}/status`, "PATCH", { status });
      setOrder(r.order);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) return <Alert>{error}</Alert>;
  if (!order) return <Spinner />;

  const canManage = isPharmacist(user?.role) || user?.role === "admin";
  const next = NEXT_ACTION[order.status];
  const step = FLOW.indexOf(order.status);
  const open = order.status !== "delivered" && order.status !== "cancelled";
  const back = isPharmacist(user?.role)
    ? { href: "/pharmacie/commandes", label: "Demandes" }
    : user?.role === "admin"
      ? { href: "/admin", label: "Administration" }
      : { href: "/commandes", label: "Mes commandes" };
  const pharmacies = [...new Set(order.items.map((i) => i.product?.shop?.name).filter(Boolean))].join(", ");

  return (
    <div className="max-w-5xl">
      <Link href={back.href} className="text-sm text-muted hover:text-ink">
        ← {back.label}
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[26px] font-semibold tracking-tight">
          Commande <span className="font-mono text-muted">#{order.id}</span>
        </h1>
        <StatusBadge status={order.status} />
        <Link href={`/commandes/${order.id}/recu`} className="btn btn-ghost ml-auto h-10 gap-2 text-sm">
          <Printer size={16} /> Imprimer le reçu
        </Link>
      </div>
      <p className="mt-1.5 text-[15px] text-muted">
        {order.tracking_number && (
          <>
            N° de suivi <span className="font-mono font-medium text-ink">{order.tracking_number}</span> ·{" "}
          </>
        )}
        {formatDate(order.created_at, true)} · {order.order_type === "delivery" ? "Livraison à domicile" : "Retrait en pharmacie"}
        {pharmacies && ` · ${pharmacies}`}
      </p>

      {/* Avancement */}
      {order.status !== "cancelled" ? (
        <ol className="mt-8 grid grid-cols-5 gap-2">
          {FLOW.map((s, i) => (
            <li key={s} className={`border-t-2 pt-2.5 text-xs sm:text-sm ${i <= step ? "border-brand text-ink" : "border-line text-muted"} ${i === step ? "font-medium" : ""}`}>
              {STATUS_LABEL[s]}
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-8 border-t-2 border-stone-300 pt-2.5 text-sm text-muted">Annulée</div>
      )}

      <DeliveryTracker order={order} isOwner={order.user_id === user?.id} />

      {error && (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {canManage && open && (
        <div className="panel mt-6 flex flex-wrap items-center justify-end gap-3 p-4">
          <button disabled={busy} onClick={() => changeStatus("cancelled")} className="btn btn-danger">
            {order.status === "pending" ? "Refuser" : "Annuler"}
          </button>
          {order.awaiting_payment ? (
            <span className="text-sm text-muted">En attente du paiement Mobile Money du client : confirmation possible une fois payé.</span>
          ) : (
            next && (
              <button disabled={busy} onClick={() => changeStatus(next.status)} className="btn btn-primary">
                {next.label}
              </button>
            )
          )}
        </div>
      )}

      {order.user_id === user?.id && order.payment_method === "mobile_money" && order.payment_status !== "paid" && order.status !== "cancelled" && (
        <MobileMoneyPay orderId={order.id} phone={order.phone} onPaid={() => setOrder((o) => (o ? { ...o, payment_status: "paid", awaiting_payment: false } : o))} />
      )}

      <PrescriptionPanel
        orderId={order.id}
        info={order.prescription_info ?? null}
        isOwner={order.user_id === user?.id}
        canReview={canManage}
        open={open}
        required={order.items.some((i) => i.product?.prescription_required)}
        onChange={(p) => setOrder((o) => (o ? { ...o, prescription_info: p } : o))}
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="panel self-start overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-paper/60">
              <tr>
                <th className="th">Produit</th>
                <th className="th text-right">Qté</th>
                <th className="th text-right">Prix unitaire</th>
                <th className="th text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <ProductImage src={i.product?.image_url} alt="" className="size-10 rounded-lg" />
                      {i.product ? (
                        <Link href={productHref(i.product)} className="hover:underline">
                          {i.product.name}
                        </Link>
                      ) : (
                        <span className="text-muted">Produit supprimé</span>
                      )}
                    </div>
                  </td>
                  <td className="td text-right tabular-nums">{i.quantity}</td>
                  <td className="td text-right tabular-nums text-muted">{formatPrice(i.price)}</td>
                  <td className="td text-right tabular-nums">{formatPrice(Number(i.price) * i.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-line">
              {Number(order.discount ?? 0) > 0 && (
                <tr>
                  <td colSpan={3} className="td text-muted">
                    Code promo {order.promo_code}
                  </td>
                  <td className="td text-right tabular-nums text-muted">− {formatPrice(Number(order.discount))}</td>
                </tr>
              )}
              <tr>
                <td colSpan={3} className="td text-muted">
                  Total
                </td>
                <td className="td text-right tabular-nums font-medium">{formatPrice(Math.max(0, orderTotal(order.items) - Number(order.discount ?? 0)))}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <aside className="panel self-start text-sm">
          <dl className="divide-y divide-line">
            {canManage && order.user && (
              <Info label="Client">
                {order.user.name}
                <span className="block text-muted">{order.user.email}</span>
              </Info>
            )}
            {order.order_type === "delivery" && (
              <>
                <Info label="Destinataire">
                  {order.recipient_name}
                  <span className="block tabular-nums text-muted">{order.phone}</span>
                </Info>
                <Info label="Adresse">
                  {order.address}, {order.neighborhood}, {order.city}
                  {order.address_details && <span className="block text-muted">{order.address_details}</span>}
                </Info>
                <Info label="Créneau">
                  {formatDate(order.delivery_date)} à {order.delivery_time?.slice(0, 5)}
                </Info>
              </>
            )}
            {order.payment_method && (
              <Info label="Paiement">
                {PAYMENT_LABELS[order.payment_method] ?? order.payment_method}
                {order.payment_status && (
                  <span className={`block ${order.payment_status === "paid" ? "text-[#1e7b3a]" : "text-muted"}`}>
                    {order.payment_method === "mobile_money" && order.payment_status === "pending" ? "En attente de paiement" : (PAYMENT_STATUS[order.payment_status] ?? order.payment_status)}
                    {order.payment_status === "paid" && order.paid_at && ` le ${formatDate(order.paid_at)}`}
                  </span>
                )}
              </Info>
            )}
            {order.delivery_note && (
              <Info label="Informations">
                <span className="whitespace-pre-line">{order.delivery_note}</span>
              </Info>
            )}
          </dl>
        </aside>
      </div>
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
