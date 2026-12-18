"use client";

import { PRESCRIPTION_ACCEPT, uploadPrescription } from "@/components/orders/PrescriptionPanel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, Minus, Plus, Store, Truck, X, type LucideIcon } from "lucide-react";
import { REFRESH_EVENT } from "@/components/Header";
import { PaymentChoice } from "@/components/PaymentChoice";
import { DeliveryChoice, loadDeliveryMethods, type DeliveryMethodOption } from "@/components/DeliveryChoice";
import { ProductImage } from "@/components/ProductImage";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Empty, Field, PageTitle, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { detail, formatPrice, orderTotal } from "@/lib/format";
import type { CartItem, Order, Pharmacy } from "@/lib/types";
import { productHref } from "@/lib/links";
import { useSiteInfo } from "@/lib/site";
import { OfflineHint, useOnline } from "@/components/Offline";

export function Cart() {
  return (
    <RequireAuth roles={["client"]}>
      <CartContent />
    </RequireAuth>
  );
}

function CartContent() {
  const [items, setItems] = useState<CartItem[] | null>(null);
  const [shops, setShops] = useState<Record<number, Pharmacy>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // /cart ne renvoie pas la pharmacie de chaque produit : on récupère les noms une fois.
    api<Pharmacy[]>("/shops")
      .then((list) => setShops(Object.fromEntries(list.map((p) => [p.id, p]))))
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
    const map = new Map<string, { name: string; pharmacy?: Pharmacy; items: CartItem[] }>();
    for (const item of items ?? []) {
      const shopId = item.product.shop_id;
      const key = String(shopId ?? "none");
      const pharmacy = shopId ? shops[shopId] : undefined;
      const name = pharmacy?.name || item.product.shop?.name || "Pharmacie";
      if (!map.has(key)) map.set(key, { name, pharmacy, items: [] });
      map.get(key)!.items.push(item);
    }
    return [...map.entries()];
  }, [items, shops]);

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
            <PharmacyGroup key={shopId} name={group.name} pharmacy={group.pharmacy} items={group.items} onQty={setQty} onSent={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function PharmacyGroup({
  name,
  pharmacy,
  items,
  onQty,
  onSent,
}: {
  name: string;
  pharmacy?: Pharmacy;
  items: CartItem[];
  onQty: (item: CartItem, q: number) => void;
  onSent: () => void;
}) {
  const online = useOnline();
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<"purchase" | "delivery">("purchase");
  const site = useSiteInfo();
  const deliveryEnabled = site?.settings.delivery_enabled ?? true;
  const [method, setMethod] = useState<DeliveryMethodOption | null>(null);
  // Frais : ceux du service choisi, sinon le tarif de la plateforme.
  const deliveryFee = method ? method.price : 0;
  const minimum = site?.settings.min_order_amount ?? 0;
  const maxQty = site?.settings.max_quantity_per_item ?? 999;
  const [payment, setPayment] = useState("");
  // Prix configurés par PharmaConnect (Livraisons → Services de livraison) : aucun tarif inventé.
  const [services, setServices] = useState<DeliveryMethodOption[] | null>(null);
  useEffect(() => {
    loadDeliveryMethods().then(setServices, () => setServices([]));
  }, []);
  const cheapest = services?.length ? Math.min(...services.map((m) => m.price)) : null;
  const [customTime, setCustomTime] = useState(false);
  const pickupAddress = [detail(pharmacy?.description ?? null, "Adresse"), detail(pharmacy?.description ?? null, "Quartier")].filter(Boolean).join(", ");
  const slots = useMemo(() => deliverySlots(), []);
  const [prescription, setPrescription] = useState<File | null>(null);
  const needsPrescription = items.some((i) => i.product.prescription_required);
  const [form, setForm] = useState({
    recipient_name: "",
    phone: "",
    city: "Brazzaville",
    neighborhood: "",
    address: "",
    address_details: "",
    delivery_date: deliverySlots()[0].date,
    delivery_time: deliverySlots()[0].time,
    note: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const total = orderTotal(items.map((i) => ({ price: i.product.price, quantity: i.quantity })));
  const [promoInput, setPromoInput] = useState("");
  const [applied, setPromo] = useState<{ code: string; discount: number; total: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  // Panier modifié depuis l'essai du code : la remise est à recalculer.
  const promo = applied && applied.total === total ? applied : null;
  const discount = promo ? Math.min(promo.discount, total) : 0;
  const grandTotal = total - discount + (mode === "delivery" ? deliveryFee : 0);

  async function applyPromo() {
    if (!promoInput.trim()) return;
    setPromoError(null);
    try {
      const r = await api<{ code: string; discount: number }>("/promo-codes/check", "POST", { promo_code: promoInput.trim(), items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })) });
      setPromo({ ...r, total });
    } catch (err) {
      setPromo(null);
      setPromoError(errorMessage(err));
    }
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    const note = form.note.trim();

    const body: Record<string, unknown> = {
      items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      order_type: mode,
      payment_method: payment || null,
      delivery_note: note || null,
      promo_code: promo?.code ?? null,
    };
    if (mode === "purchase" && form.phone.trim()) body.phone = form.phone.trim();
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
        delivery_method_id: method?.id ?? null,
      });
    }

    try {
      const r = await api<{ order: Order }>("/orders", "POST", body);
      // Ordonnance envoyée après la commande ; en cas d'échec, le client la renvoie depuis sa commande.
      if (prescription) await uploadPrescription(r.order.id, prescription).catch(() => undefined);
      onSent();
      router.push(`/commandes/${r.order.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[1fr_420px] lg:gap-8">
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

      <form onSubmit={send} className="panel space-y-6 self-start p-5">
        {/* Étape 1 : comment recevoir la commande */}
        <div data-tour="mode">
        <Step n={1} title="Comment recevoir votre commande ?">
          <div className="grid gap-2.5">
            <ModeCard
              active={mode === "purchase"}
              onClick={() => setMode("purchase")}
              icon={Store}
              title="Je passe la chercher"
              price="Gratuit"
              text={`La pharmacie prépare votre commande et vous prévient quand elle est prête. Vous payez sur place.`}
            />
            {deliveryEnabled && services?.length ? (
              <ModeCard
                active={mode === "delivery"}
                onClick={() => setMode("delivery")}
                icon={Truck}
                title="Je me fais livrer"
                price={cheapest ? `dès ${formatPrice(cheapest)}` : "Gratuit"}
                text="Un livreur vous apporte la commande chez vous. Vous lui donnez un code à 4 chiffres à la remise."
              />
            ) : services === null && deliveryEnabled ? (
              <div className="h-[84px] animate-pulse rounded-xl bg-chip" />
            ) : (
              <p className="flex items-center gap-2 rounded-xl border border-dashed border-line p-3 text-[13px] text-muted">
                <Truck size={16} /> La livraison à domicile n’est pas encore disponible : passez chercher votre commande à la pharmacie.
              </p>
            )}
          </div>
          {mode === "purchase" && (
            <div className="mt-3 flex gap-2.5 rounded-xl bg-brand-soft/60 p-3 text-sm">
              <MapPin size={16} className="mt-0.5 shrink-0 text-brand" />
              <span>
                <span className="font-medium">À retirer chez {name}</span>
                {pickupAddress && <span className="block text-muted">{pickupAddress}</span>}
                {pharmacy && (
                  <Link href={`/pharmacies/${pharmacy.id}`} className="link text-xs">
                    Voir la pharmacie et l’itinéraire
                  </Link>
                )}
              </span>
            </div>
          )}
        </Step>

        </div>

        {mode === "delivery" && (
          <>
            <Step n={2} title="Quel service de livraison ?">
              <DeliveryChoice name={`delivery-${name}`} value={method} onChange={setMethod} />
            </Step>

            <Step n={3} title="Où et quand livrer ?">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Field label="Nom de la personne qui reçoit">
                    <input required value={form.recipient_name} onChange={set("recipient_name")} className="input" autoComplete="name" />
                  </Field>
                </div>
                <div className="col-span-2">
                  <Field label="Téléphone (le livreur vous appellera)">
                    <input required type="tel" value={form.phone} onChange={set("phone")} placeholder="06 000 00 00" className="input" autoComplete="tel" />
                  </Field>
                </div>
                <Field label="Ville">
                  <input required value={form.city} onChange={set("city")} className="input" />
                </Field>
                <Field label="Quartier">
                  <input required value={form.neighborhood} onChange={set("neighborhood")} placeholder="Moungali, Bacongo…" className="input" />
                </Field>
                <div className="col-span-2">
                  <Field label="Adresse">
                    <input required value={form.address} onChange={set("address")} placeholder="N°, rue ou avenue" className="input" />
                  </Field>
                </div>
                <div className="col-span-2">
                  <Field label="Point de repère (facultatif)">
                    <input value={form.address_details} onChange={set("address_details")} placeholder="Près de l’école, portail bleu…" className="input" />
                  </Field>
                </div>
              </div>

              <p className="label mt-4">Quand ?</p>
              <div className="flex flex-wrap gap-2">
                {slots.map((sl) => {
                  const on = !customTime && form.delivery_date === sl.date && form.delivery_time === sl.time;
                  return (
                    <button
                      key={sl.label}
                      type="button"
                      onClick={() => {
                        setCustomTime(false);
                        setForm({ ...form, delivery_date: sl.date, delivery_time: sl.time });
                      }}
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-brand bg-brand text-white" : "border-line hover:border-brand/50"}`}
                    >
                      {sl.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCustomTime(true)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${customTime ? "border-brand bg-brand text-white" : "border-line hover:border-brand/50"}`}
                >
                  Autre jour / heure
                </button>
              </div>
              {customTime && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Field label="Date">
                    <input required type="date" min={today} value={form.delivery_date} onChange={set("delivery_date")} className="input" />
                  </Field>
                  <Field label="Heure">
                    <input required type="time" value={form.delivery_time} onChange={set("delivery_time")} className="input" />
                  </Field>
                </div>
              )}
            </Step>
          </>
        )}

        <div data-tour="payment">
        <Step n={mode === "delivery" ? 4 : 2} title="Comment payer ?">
          <PaymentChoice name={`payment-${name}`} value={payment} onChange={setPayment} mode={mode} />
        </Step>
        </div>

        <div className="space-y-3">
          {mode === "purchase" && (
            <Field label="Téléphone (facultatif, pour être prévenu par SMS)">
              <input type="tel" value={form.phone} onChange={set("phone")} placeholder="06 000 00 00" className="input" autoComplete="tel" />
            </Field>
          )}
          <Field label={needsPrescription ? "Ordonnance (photo ou PDF)" : "Ordonnance (facultatif)"}>
            <input type="file" accept={PRESCRIPTION_ACCEPT} onChange={(e) => setPrescription(e.target.files?.[0] ?? null)} className="input py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-paper file:px-3 file:py-1 file:text-sm" />
          </Field>
          <Field label="Message à la pharmacie (facultatif)">
            <textarea value={form.note} onChange={set("note")} rows={2} className="input" />
          </Field>
        </div>

        {!promo && (
          <div>
            <div className="flex gap-2">
              <input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } }} placeholder="Code promo" maxLength={40} className="input min-w-0 flex-1 uppercase" />
              <button type="button" onClick={applyPromo} disabled={!promoInput.trim()} className="btn btn-ghost">
                Appliquer
              </button>
            </div>
            {promoError && <p className="mt-1 text-xs text-red-700">{promoError}</p>}
          </div>
        )}

        {/* Récapitulatif */}
        <div data-tour="total" className="rounded-xl bg-paper p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Médicaments</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </div>
          {promo && (
            <div className="mt-1 flex justify-between">
              <span className="text-muted">
                Code {promo.code}{" "}
                <button type="button" onClick={() => setPromo(null)} className="underline">
                  retirer
                </button>
              </span>
              <span className="tabular-nums">− {formatPrice(discount)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between">
            <span className="text-muted">{mode === "delivery" ? `Livraison${method ? ` (${method.name})` : ""}` : "Retrait en pharmacie"}</span>
            <span className="tabular-nums">{mode === "delivery" && deliveryFee > 0 ? formatPrice(deliveryFee) : "Gratuit"}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2">
            <span className="font-medium">Total à payer</span>
            <span className="tabular-nums text-lg font-semibold">{formatPrice(grandTotal)}</span>
          </div>
        </div>
        {minimum > 0 && total < minimum && <p className="text-sm text-amber-800">Montant minimum d’une commande : {formatPrice(minimum)}.</p>}

        {error && <Alert>{error}</Alert>}
        <button disabled={sending || !payment || !online} className="btn btn-primary h-11 w-full text-[15px]">
          {sending ? "Envoi…" : mode === "delivery" ? `Commander la livraison · ${formatPrice(grandTotal)}` : `Réserver pour le retrait · ${formatPrice(grandTotal)}`}
        </button>
        <p className="text-center text-xs text-muted">
          {mode === "delivery"
            ? "Vous suivez votre livreur en direct depuis « Mes commandes »."
            : "Rien à payer maintenant : vous réglez à la pharmacie en récupérant votre commande."}
        </p>
        {!online && <OfflineHint>Hors connexion : commander demande Internet, pour vérifier que le stock est toujours disponible. Votre panier reste enregistré.</OfflineHint>}
      </form>
    </section>
  );
}

/** Étape numérotée du formulaire de commande. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2.5 flex items-center gap-2 text-[15px] font-semibold">
        <span className="grid size-6 place-items-center rounded-full bg-brand text-xs text-white">{n}</span>
        {title}
      </p>
      {children}
    </div>
  );
}

/** Grande carte de choix : retrait en pharmacie ou livraison. */
function ModeCard({ active, onClick, icon: Icon, title, price, text }: { active: boolean; onClick: () => void; icon: LucideIcon; title: string; price: string; text: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${active ? "border-brand bg-brand-soft/50 ring-1 ring-brand" : "border-line hover:border-brand/40"}`}
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${active ? "bg-brand text-white" : "bg-lime text-brand"}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="font-medium">{title}</span>
          <span className={`shrink-0 whitespace-nowrap text-sm font-semibold ${price === "Gratuit" ? "text-[#1e7b3a]" : ""}`}>{price}</span>
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted">{text}</span>
      </span>
    </button>
  );
}

/** Créneaux proposés en un clic : dès que possible, puis les prochains moments de la journée. */
function deliverySlots(): { label: string; date: string; time: string }[] {
  const now = new Date();
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = iso(now);
  const tomorrow = iso(new Date(now.getTime() + 86_400_000));
  const soon = new Date(now.getTime() + 60 * 60_000);
  const out: { label: string; date: string; time: string }[] = [];
  // Dans une heure environ, arrondi à la demi-heure suivante.
  const m = soon.getMinutes();
  soon.setMinutes(m === 0 ? 0 : m <= 30 ? 30 : 60, 0, 0);
  if (soon.getHours() >= 7 && soon.getHours() < 21 && iso(soon) === today) {
    out.push({ label: "Dès que possible (~1 h)", date: today, time: `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}` });
  }
  for (const [h, name] of [[12, "Ce midi"], [15, "Cet après-midi"], [18, "Ce soir"]] as const) {
    if (now.getHours() < h - 1) out.push({ label: `${name} (${h} h)`, date: today, time: `${h}:00` });
  }
  out.push({ label: "Demain matin (9 h)", date: tomorrow, time: "09:00" });
  out.push({ label: "Demain soir (18 h)", date: tomorrow, time: "18:00" });
  return out;
}
