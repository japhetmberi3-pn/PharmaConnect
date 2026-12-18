import Link from "next/link";
import { Printer } from "lucide-react";
import { formatDate, formatPrice, orderTotal } from "@/lib/format";
import { historyExpiry } from "@/lib/history";
import type { Order } from "@/lib/types";
import { StatusBadge } from "./ui";

const COLS = "sm:grid-cols-[72px_1fr_130px_120px_160px]";

/** Tableau des réservations, chaque ligne ouvre le détail. */
export function OrderTable({ orders, showClient = false, showExpiry = false }: { orders: Order[]; showClient?: boolean; showExpiry?: boolean }) {
  return (
    <div className="panel overflow-hidden">
      <div className="hidden border-b border-line bg-paper/60 sm:flex">
        <div className={`grid flex-1 ${COLS}`}>
          <span className="th">N°</span>
          <span className="th">{showClient ? "Client et produits" : "Produits"}</span>
          <span className="th">Date</span>
          <span className="th text-right">Total</span>
          <span className="th">Statut</span>
        </div>
        <span className="th w-20 text-center">Reçu</span>
      </div>
      <ul className="divide-y divide-line">
        {orders.map((o) => {
          const pharmacies = [...new Set(o.items.map((i) => i.product?.shop?.name).filter(Boolean))].join(", ");
          const expiry = showExpiry ? historyExpiry(o.status, o.updated_at) : null;
          return (
            <li key={o.id} className="flex items-center">
              <Link href={`/commandes/${o.id}`} className={`grid min-w-0 flex-1 gap-1 py-1 text-sm transition-colors hover:bg-paper/70 sm:items-center sm:gap-0 sm:py-0 ${COLS}`}>
                <span className="td font-mono text-muted">#{o.id}</span>
                <span className="td min-w-0">
                  {showClient && o.user && <span className="block font-medium">{o.user.name}</span>}
                  <span className={`block truncate ${showClient ? "text-muted" : ""}`}>
                    {o.items.map((i) => `${i.quantity} × ${i.product?.name ?? "Produit supprimé"}`).join(", ")}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {o.order_type === "delivery" ? "Livraison à domicile" : "Retrait en pharmacie"}
                    {pharmacies && ` · ${pharmacies}`}
                  </span>
                  {(o.prescription || (o.payment_method === "mobile_money" && o.payment_status !== "paid" && o.status === "pending")) && (
                    <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      {o.prescription && (
                        <span className={`rounded-full px-2 py-0.5 ${o.prescription.status === "pending" ? "bg-amber-50 text-amber-800" : o.prescription.status === "accepted" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
                          Ordonnance {o.prescription.status === "pending" ? "à vérifier" : o.prescription.status === "accepted" ? "acceptée" : "refusée"}
                        </span>
                      )}
                      {o.payment_method === "mobile_money" && o.payment_status !== "paid" && o.status === "pending" && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-muted">En attente de paiement</span>}
                    </span>
                  )}
                  {expiry && <span className="block text-xs text-muted">Visible jusqu’au {expiry.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</span>}
                </span>
                <span className="td text-muted">{formatDate(o.created_at)}</span>
                <span className="td tabular-nums sm:text-right">{formatPrice(orderTotal(o.items))}</span>
                <span className="td">
                  <StatusBadge status={o.status} />
                </span>
              </Link>
              <Link
                href={`/commandes/${o.id}/recu`}
                title={`Reçu de la commande ${o.tracking_number ?? `#${o.id}`}`}
                aria-label={`Imprimer le reçu de la commande ${o.tracking_number ?? `#${o.id}`}`}
                className="mx-3 grid size-10 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-brand hover:text-brand sm:mx-5"
              >
                <Printer size={17} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
