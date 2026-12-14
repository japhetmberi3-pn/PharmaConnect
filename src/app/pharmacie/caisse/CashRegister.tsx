"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Ban, Check, FileDown, Lock, Minus, Plus, Printer, ScanBarcode, Trash2, Unlock } from "lucide-react";
import { Alert, Empty, Field, PageTitle, Spinner, StatStrip } from "@/components/ui";
import { Dialog } from "@/components/Dialog";
import { useData } from "@/lib/useData";
import { api, ApiError, errorMessage } from "@/lib/api";
import { CashSession, CashState, DayReport, downloadPdf, openPdf, PosProduct, Sale, SALE_STATUS, today } from "@/lib/cash";
import { formatDate, formatPrice } from "@/lib/format";
import { OfflineHint, useOnline } from "@/components/Offline";

const BASE = "/shop/cash";
type Tab = "sell" | "sales" | "session" | "report";
type Line = { product: PosProduct; quantity: number };

const time = (v: string) => new Date(v).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const qs = (p: Record<string, string>) => new URLSearchParams(Object.entries(p).filter(([, v]) => v !== "")).toString();

const fieldError = (e: unknown, f: string) => (e instanceof ApiError && e.has(f) ? e.errors[f][0] : undefined);
const generalError = (e: unknown) => (e instanceof ApiError && Object.keys(e.errors).length ? null : e ? errorMessage(e) : null);

/** Caisse de ma pharmacie : vente au comptoir, encaissement, reçu, ouverture et fermeture, rapport du jour. */
export function CashRegister() {
  const state = useData<CashState>(BASE);
  const [tab, setTab] = useState<Tab>("sell");
  const [version, setVersion] = useState(0);
  const refresh = () => {
    state.reload();
    setVersion((v) => v + 1);
  };

  if (state.loading && !state.data) return <Spinner />;
  if (state.error || !state.data) return <Alert>{state.error}</Alert>;
  const { session, shop } = state.data;

  return (
    <div>
      <PageTitle title="Caisse" subtitle="Vente au comptoir, encaissement et reçu. Le stock est mis à jour à chaque vente.">
        <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${session ? "bg-lime text-brand" : "bg-chip text-muted"}`}>
          {session ? <Unlock size={16} /> : <Lock size={16} />} {session ? `Caisse ouverte depuis ${time(session.opened_at)}` : "Caisse fermée"}
        </span>
      </PageTitle>

      {!shop.active && <Alert>Votre pharmacie est suspendue : la caisse est indisponible.</Alert>}
      {!session && shop.active && <OpenForm onDone={refresh} />}

      <div className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-white p-1" role="tablist">
        {(
          [
            ["sell", "Vente"],
            ["sales", "Ventes du jour"],
            ["session", "Ma caisse"],
            ["report", "Rapport du jour"],
          ] as [Tab, string][]
        ).map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`h-10 flex-1 cursor-pointer rounded-full px-4 text-sm whitespace-nowrap transition-colors ${tab === v ? "bg-brand font-medium text-white" : "text-muted hover:text-ink"}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === "sell" && (session ? <Pos state={state.data} onSold={refresh} /> : <Empty title="Caisse fermée">Ouvrez la caisse pour enregistrer des ventes.</Empty>)}
      {tab === "sales" && <Sales key={version} onChange={refresh} />}
      {tab === "session" && <SessionTab key={version} session={session} onChange={refresh} />}
      {tab === "report" && <Report key={version} />}
    </div>
  );
}

function OpenForm({ onDone }: { onDone: () => void }) {
  const [float, setFloat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <form
      className="mb-6 flex flex-wrap items-end gap-4 rounded-[20px] bg-white p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api(`${BASE}/open`, "POST", { opening_float: Number(float || 0) });
          onDone();
        } catch (err) {
          setError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Ouvrir la caisse</p>
        <p className="text-sm text-muted">Indiquez les espèces présentes dans le tiroir (fond de caisse).</p>
      </div>
      <div className="w-52">
        <Field label="Fond de caisse (FCFA)">
          <input className="input tabular-nums" inputMode="numeric" value={float} onChange={(e) => setFloat(e.target.value.replace(/\D/g, ""))} placeholder="0" />
        </Field>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        <Unlock size={16} /> Ouvrir la caisse
      </button>
      {error != null && <div className="w-full"><Alert>{fieldError(error, "session") ?? fieldError(error, "shop") ?? errorMessage(error)}</Alert></div>}
    </form>
  );
}

/* ---------- Vente ---------- */

function Pos({ state, onSold }: { state: CashState; onSold: () => void }) {
  const online = useOnline();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [method, setMethod] = useState("cash");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [prescription, setPrescription] = useState({ checked: false, ref: "" });
  const [done, setDone] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);
  const results = useData<PosProduct[]>(`${BASE}/products?${qs({ q: debounced })}`);

  const total = cart.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const needsPrescription = cart.some((l) => l.product.prescription_required);
  const m = state.methods.find((x) => x.value === method);
  const change = method === "cash" && received !== "" ? Number(received) - total : null;

  const add = (p: PosProduct) => {
    setError(null);
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id);
      if (i === -1) return p.stock > 0 ? [...c, { product: p, quantity: 1 }] : c;
      return c.map((l, j) => (j === i ? { ...l, quantity: Math.min(l.quantity + 1, p.stock) } : l));
    });
    setQ("");
    search.current?.focus();
  };
  const setQty = (id: number, qty: number) => setCart((c) => c.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, Math.min(qty || 1, l.product.stock)) } : l)));
  const reset = () => {
    setCart([]);
    setReceived("");
    setReference("");
    setCustomer({ name: "", phone: "" });
    setPrescription({ checked: false, ref: "" });
    setMethod("cash");
    setError(null);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ sale: Sale }>(`${BASE}/sales`, "POST", {
        items: cart.map((l) => ({ product_id: l.product.id, quantity: l.quantity })),
        payment_method: method,
        amount_received: method === "cash" && received !== "" ? Number(received) : undefined,
        payment_reference: reference || undefined,
        customer_name: customer.name || undefined,
        customer_phone: customer.phone || undefined,
        prescription_checked: needsPrescription ? prescription.checked : undefined,
        prescription_ref: needsPrescription ? prescription.ref || undefined : undefined,
      });
      setDone(res.sale);
      reset();
      results.reload();
      onSold();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  // Douchette : code-barres puis « Entrée » → ajout direct.
  const onEnter = () => {
    const list = results.data ?? [];
    const exact = list.find((p) => p.barcode && p.barcode === q.trim());
    if (exact) add(exact);
    else if (list.length === 1) add(list[0]);
  };
  const general = generalError(error) ?? fieldError(error, "items") ?? fieldError(error, "session") ?? fieldError(error, "shop");

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="min-w-0 rounded-[20px] bg-white p-4 sm:p-5">
        <div className="relative">
          <ScanBarcode size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            ref={search}
            autoFocus
            className="input h-12 pl-11"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onEnter())}
            placeholder="Nom, DCI ou code-barres…"
            aria-label="Rechercher un produit"
          />
        </div>
        <div className="mt-4">
          {results.loading && !results.data ? (
            <Spinner rows={3} />
          ) : !results.data?.length ? (
            <Empty title="Aucun produit">{debounced ? "Aucun produit de votre catalogue ne correspond." : "Votre catalogue est vide."}</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {results.data.map((p) => (
                <li key={p.id}>
                  <button type="button" disabled={p.stock <= 0} onClick={() => add(p)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {p.name}
                        {p.prescription_required && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Ordonnance</span>}
                      </p>
                      <p className="truncate text-xs text-muted">
                        <span className={`sm:hidden ${p.stock <= 0 ? "text-red-700" : ""}`}>{p.stock > 0 ? `${p.stock} en stock · ` : "Rupture · "}</span>
                        {[p.dci, p.dosage, p.form].filter(Boolean).join(" · ") || p.barcode || "—"}
                      </p>
                    </div>
                    <span className={`hidden text-sm tabular-nums sm:inline ${p.stock <= 0 ? "text-red-700" : "text-muted"}`}>{p.stock > 0 ? `${p.stock} en stock` : "Rupture"}</span>
                    <span className="shrink-0 text-right font-semibold tabular-nums sm:w-28">{formatPrice(p.price)}</span>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chip text-brand"><Plus size={16} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="min-w-0 rounded-[20px] bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Panier{cart.length > 0 && ` · ${cart.reduce((s, l) => s + l.quantity, 0)} article(s)`}</h2>
          {cart.length > 0 && <button type="button" className="btn btn-ghost h-8" onClick={reset}>Vider</button>}
        </div>
        {cart.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">Touchez un produit ou scannez son code-barres.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {cart.map((l) => (
              <li key={l.product.id} className="flex items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{l.product.name}</p>
                  <p className="text-xs text-muted tabular-nums">{formatPrice(l.product.price)}</p>
                </div>
                <div className="flex shrink-0 items-center rounded-full bg-paper">
                  <button type="button" className="grid size-8 cursor-pointer place-items-center" onClick={() => setQty(l.product.id, l.quantity - 1)} aria-label="Moins"><Minus size={14} /></button>
                  <input className="w-9 bg-transparent text-center text-sm tabular-nums outline-none" inputMode="numeric" value={l.quantity} onChange={(e) => setQty(l.product.id, Number(e.target.value.replace(/\D/g, "")))} aria-label="Quantité" />
                  <button type="button" className="grid size-8 cursor-pointer place-items-center" onClick={() => setQty(l.product.id, l.quantity + 1)} aria-label="Plus"><Plus size={14} /></button>
                </div>
                <span className="w-20 shrink-0 text-right text-sm font-medium tabular-nums sm:w-24">{formatPrice(l.product.price * l.quantity)}</span>
                <button type="button" className="grid size-8 cursor-pointer place-items-center text-muted hover:text-red-700" onClick={() => setCart((c) => c.filter((x) => x.product.id !== l.product.id))} aria-label="Retirer"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="eyebrow">Total</span>
          <span className="text-[28px] font-semibold tracking-tight tabular-nums">{formatPrice(total)}</span>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <span className="label">Paiement</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {state.methods.map((x) => (
                <button key={x.value} type="button" onClick={() => setMethod(x.value)} className={`h-10 cursor-pointer rounded-xl border px-2 text-xs font-medium transition-colors ${method === x.value ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-paper"}`}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
          {method === "cash" ? (
            <div>
              <Field label="Montant reçu (FCFA)" hint="Laissez vide si le client donne le montant exact.">
                <input className="input tabular-nums" inputMode="numeric" value={received} onChange={(e) => setReceived(e.target.value.replace(/\D/g, ""))} placeholder={String(total)} />
              </Field>
              {total > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...new Set([total, Math.ceil(total / 1000) * 1000, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000])].map((v) => (
                    <button key={v} type="button" className="cursor-pointer rounded-full bg-paper px-3 py-1 text-xs tabular-nums hover:bg-chip" onClick={() => setReceived(String(v))}>
                      {formatPrice(v)}
                    </button>
                  ))}
                </div>
              )}
              {change !== null && (
                <p className={`mt-2 text-sm font-semibold ${change < 0 ? "text-red-700" : ""}`}>{change < 0 ? `Il manque ${formatPrice(-change)}` : `Monnaie à rendre : ${formatPrice(change)}`}</p>
              )}
              {fieldError(error, "amount_received") && <p className="mt-1 text-xs text-red-700">{fieldError(error, "amount_received")}</p>}
            </div>
          ) : (
            <div>
              <Field label={`Référence de la transaction${m?.needs_reference ? "" : " (facultatif)"}`}>
                <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} />
              </Field>
              {fieldError(error, "payment_reference") && <p className="mt-1 text-xs text-red-700">{fieldError(error, "payment_reference")}</p>}
            </div>
          )}
          {needsPrescription && (
            <div className="rounded-xl bg-amber-50 p-3">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={prescription.checked} onChange={(e) => setPrescription((p) => ({ ...p, checked: e.target.checked }))} />
                <span>J’ai vérifié l’ordonnance (produit soumis à prescription).</span>
              </label>
              <input className="input mt-2" value={prescription.ref} onChange={(e) => setPrescription((p) => ({ ...p, ref: e.target.value }))} placeholder="Référence de l’ordonnance (facultatif)" maxLength={80} />
              {fieldError(error, "prescription_checked") && <p className="mt-1 text-xs text-red-700">{fieldError(error, "prescription_checked")}</p>}
            </div>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">Client (facultatif)</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input className="input" value={customer.name} onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value }))} placeholder="Nom" maxLength={120} />
              <input className="input" value={customer.phone} onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))} placeholder="Téléphone" maxLength={30} />
            </div>
            {fieldError(error, "customer_phone") && <p className="mt-1 text-xs text-red-700">{fieldError(error, "customer_phone")}</p>}
          </details>
          {general && <Alert>{general}</Alert>}
          <button type="button" className="btn btn-primary h-12 w-full text-base" disabled={!cart.length || busy || !online || (change !== null && change < 0)} onClick={submit}>
            <Check size={18} /> {busy ? "Encaissement…" : `Encaisser ${formatPrice(total)}`}
          </button>
          {!online && <OfflineHint>Hors connexion : la caisse demande Internet, pour que le stock et la comptabilité restent justes.</OfflineHint>}
        </div>
      </div>

      {done && (
        <Dialog title={`Vente ${done.number} enregistrée`} onClose={() => { setDone(null); search.current?.focus(); }}>
          <div className="text-center">
            <p className="text-[32px] font-semibold tracking-tight tabular-nums">{formatPrice(done.total)}</p>
            <p className="text-sm text-muted">{done.payment_label}{done.payment_reference ? ` · réf. ${done.payment_reference}` : ""}</p>
            {done.payment_method === "cash" && done.amount_received !== null && <p className="mt-3 text-lg">Monnaie à rendre : <strong className="tabular-nums">{formatPrice(done.change_given)}</strong></p>}
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => openPdf(`${BASE}/sales/${done.id}/receipt`).catch((e) => alert(errorMessage(e)))}>
              <Printer size={16} /> Imprimer le reçu
            </button>
            <button type="button" className="btn btn-primary" autoFocus onClick={() => { setDone(null); search.current?.focus(); }}>
              Nouvelle vente
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/* ---------- Ventes ---------- */

function Sales({ onChange }: { onChange: () => void }) {
  const [day, setDay] = useState(today());
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const list = useData<{ data: Sale[]; current_page: number; last_page: number; total: number }>(`${BASE}/sales?${qs({ date: day, status, page: String(page) })}`);
  const [open, setOpen] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState<Sale | null>(null);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <input type="date" className="input w-44" value={day} max={today()} onChange={(e) => { setDay(e.target.value || today()); setPage(1); }} aria-label="Jour" />
        <select className="input w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Statut">
          <option value="">Toutes les ventes</option>
          <option value="completed">Payées</option>
          <option value="cancelled">Annulées</option>
        </select>
      </div>
      {list.loading && !list.data ? (
        <Spinner />
      ) : list.error || !list.data ? (
        <Alert>{list.error}</Alert>
      ) : list.data.data.length === 0 ? (
        <Empty title="Aucune vente">Aucune vente au comptoir ce jour-là.</Empty>
      ) : (
        <div className="overflow-hidden rounded-[20px] bg-white">
          <ul className="divide-y divide-line">
            {list.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
                <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => setOpen(s)}>
                  <p className="font-medium tabular-nums">{s.number} <span className="font-normal text-muted">· {time(s.created_at)}</span></p>
                  <p className="text-xs text-muted">{s.items_count} article(s) · {s.payment_label} · {s.seller_name}</p>
                </button>
                <span className={`rounded-full px-2.5 py-0.5 text-xs ${SALE_STATUS[s.status][1]}`}>{SALE_STATUS[s.status][0]}</span>
                <span className="w-28 text-right font-semibold tabular-nums">{formatPrice(s.total)}</span>
                <button type="button" className="btn btn-ghost h-9 px-2" onClick={() => openPdf(`${BASE}/sales/${s.id}/receipt`).catch((e) => alert(errorMessage(e)))} aria-label="Reçu"><Printer size={16} /></button>
                {s.status === "completed" && (
                  <button type="button" className="btn btn-ghost h-9 px-2 text-red-700" onClick={() => setCancelling(s)} aria-label="Annuler la vente"><Ban size={16} /></button>
                )}
              </li>
            ))}
          </ul>
          {list.data.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
              <span className="text-muted">{list.data.total} vente(s)</span>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary h-8" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</button>
                <button type="button" className="btn btn-secondary h-8" disabled={page >= list.data.last_page} onClick={() => setPage(page + 1)}>Suivant</button>
              </div>
            </div>
          )}
        </div>
      )}
      {open && (
        <Dialog title={`Vente ${open.number}`} onClose={() => setOpen(null)}>
          <p className="mb-3 text-sm text-muted">{formatDate(open.created_at, true)} · {open.seller_name}</p>
          <ul className="divide-y divide-line text-sm">
            {(open.items ?? []).map((i, k) => (
              <li key={k} className="flex justify-between gap-3 py-2">
                <span>{i.quantity} × {i.name}</span>
                <span className="tabular-nums">{formatPrice(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
            <p className="flex justify-between font-semibold"><span>Total</span><span className="tabular-nums">{formatPrice(open.total)}</span></p>
            <p className="flex justify-between"><span className="text-muted">Paiement</span><span>{open.payment_label}{open.payment_reference ? ` · ${open.payment_reference}` : ""}</span></p>
            {open.amount_received !== null && <p className="flex justify-between"><span className="text-muted">Reçu / rendu</span><span className="tabular-nums">{formatPrice(open.amount_received)} / {formatPrice(open.change_given)}</span></p>}
            {open.customer_name && <p className="flex justify-between"><span className="text-muted">Client</span><span>{open.customer_name}</span></p>}
            {open.status === "cancelled" && <p className="text-red-700">Annulée le {formatDate(open.cancelled_at, true)} · {open.cancel_reason}</p>}
          </div>
        </Dialog>
      )}
      {cancelling && <CancelDialog sale={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); list.reload(); onChange(); }} />}
    </>
  );
}

function CancelDialog({ sale, onClose, onDone }: { sale: Sale; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <Dialog title={`Annuler la vente ${sale.number}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(`${BASE}/sales/${sale.id}/cancel`, "POST", { reason });
            onDone();
          } catch (err) {
            setError(err);
            setBusy(false);
          }
        }}
      >
        <p className="text-sm text-muted">{formatPrice(sale.total)} sortent des recettes et les produits reviennent en stock. Possible seulement tant que la caisse de cette vente est ouverte.</p>
        <Field label="Motif de l’annulation">
          <input className="input" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
        </Field>
        {error != null && <Alert>{errorMessage(error)}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Retour</button>
          <button type="submit" className="btn btn-danger" disabled={busy || reason.trim().length < 3}>Annuler la vente</button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------- Ma caisse ---------- */

function SessionTab({ session, onChange }: { session: CashSession | null; onChange: () => void }) {
  const [movement, setMovement] = useState<"in" | "out" | null>(null);
  const [closing, setClosing] = useState(false);
  const history = useData<{ data: CashSession[] }>(`${BASE}/sessions`);

  return (
    <div className="space-y-6">
      {session ? (
        <div className="rounded-[20px] bg-white p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Caisse ouverte par {session.opened_by} à {time(session.opened_at)}</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setMovement("in")}><ArrowDownToLine size={16} /> Entrée d’espèces</button>
              <button type="button" className="btn btn-secondary" onClick={() => setMovement("out")}><ArrowUpFromLine size={16} /> Sortie d’espèces</button>
              <button type="button" className="btn btn-primary" onClick={() => setClosing(true)}><Lock size={16} /> Fermer la caisse</button>
            </div>
          </div>
          <SessionSummary session={session} />
        </div>
      ) : (
        <Empty title="Caisse fermée">Ouvrez la caisse avec le formulaire ci-dessus.</Empty>
      )}

      {!!history.data?.data.length && (
        <div className="rounded-[20px] bg-white p-6">
          <h2 className="mb-3 font-semibold">Historique des caisses</h2>
          <ul className="divide-y divide-line text-sm">
            {history.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  {formatDate(s.opened_at, true)}
                  {s.closed_at && <span className="text-muted"> → {time(s.closed_at)}</span>}
                  <span className="block text-xs text-muted">{s.sales_count} vente(s) · {formatPrice(s.sales_total)}</span>
                </span>
                {s.open ? (
                  <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs text-brand">Ouverte</span>
                ) : (
                  <span className={`tabular-nums ${s.difference ? "text-red-700" : "text-emerald-700"}`} title={s.closing_note ?? ""}>
                    {s.difference ? `Écart ${formatPrice(s.difference)}` : "Sans écart"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {movement && <MovementDialog type={movement} onClose={() => setMovement(null)} onDone={() => { setMovement(null); onChange(); }} />}
      {closing && session && <CloseDialog session={session} onClose={() => setClosing(false)} onDone={() => { setClosing(false); onChange(); }} />}
    </div>
  );
}

function SessionSummary({ session: s }: { session: CashSession }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Fond de caisse", formatPrice(s.opening_float)],
          [`Ventes (${s.sales_count})`, formatPrice(s.sales_total)],
          ["Espèces attendues", formatPrice(s.expected_cash)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-paper p-4">
            <p className="text-sm text-muted">{l}</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <ul className="divide-y divide-line text-sm">
          {s.by_method.map((m) => (
            <li key={m.method} className={`flex justify-between py-2 ${m.count ? "" : "text-muted"}`}>
              <span>{m.label} ({m.count})</span>
              <span className="tabular-nums">{formatPrice(m.total)}</span>
            </li>
          ))}
        </ul>
        {s.movements.length === 0 ? (
          <p className="text-sm text-muted">Aucune entrée ni sortie d’espèces.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {s.movements.map((m) => (
              <li key={m.id} className="flex justify-between gap-3 py-2">
                <span>{m.type === "in" ? "Entrée" : "Sortie"} · {m.reason}<span className="block text-xs text-muted">{time(m.created_at)} · {m.actor_name}</span></span>
                <span className={`tabular-nums ${m.type === "out" ? "text-red-700" : ""}`}>{m.type === "out" ? "−" : "+"}{formatPrice(m.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function MovementDialog({ type, onClose, onDone }: { type: "in" | "out"; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <Dialog title={type === "in" ? "Entrée d’espèces" : "Sortie d’espèces"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(`${BASE}/movements`, "POST", { type, amount: Number(amount || 0), reason });
            onDone();
          } catch (err) {
            setError(err);
            setBusy(false);
          }
        }}
      >
        <Field label="Montant (FCFA)">
          <input className="input tabular-nums" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Motif" hint={type === "in" ? "Ex. : appoint de monnaie" : "Ex. : dépôt en banque, achat de fournitures"}>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
        </Field>
        {error != null && <Alert>{errorMessage(error)}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !amount || reason.trim().length < 3}>Enregistrer</button>
        </div>
      </form>
    </Dialog>
  );
}

function CloseDialog({ session, onClose, onDone }: { session: CashSession; onClose: () => void; onDone: () => void }) {
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const diff = counted === "" ? null : Number(counted) - session.expected_cash;

  return (
    <Dialog title="Fermer la caisse" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api(`${BASE}/close`, "POST", { counted_cash: Number(counted), closing_note: note });
            onDone();
          } catch (err) {
            setError(err);
            setBusy(false);
          }
        }}
      >
        <p className="text-sm">Espèces attendues dans le tiroir : <strong className="tabular-nums">{formatPrice(session.expected_cash)}</strong></p>
        <Field label="Espèces comptées (FCFA)">
          <input className="input tabular-nums" inputMode="numeric" autoFocus value={counted} onChange={(e) => setCounted(e.target.value.replace(/\D/g, ""))} />
        </Field>
        {diff !== null && (
          <p className={`text-sm font-medium ${diff === 0 ? "text-emerald-700" : "text-red-700"}`}>
            {diff === 0 ? "Aucun écart." : `Écart : ${diff > 0 ? "+" : "−"}${formatPrice(Math.abs(diff))} (${diff > 0 ? "excédent" : "manque"})`}
          </p>
        )}
        <Field label={`Motif de l’écart${diff ? "" : " (facultatif)"}`}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
        </Field>
        {error != null && <Alert>{errorMessage(error)}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button type="submit" className="btn btn-primary" disabled={busy || counted === ""}><Lock size={16} /> Fermer la caisse</button>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------- Rapport du jour ---------- */

function Report() {
  const [day, setDay] = useState(today());
  const r = useData<DayReport>(`${BASE}/report?${qs({ date: day })}`);
  const [busy, setBusy] = useState(false);
  const max = Math.max(1, ...(r.data?.by_hour ?? []).map((h) => h.total));

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <input type="date" className="input w-44" value={day} max={today()} onChange={(e) => setDay(e.target.value || today())} aria-label="Jour" />
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !r.data}
          onClick={async () => {
            setBusy(true);
            await downloadPdf(`${BASE}/report?${qs({ date: day, format: "pdf" })}`, `rapport-caisse-${day}.pdf`).catch((e) => alert(errorMessage(e)));
            setBusy(false);
          }}
        >
          <FileDown size={16} /> Télécharger le PDF
        </button>
      </div>
      {r.loading && !r.data ? (
        <Spinner />
      ) : r.error || !r.data ? (
        <Alert>{r.error}</Alert>
      ) : (
        <div className="space-y-6">
          <StatStrip
            items={[
              { label: "Chiffre d’affaires", value: formatPrice(r.data.sales_total), hint: `${r.data.sales_count} vente(s)` },
              { label: "Panier moyen", value: formatPrice(r.data.average_basket) },
              { label: "Articles vendus", value: r.data.items_sold },
              { label: "Annulations", value: r.data.cancelled_count, tone: r.data.cancelled_count ? "warn" : "neutral", hint: r.data.cancelled_count ? formatPrice(r.data.cancelled_total) : undefined },
            ]}
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[20px] bg-white p-6">
              <h2 className="mb-3 font-semibold">Par moyen de paiement</h2>
              <ul className="divide-y divide-line text-sm">
                {r.data.by_method.map((m) => (
                  <li key={m.method} className={`flex justify-between py-2 ${m.count ? "" : "text-muted"}`}>
                    <span>{m.label} ({m.count})</span>
                    <span className="tabular-nums">{formatPrice(m.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[20px] bg-white p-6">
              <h2 className="mb-3 font-semibold">Ventes par heure</h2>
              {r.data.by_hour.length === 0 ? (
                <p className="text-sm text-muted">Aucune vente.</p>
              ) : (
                <ul className="space-y-2">
                  {r.data.by_hour.map((h) => (
                    <li key={h.hour} className="grid grid-cols-[44px_1fr_110px] items-center gap-2 text-sm">
                      <span className="text-muted tabular-nums">{String(h.hour).padStart(2, "0")} h</span>
                      <span className="h-3 rounded-full bg-brand" style={{ width: `${Math.max(3, (h.total / max) * 100)}%` }} />
                      <span className="text-right tabular-nums">{formatPrice(h.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="rounded-[20px] bg-white p-6">
            <h2 className="mb-3 font-semibold">Produits les plus vendus</h2>
            {r.data.top_products.length === 0 ? (
              <p className="text-sm text-muted">Aucune vente ce jour-là.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {r.data.top_products.map((p) => (
                  <li key={p.name} className="flex justify-between gap-3 py-2">
                    <span>{p.name} <span className="text-muted">× {p.quantity}</span></span>
                    <span className="tabular-nums">{formatPrice(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Fenêtre modale ---------- */

