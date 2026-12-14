"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { REFRESH_EVENT } from "@/components/Header";
import { PaymentChoice } from "@/components/PaymentChoice";
import { ProductImage } from "@/components/ProductImage";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, Field, PageTitle, Segmented, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, orderTotal } from "@/lib/format";
import type { CartItem, Order, Pharmacy } from "@/lib/types";
import { productHref } from "@/lib/links";
import { useSiteInfo } from "@/lib/site";

export function Cart() {
  return (
    <RequireAuth roles={["client"]}>
      <CartContent />
    </RequireAuth>
  );
}

function CartContent() {
  const [items, setItems] = useState<CartItem[] | null>(null);
  const [shopNames, setShopNames] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // /cart ne renvoie pas la pharmacie de chaque produit : on récupère les noms une fois.
    api<Pharmacy[]>("/shops")
      .then((list) => setShopNames(Object.fromEntries(list.map((p) => [p.id, p.name]))))
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    api<{ items: CartItem[] }>("/cart")
      .then((r) => setItems(r.items))
      .catch((e) => setError(errorMessage(e)));
    window.dispatchEvent(new Event(REFRESH_EVENT));
  }, []);

  useEffect(load, [load]);

  // Une demande de réservation = une pharmacie.
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; items: CartItem[] }>();
    for (const item of items ?? []) {
      const shopId = item.product.shop_id;
      const key = String(shopId ?? "none");
      const name = (shopId && shopNames[shopId]) || item.product.shop?.name || "Pharmacie";
      if (!map.has(key)) map.set(key, { name, items: [] });
      map.get(key)!.items.push(item);
    }
    return [...map.entries()];
  }, [items, shopNames]);

  async function setQty(item: CartItem, quantity: number) {
    try {
      if (quantity < 1) await api(`/cart/items/${item.id}`, "DELETE");
      else await api(`/cart/items/${item.id}`, "PATCH", { quantity });
      load();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  if (!items && !error) return <Spinner />;

  return (
    <div>
      <PageTitle title="Mon panier" />
      {error && (
        <div className="mb-6">
          <Alert>{error}</Alert>
        </div>
      )}
      {items && items.length === 0 ? (
        <Empty title="Votre panier est vide">
          <Link href="/recherche" className="link">
            Rechercher un médicament
          </Link>
        </Empty>
      ) : (
        <div className="space-y-12">
          {groups.map(([shopId, group]) => (
            <PharmacyGroup key={shopId} name={group.name} items={group.items} onQty={setQty} onSent={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function PharmacyGroup({
  name,
  items,
  onQty,
  onSent,
}: {
  name: string;
  items: CartItem[];
  onQty: (item: CartItem, q: number) => void;
  onSent: () => void;
}) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<"purchase" | "delivery">("purchase");
  const site = useSiteInfo();
  const deliveryEnabled = site?.settings.delivery_enabled ?? true;
  const deliveryFee = Number(site?.settings.delivery_fee ?? 0);
  const minimum = site?.settings.min_order_amount ?? 0;
  const maxQty = site?.settings.max_quantity_per_item ?? 999;
  const [payment, setPayment] = useState("");
  const [prescription, setPrescription] = useState(false);
  const [form, setForm] = useState({
    recipient_name: "",
    phone: "",
    city: "Brazzaville",
    neighborhood: "",
    address: "",
    address_details: "",
    delivery_date: today,
    delivery_time: "",
    note: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const total = orderTotal(items.map((i) => ({ price: i.product.price, quantity: i.quantity })));
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    // Le backend n'a pas encore de champ pour l'ordonnance : elle est signalée dans la note.
    const note = [
      prescription ? "Ordonnance : le client la présentera au pharmacien." : null,
      form.note || null,
    ]
      .filter(Boolean)
      .join("\n");

    const body: Record<string, unknown> = {
      items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      order_type: mode,
      payment_method: payment || null,
      delivery_note: note || null,
    };
    if (mode === "delivery") {
      Object.assign(body, {
        recipient_name: form.recipient_name,
        phone: form.phone,
        city: form.city,
        neighborhood: form.neighborhood,
        address: form.address,
        address_details: form.address_details || null,
        delivery_date: form.delivery_date,
        delivery_time: form.delivery_time,
      });
    }

    try {
      const r = await api<{ order: Order }>("/orders", "POST", body);
      onSent();
      router.push(`/commandes/${r.order.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
      <div>
        <p className="eyebrow mb-3">{name}</p>
        <div className="panel">
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 px-5 py-4">
                <ProductImage src={i.product.image_url} alt="" className="size-12 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link href={productHref(i.product)} className="font-medium hover:underline">
                    {i.product.name}
                  </Link>
                  <p className="mt-0.5 tabular-nums text-xs text-muted">{formatPrice(i.product.price)} l&apos;unité</p>
                </div>
                <div className="flex items-center rounded-md border border-line">
                  <button onClick={() => onQty(i, i.quantity - 1)} className="grid size-8 cursor-pointer place-items-center text-muted hover:text-ink" aria-label="Diminuer">
                    <Minus size={14} />
                  </button>
                  <span className="w-7 text-center tabular-nums text-sm">{i.quantity}</span>
                  <button
                    onClick={() => onQty(i, i.quantity + 1)}
                    disabled={i.quantity >= Math.min(i.product.stock, maxQty)}
                    className="grid size-8 cursor-pointer place-items-center text-muted hover:text-ink disabled:opacity-30"
                    aria-label="Augmenter"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <span className="hidden w-32 text-right tabular-nums text-sm sm:block">{formatPrice(Number(i.product.price) * i.quantity)}</span>
                <button onClick={() => onQty(i, 0)} className="cursor-pointer text-muted hover:text-red-700" aria-label="Retirer">
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t border-line px-5 py-4">
            <span className="text-sm text-muted">Total</span>
            <span className="tabular-nums text-lg font-medium">{formatPrice(total)}</span>
          </div>
        </div>
      </div>

      <form onSubmit={send} className="panel space-y-5 self-start p-5">
        {deliveryEnabled ? (
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "purchase", label: "Retrait" },
              { value: "delivery", label: "Livraison" },
            ]}
          />
        ) : (
          <p className="text-sm text-muted">Retrait en pharmacie (la livraison n’est pas proposée pour le moment).</p>
        )}
        {minimum > 0 && total < minimum && <p className="text-sm text-amber-800">Montant minimum d’une commande : {formatPrice(minimum)}.</p>}

        {mode === "delivery" && (
          <p className="text-sm text-muted">
            {deliveryFee > 0 ? (
              <>
                Frais de livraison : <span className="font-medium text-ink">{formatPrice(deliveryFee)}</span>, soit{" "}
                <span className="font-medium text-ink">{formatPrice(total + deliveryFee)}</span> au total. Un livreur vous apporte la
                commande ; vous lui donnez le code à 4 chiffres affiché dans votre commande.
              </>
            ) : (
              <>Livraison gratuite. Vous donnerez au livreur le code à 4 chiffres affiché dans votre commande.</>
            )}
          </p>
        )}

        {mode === "delivery" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Field label="Destinataire">
                <input required value={form.recipient_name} onChange={set("recipient_name")} className="input" />
              </Field>
            </div>
            <div className="col-span-2">
              <Field label="Téléphone">
                <input required type="tel" value={form.phone} onChange={set("phone")} placeholder="06 000 00 00" className="input" />
              </Field>
            </div>
            <Field label="Ville">
              <input required value={form.city} onChange={set("city")} className="input" />
            </Field>
            <Field label="Quartier">
              <input required value={form.neighborhood} onChange={set("neighborhood")} className="input" />
            </Field>
            <div className="col-span-2">
              <Field label="Adresse">
                <input required value={form.address} onChange={set("address")} className="input" />
              </Field>
            </div>
            <div className="col-span-2">
              <Field label="Point de repère">
                <input value={form.address_details} onChange={set("address_details")} placeholder="Facultatif" className="input" />
              </Field>
            </div>
            <Field label="Date">
              <input required type="date" min={today} value={form.delivery_date} onChange={set("delivery_date")} className="input" />
            </Field>
            <Field label="Heure">
              <input required type="time" value={form.delivery_time} onChange={set("delivery_time")} className="input" />
            </Field>
          </div>
        )}

        <PaymentChoice name={`payment-${name}`} value={payment} onChange={setPayment} />

        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input type="checkbox" checked={prescription} onChange={(e) => setPrescription(e.target.checked)} className="mt-0.5 accent-brand" />
          <span>J&apos;ai une ordonnance</span>
        </label>

        <Field label="Message à la pharmacie">
          <textarea value={form.note} onChange={set("note")} rows={2} placeholder="Facultatif" className="input" />
        </Field>

        {error && <Alert>{error}</Alert>}
        <button disabled={sending || !payment} className="btn btn-primary h-10 w-full">
          {sending ? "Envoi…" : "Envoyer la demande"}
        </button>
      </form>
    </section>
  );
}
