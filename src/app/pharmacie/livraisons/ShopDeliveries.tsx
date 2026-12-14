"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Banknote, Bike, Check, MapPin, Navigation, Pencil, Phone, Plus, Printer, Send, Smartphone, Trash2, TriangleAlert, Truck, UserPlus, Wallet } from "lucide-react";
import { Dialog } from "@/components/Dialog";
import { Alert, Empty, Field, PageTitle, Segmented, Spinner, StatStrip } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";

type DStatus = "to_assign" | "assigned" | "on_the_way" | "delivered" | "failed";
type Vehicle = "moto" | "voiture" | "velo" | "pied" | "tricycle";
type Kind = "person" | "company";
type CourierLite = { id: number; name: string; phone: string; vehicle: Vehicle | null; shop_id: number | null };
type Courier = CourierLite & {
  kind: Kind;
  contact_name: string | null;
  plate_number: string | null;
  id_number: string | null;
  zone: string | null;
  fee_per_delivery: number | null;
  notes: string | null;
  active: boolean;
  own: boolean;
  ongoing: number;
  delivered: number;
  failed: number;
  delivered_month: number;
  cash_to_remit: number;
  cash_count: number;
  due_month: number | null;
  has_access: boolean;
  access_blocked: boolean;
  last_seen_at: string | null;
};
type Row = {
  id: number;
  tracking_number: string | null;
  status: string;
  delivery_status: DStatus;
  client: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  address: string | null;
  address_details: string | null;
  latitude: number | null;
  longitude: number | null;
  delivery_date: string | null;
  delivery_time: string | null;
  delivery_note: string | null;
  payment_method: string | null;
  payment_status: string | null;
  amount: number;
  delivery_fee: number;
  delivery_method?: string | null;
  items_count: number;
  courier: CourierLite | null;
  delivered_at: string | null;
  failed_reason: string | null;
  attempts: number;
};
type List = {
  data: Row[];
  current_page: number;
  last_page: number;
  total: number;
  counts: { to_assign: number; failed: number; ongoing: number; delivered_today: number };
  couriers: CourierLite[];
};

const STATUS: Record<DStatus, [string, string]> = {
  to_assign: ["À organiser", "bg-[#fbf2b8] text-[#7a5a00]"],
  assigned: ["Livreur choisi", "bg-sky-50 text-sky-700"],
  on_the_way: ["En route", "bg-lime text-brand"],
  delivered: ["Livrée", "bg-[#e2f3e5] text-[#1e7b3a]"],
  failed: ["Manquée", "bg-[#fde2e2] text-[#c4262c]"],
};
const VEHICLES: Record<Vehicle, string> = { moto: "Moto", voiture: "Voiture", velo: "Vélo", pied: "À pied", tricycle: "Tricycle" };
const KINDS: Record<Kind, string> = { person: "Livreur indépendant", company: "Société de livraison" };
const READY = ["confirmed", "preparing", "shipped"];
const tel = (p: string) => `tel:${p.replace(/\s/g, "")}`;

/** Livraisons à domicile et transporteurs de ma pharmacie. */
export function ShopDeliveries() {
  const params = useSearchParams();
  const [view, setView] = useState<"orders" | "couriers">(params.get("vue") === "transporteurs" ? "couriers" : "orders");
  return (
    <div>
      <PageTitle
        title="Livraisons"
        subtitle="Choisissez un transporteur, signalez son départ, puis confirmez la remise avec le code à 4 chiffres du client."
      />
      <div className="mb-6 max-w-md">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "orders", label: "Commandes à livrer" },
            { value: "couriers", label: "Transporteurs" },
          ]}
        />
      </div>
      {view === "orders" ? <Orders /> : <Couriers />}
    </div>
  );
}

function Orders() {
  const [tab, setTab] = useState<"todo" | "ongoing" | "done" | "all">("todo");
  const [data, setData] = useState<List | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<{ kind: "assign" | "deliver" | "fail"; row: Row } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => {
    api<List>(`/shop/deliveries?tab=${tab}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [tab]);
  useEffect(load, [load]);

  const done = (message?: string) => {
    setAction(null);
    if (message) setFlash(message);
    load();
  };

  async function depart(r: Row) {
    try {
      const res = await api<{ message: string }>(`/shop/deliveries/${r.id}/depart`, "POST", {});
      done(res.message);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const c = data?.counts;
  return (
    <>
      <StatStrip
        items={[
          { label: "À organiser", value: c?.to_assign ?? "—", icon: UserPlus, tone: "warn" },
          { label: "Manquées", value: c?.failed ?? "—", icon: TriangleAlert, tone: "bad", hint: "à repasser" },
          { label: "En cours", value: c?.ongoing ?? "—", icon: Truck },
          { label: "Livrées aujourd’hui", value: c?.delivered_today ?? "—", icon: Check, tone: "good" },
        ]}
      />
      <div className="mt-8 mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["todo", "À traiter"],
            ["ongoing", "En cours"],
            ["done", "Terminées"],
            ["all", "Toutes"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm ${tab === k ? "bg-brand text-white" : "bg-white text-ink/70 hover:text-ink"}`}>
            {l}
          </button>
        ))}
      </div>
      {flash && (
        <div className="mb-4">
          <Alert tone="success">{flash}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {!data ? (
        <Spinner />
      ) : !data.data.length ? (
        <Empty title={tab === "todo" ? "Aucune livraison à organiser" : "Aucune livraison"}>Les commandes « Livraison à domicile » de vos clients apparaissent ici.</Empty>
      ) : (
        <div className="grid gap-3">
          {data.data.map((r) => (
            <article key={r.id} className="grid gap-4 rounded-[20px] bg-white p-5 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`pill ${STATUS[r.delivery_status][1]}`}>{STATUS[r.delivery_status][0]}</span>
                  <span className="font-mono text-xs text-muted">{r.tracking_number ?? `#${r.id}`}</span>
                  <span className="text-xs text-muted">
                    {r.delivery_method ? `${r.delivery_method} · ` : ""}{r.items_count} article{r.items_count > 1 ? "s" : ""} · {formatPrice(r.amount + r.delivery_fee)}
                    {r.payment_method === "cash_on_delivery" && r.payment_status !== "paid" && " · à encaisser"}
                  </span>
                </div>
                <p className="mt-2 font-medium">
                  {r.client}
                  {r.phone && (
                    <a href={tel(r.phone)} className="ml-2 inline-flex items-center gap-1 text-sm font-normal text-brand hover:underline">
                      <Phone size={13} /> {r.phone}
                    </a>
                  )}
                </p>
                <p className="text-sm text-muted">
                  <MapPin size={13} className="mr-1 inline" />
                  {[r.address, r.neighborhood, r.city].filter(Boolean).join(", ")}
                  {r.address_details && ` · ${r.address_details}`}
                </p>
                <p className="text-sm text-muted">
                  {r.delivery_date ? `Le ${formatDate(r.delivery_date)}` : ""}
                  {r.delivery_time ? ` vers ${r.delivery_time}` : ""}
                  {r.courier && ` · Transporteur : ${r.courier.name}`}
                </p>
                {r.delivery_note && <p className="mt-1 text-sm italic text-muted">« {r.delivery_note} »</p>}
                {r.delivery_status === "failed" && r.failed_reason && <p className="mt-1 text-sm text-[#c4262c]">Manquée : {r.failed_reason}</p>}
                {r.latitude !== null && r.longitude !== null && (
                  <a href={`https://www.openstreetmap.org/directions?to=${r.latitude},${r.longitude}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-brand hover:underline">
                    <Navigation size={13} /> Itinéraire
                  </a>
                )}
              </div>
              <div className="flex flex-wrap items-start justify-end gap-2 md:flex-col md:items-end">
                <a href={`/pharmacie/livraisons/bon/${r.id}`} className="btn btn-ghost h-9 text-sm">
                  <Printer size={15} /> Bon de livraison
                </a>
                {(r.delivery_status === "to_assign" || r.delivery_status === "failed") && (
                  <button className="btn btn-primary h-10" onClick={() => setAction({ kind: "assign", row: r })}>
                    <UserPlus size={16} /> {r.delivery_status === "failed" ? "Nouveau passage" : "Choisir un transporteur"}
                  </button>
                )}
                {r.delivery_status === "assigned" && (
                  <>
                    <button className="btn btn-primary h-10" disabled={!READY.includes(r.status)} onClick={() => depart(r)}>
                      <Send size={16} /> Le livreur part
                    </button>
                    {!READY.includes(r.status) && <p className="text-xs text-muted">Confirmez d’abord la commande dans « Demandes ».</p>}
                    <button className="btn btn-ghost h-9 text-sm" onClick={() => setAction({ kind: "assign", row: r })}>
                      Changer de transporteur
                    </button>
                  </>
                )}
                {r.delivery_status === "on_the_way" && (
                  <button className="btn btn-primary h-10" onClick={() => setAction({ kind: "deliver", row: r })}>
                    <Check size={16} /> Livrée
                  </button>
                )}
                {(r.delivery_status === "assigned" || r.delivery_status === "on_the_way") && (
                  <button className="btn btn-ghost h-9 text-sm text-[#c4262c]" onClick={() => setAction({ kind: "fail", row: r })}>
                    <TriangleAlert size={15} /> Pas pu livrer
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {action?.kind === "assign" && <AssignDialog row={action.row} couriers={data?.couriers ?? []} onClose={() => setAction(null)} onDone={done} />}
      {action?.kind === "deliver" && <DeliverDialog row={action.row} onClose={() => setAction(null)} onDone={done} />}
      {action?.kind === "fail" && <FailDialog row={action.row} onClose={() => setAction(null)} onDone={done} />}
    </>
  );
}

/** Envoi d'une action : affiche l'erreur dans la fenêtre, ou ferme et rafraîchit. */
function useSend(onDone: (m?: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ message?: string }>(path, method, body ?? {});
      onDone(r?.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, send };
}

function Buttons({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="mt-5 flex justify-end gap-2">
      <button type="button" className="btn btn-ghost" onClick={onClose}>
        Annuler
      </button>
      {children}
    </div>
  );
}

const PRINT_KEY = "pc_delivery_print_on_assign";

function AssignDialog({ row, couriers, onClose, onDone }: { row: Row; couriers: CourierLite[]; onClose: () => void; onDone: (m?: string) => void }) {
  const [id, setId] = useState<number | null>(row.courier?.id ?? null);
  // Après avoir confié la livraison : imprimer le bon tout de suite, ou être prévenu par notification (choix gardé sur ce poste).
  const [after, setAfter] = useState<"print" | "notify">(() => (typeof window !== "undefined" && window.localStorage.getItem(PRINT_KEY) === "print" ? "print" : "notify"));
  const choose = (v: "print" | "notify") => {
    setAfter(v);
    window.localStorage.setItem(PRINT_KEY, v);
  };
  const { busy, error, send } = useSend((m) => {
    if (after === "print") window.open(`/pharmacie/livraisons/bon/${row.id}?imprimer=1`, "_blank");
    onDone(m);
  });
  return (
    <Dialog title="Qui livre cette commande ?" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">
        Chez {row.client}, {[row.neighborhood, row.city].filter(Boolean).join(", ")}.
      </p>
      {!couriers.length ? (
        <Alert tone="info">Aucun transporteur : ajoutez-en un dans l’onglet « Transporteurs ».</Alert>
      ) : (
        <div className="grid max-h-72 gap-2 overflow-y-auto">
          {couriers.map((c) => (
            <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${id === c.id ? "border-brand bg-lime/30" : "border-line"}`}>
              <input type="radio" checked={id === c.id} onChange={() => setId(c.id)} />
              <span className="font-medium">{c.name}</span>
              <span className="text-muted">{c.phone}</span>
              {c.shop_id === null && <span className="pill bg-chip text-brand">PharmaConnect</span>}
            </label>
          ))}
        </div>
      )}
      <div className="mt-4 rounded-xl border border-line p-3 text-sm">
        <p className="font-medium">Ensuite</p>
        <label className="mt-2 flex items-start gap-2">
          <input type="radio" checked={after === "notify"} onChange={() => choose("notify")} />
          <span>
            Me prévenir par notification
            <span className="block text-xs text-muted">À chaque étape : départ du livreur, remise, problème.</span>
          </span>
        </label>
        <label className="mt-2 flex items-start gap-2">
          <input type="radio" checked={after === "print"} onChange={() => choose("print")} />
          <span>
            Imprimer le bon de livraison maintenant
            <span className="block text-xs text-muted">À remettre au livreur avec le colis. Les notifications arrivent aussi.</span>
          </span>
        </label>
      </div>
      {error && <Alert>{error}</Alert>}
      <Buttons onClose={onClose}>
        <button className="btn btn-primary" disabled={!id || busy} onClick={() => send(`/shop/deliveries/${row.id}/assign`, "POST", { courier_id: id })}>
          {after === "print" ? "Confier et imprimer" : "Confier la livraison"}
        </button>
      </Buttons>
    </Dialog>
  );
}

function DeliverDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: (m?: string) => void }) {
  const [code, setCode] = useState("");
  const [noCode, setNoCode] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, send } = useSend(onDone);
  const ok = noCode ? reason.trim().length >= 5 : /^\d{4}$/.test(code);
  return (
    <Dialog title="Confirmer la remise au client" onClose={onClose}>
      {noCode ? (
        <Field label="Pourquoi sans code ?" hint="Ex. : client sans téléphone, colis remis à sa sœur, vérifié par appel.">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
        </Field>
      ) : (
        <Field label="Code donné par le client" hint="Le client voit ce code à 4 chiffres dans sa commande et le donne au livreur.">
          <input
            autoFocus
            inputMode="numeric"
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="input w-40 text-center font-mono text-2xl tracking-[0.4em]"
            placeholder="····"
          />
        </Field>
      )}
      <button type="button" className="mt-2 cursor-pointer text-xs text-muted underline" onClick={() => setNoCode((v) => !v)}>
        {noCode ? "J’ai le code finalement" : "Le client n’a pas son code"}
      </button>
      {row.payment_method === "cash_on_delivery" && row.payment_status !== "paid" && (
        <div className="mt-3">
          <Alert tone="info">Le livreur doit encaisser {formatPrice(row.amount + row.delivery_fee)}. Il vous remettra cet argent ensuite.</Alert>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      <Buttons onClose={onClose}>
        <button className="btn btn-primary" disabled={!ok || busy} onClick={() => send(`/shop/deliveries/${row.id}/deliver`, "POST", noCode ? { without_code_reason: reason.trim() } : { code })}>
          <Check size={16} /> Commande livrée
        </button>
      </Buttons>
    </Dialog>
  );
}

const FAIL_REASONS = ["Client absent", "Client injoignable", "Adresse introuvable", "Colis refusé", "Panne"];

function FailDialog({ row, onClose, onDone }: { row: Row; onClose: () => void; onDone: (m?: string) => void }) {
  const [reason, setReason] = useState("");
  const { busy, error, send } = useSend(onDone);
  return (
    <Dialog title="La livraison n’a pas pu se faire" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Le client est prévenu, et la commande revient dans « À traiter » pour un nouveau passage.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {FAIL_REASONS.map((r) => (
          <button key={r} type="button" onClick={() => setReason(r)} className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${reason === r ? "border-brand bg-lime/40" : "border-line"}`}>
            {r}
          </button>
        ))}
      </div>
      <Field label="Que s’est-il passé ?">
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="input" />
      </Field>
      {error && <Alert>{error}</Alert>}
      <Buttons onClose={onClose}>
        <button className="btn btn-danger" disabled={reason.trim().length < 3 || busy} onClick={() => send(`/shop/deliveries/${row.id}/fail`, "POST", { reason: reason.trim() })}>
          Enregistrer
        </button>
      </Buttons>
    </Dialog>
  );
}

function Couriers() {
  const [list, setList] = useState<Courier[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [editing, setEditing] = useState<Courier | "new" | null>(null);
  const [removing, setRemoving] = useState<Courier | null>(null);
  const [settling, setSettling] = useState<Courier | null>(null);
  const [access, setAccess] = useState<Courier | null>(null);

  const load = useCallback(() => {
    api<Courier[]>("/shop/couriers")
      .then(setList)
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  const done = (m?: string) => {
    setEditing(null);
    setRemoving(null);
    setSettling(null);
    setAccess(null);
    if (m) setFlash(m);
    load();
  };

  const all = list ?? [];
  return (
    <>
      <StatStrip
        items={[
          { label: "Transporteurs actifs", value: list ? all.filter((c) => c.active).length : "—", icon: Bike },
          { label: "En course", value: list ? all.reduce((n, c) => n + c.ongoing, 0) : "—", icon: Truck },
          { label: "Argent à récupérer", value: list ? formatPrice(all.reduce((n, c) => n + c.cash_to_remit, 0)) : "—", icon: Banknote, tone: "warn", hint: "encaissé chez les clients" },
          { label: "À payer ce mois", value: list ? formatPrice(all.reduce((n, c) => n + (c.due_month ?? 0), 0)) : "—", icon: Wallet, hint: "tarif × courses livrées" },
        ]}
      />
      <div className="mt-8 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Vos livreurs et sociétés de livraison. Ceux de PharmaConnect sont aussi disponibles pour vos commandes.</p>
        <button className="btn btn-primary h-10" onClick={() => setEditing("new")}>
          <Plus size={16} /> Ajouter un transporteur
        </button>
      </div>
      {flash && (
        <div className="mb-4">
          <Alert tone="success">{flash}</Alert>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      {!list ? (
        <Spinner />
      ) : !all.length ? (
        <Empty title="Aucun transporteur">Ajoutez la personne ou la société qui fait vos livraisons : un nom et un téléphone suffisent.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {all.map((c) => (
            <article key={c.id} className={`rounded-[20px] bg-white p-5 ${c.active ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">
                    {KINDS[c.kind] ?? KINDS.person}
                    {c.contact_name && ` · ${c.contact_name}`}
                    {!c.active && " · désactivé"}
                  </p>
                  <a href={tel(c.phone)} className="text-sm text-brand hover:underline">
                    {c.phone}
                  </a>
                  <p className="text-sm text-muted">
                    {c.vehicle ? VEHICLES[c.vehicle] : "—"}
                    {c.plate_number && ` · ${c.plate_number}`}
                    {c.zone && ` · ${c.zone}`}
                  </p>
                </div>
                {c.own ? (
                  <div className="flex gap-1">
                    <button className="grid size-9 cursor-pointer place-items-center rounded-full hover:bg-paper" onClick={() => setEditing(c)} aria-label="Modifier">
                      <Pencil size={16} />
                    </button>
                    <button className="grid size-9 cursor-pointer place-items-center rounded-full text-[#c4262c] hover:bg-paper" onClick={() => setRemoving(c)} aria-label="Supprimer">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ) : (
                  <span className="pill bg-chip text-brand">PharmaConnect</span>
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs text-muted">Livrées</p>
                  <p className="font-semibold tabular-nums">{c.delivered}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs text-muted">À récupérer</p>
                  <p className={`font-semibold tabular-nums ${c.cash_to_remit ? "text-[#a37800]" : ""}`}>{formatPrice(c.cash_to_remit)}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs text-muted">À payer ce mois</p>
                  <p className="font-semibold tabular-nums">{c.due_month !== null ? formatPrice(c.due_month) : "—"}</p>
                </div>
              </div>
              {c.own && c.active && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                  <span className="text-muted">
                    {c.access_blocked ? "Espace livreur bloqué" : c.has_access ? (c.last_seen_at ? `Espace livreur : vu le ${formatDate(c.last_seen_at, true)}` : "Lien envoyé, pas encore ouvert") : "Pas encore d’espace livreur"}
                  </span>
                  <button className="link inline-flex cursor-pointer items-center gap-1" onClick={() => setAccess(c)}>
                    <Smartphone size={14} /> {c.has_access ? "Gérer" : "Créer"}
                  </button>
                </div>
              )}
              {c.cash_to_remit > 0 && (
                <button className="btn btn-ghost mt-3 h-9 w-full text-sm" onClick={() => setSettling(c)}>
                  <Check size={15} /> {c.name.split(" ")[0]} m’a remis {formatPrice(c.cash_to_remit)}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      {editing && <CourierDialog courier={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={done} />}
      {removing && <RemoveDialog courier={removing} onClose={() => setRemoving(null)} onDone={done} />}
      {settling && <SettleDialog courier={settling} onClose={() => setSettling(null)} onDone={done} />}
      {access && <AccessDialog courier={access} onClose={() => setAccess(null)} onDone={done} />}
    </>
  );
}

function AccessDialog({ courier, onClose, onDone }: { courier: Courier; onClose: () => void; onDone: (m?: string) => void }) {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<{ url: string; pin: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const text = result ? `Bonjour ${courier.name}, voici votre espace livreur PharmaConnect : ${result.url}\nVotre code : ${result.pin}\nNe le partagez avec personne.` : "";
  const digits = courier.phone.replace(/\D/g, "");
  const wa = `https://wa.me/${digits.startsWith("242") ? digits : `242${digits}`}?text=${encodeURIComponent(text)}`;

  async function run(method: "POST" | "DELETE") {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ message: string; url?: string; pin?: string }>(`/shop/couriers/${courier.id}/access`, method, method === "POST" && pin ? { pin } : {});
      if (method === "POST" && r.url && r.pin) setResult({ url: r.url, pin: r.pin });
      else onDone(r.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={`Espace livreur de ${courier.name}`} onClose={result ? () => onDone() : onClose}>
      {result ? (
        <>
          <p className="text-sm">Envoyez ce message au livreur maintenant : le lien et le code ne seront plus affichés.</p>
          <div className="mt-3 rounded-xl bg-paper p-3 text-sm">
            <p className="break-all font-mono text-xs">{result.url}</p>
            <p className="mt-2">
              Code : <span className="font-mono text-xl font-semibold tracking-[0.3em]">{result.pin}</span>
            </p>
          </div>
          <a href={wa} target="_blank" rel="noreferrer" className="btn btn-primary mt-4 h-11 w-full">
            Envoyer par WhatsApp
          </a>
          <button type="button" className="btn btn-ghost mt-2 h-10 w-full" onClick={() => void navigator.clipboard.writeText(text)}>
            Copier le message
          </button>
        </>
      ) : (
        <>
          <p className="text-sm">
            Le livreur reçoit un lien personnel et un code à 4 chiffres. Sur son téléphone, il voit seulement ses courses et signale lui-même « je pars », « colis remis » (avec le code
            du client) ou « pas pu livrer ».
          </p>
          {courier.has_access && <p className="mt-2 text-sm text-muted">Un nouveau lien coupe l’ancien et déconnecte son téléphone.</p>}
          <div className="mt-3">
            <Field label="Code à 4 chiffres (facultatif)" hint="Laissez vide pour un code au hasard.">
              <input inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="input w-40 font-mono" />
            </Field>
          </div>
          {error && <Alert>{error}</Alert>}
          <Buttons onClose={onClose}>
            {courier.has_access && (
              <button className="btn btn-danger" disabled={busy} onClick={() => void run("DELETE")}>
                Couper l’accès
              </button>
            )}
            <button className="btn btn-primary" disabled={busy || (pin !== "" && pin.length < 4)} onClick={() => void run("POST")}>
              {courier.has_access ? "Nouveau lien" : "Créer l’accès"}
            </button>
          </Buttons>
        </>
      )}
    </Dialog>
  );
}

function SettleDialog({ courier, onClose, onDone }: { courier: Courier; onClose: () => void; onDone: (m?: string) => void }) {
  const { busy, error, send } = useSend(onDone);
  return (
    <Dialog title="Argent remis par le transporteur" onClose={onClose}>
      <p className="text-sm">
        {courier.name} vous remet <span className="font-semibold">{formatPrice(courier.cash_to_remit)}</span>, encaissés chez les clients pour {courier.cash_count} livraison
        {courier.cash_count > 1 ? "s" : ""}. Comptez l’argent avant de confirmer.
      </p>
      {error && <Alert>{error}</Alert>}
      <Buttons onClose={onClose}>
        <button className="btn btn-primary" disabled={busy} onClick={() => send(`/shop/couriers/${courier.id}/settle`, "POST")}>
          J’ai reçu {formatPrice(courier.cash_to_remit)}
        </button>
      </Buttons>
    </Dialog>
  );
}

function RemoveDialog({ courier, onClose, onDone }: { courier: Courier; onClose: () => void; onDone: (m?: string) => void }) {
  const { busy, error, send } = useSend(onDone);
  const [sure, setSure] = useState(false);
  const history = courier.delivered + courier.ongoing + courier.failed > 0;
  return (
    <Dialog title={`Supprimer ${courier.name} ?`} onClose={onClose}>
      {history ? (
        <p className="text-sm">
          {courier.name} a déjà fait des livraisons : on le garde pour l’historique. Vous pouvez le désactiver, il ne sera plus proposé.
        </p>
      ) : (
        <>
          <p className="rounded-xl bg-[#fde2e2] p-3 text-sm text-[#9b1c20]">Êtes-vous vraiment sûr de vouloir supprimer {courier.name} ? C’est définitif.</p>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> Oui, je suis sûr
          </label>
        </>
      )}
      {error && <Alert>{error}</Alert>}
      <Buttons onClose={onClose}>
        {history ? (
          courier.active && (
            <button className="btn btn-danger" disabled={busy} onClick={() => send(`/shop/couriers/${courier.id}`, "PATCH", { active: false })}>
              Désactiver
            </button>
          )
        ) : (
          <button className="btn btn-danger" disabled={!sure || busy} onClick={() => send(`/shop/couriers/${courier.id}`, "DELETE")}>
            Supprimer définitivement
          </button>
        )}
      </Buttons>
    </Dialog>
  );
}

function CourierDialog({ courier, onClose, onDone }: { courier: Courier | null; onClose: () => void; onDone: (m?: string) => void }) {
  const [f, setF] = useState({
    kind: (courier?.kind ?? "person") as Kind,
    name: courier?.name ?? "",
    contact_name: courier?.contact_name ?? "",
    phone: courier?.phone ?? "",
    vehicle: (courier?.vehicle ?? "moto") as Vehicle,
    plate_number: courier?.plate_number ?? "",
    id_number: courier?.id_number ?? "",
    zone: courier?.zone ?? "",
    fee: courier?.fee_per_delivery != null ? String(courier.fee_per_delivery) : "",
    notes: courier?.notes ?? "",
    active: courier?.active ?? true,
  });
  const { busy, error, send } = useSend(onDone);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const company = f.kind === "company";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const { fee, ...rest } = f;
    send(courier ? `/shop/couriers/${courier.id}` : "/shop/couriers", courier ? "PATCH" : "POST", { ...rest, fee_per_delivery: fee === "" ? null : Number(fee) });
  }

  return (
    <Dialog title={courier ? `Modifier ${courier.name}` : "Ajouter un transporteur"} onClose={onClose}>
      <form onSubmit={submit} className="grid max-h-[70vh] gap-3 overflow-y-auto pr-1">
        <Segmented
          value={f.kind}
          onChange={(kind) => setF({ ...f, kind })}
          options={[
            { value: "person", label: "Livreur" },
            { value: "company", label: "Société" },
          ]}
        />
        <Field label={company ? "Nom de la société" : "Nom et prénom"}>
          <input required value={f.name} onChange={set("name")} className="input" />
        </Field>
        {company && (
          <Field label="Personne à contacter">
            <input value={f.contact_name} onChange={set("contact_name")} className="input" />
          </Field>
        )}
        <Field label="Téléphone" hint="Le client le voit pour appeler le livreur.">
          <input required value={f.phone} onChange={set("phone")} className="input" placeholder="06 123 45 67" />
        </Field>
        <Field label="Se déplace">
          <select value={f.vehicle} onChange={set("vehicle")} className="input">
            {Object.entries(VEHICLES).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        {f.vehicle !== "pied" && f.vehicle !== "velo" && (
          <Field label="Plaque (facultatif)">
            <input value={f.plate_number} onChange={set("plate_number")} className="input font-mono" />
          </Field>
        )}
        {!company && (
          <Field label="N° de pièce d’identité (facultatif)">
            <input value={f.id_number} onChange={set("id_number")} className="input" />
          </Field>
        )}
        <Field label="Tarif par course en FCFA (facultatif)" hint="Ce que vous lui payez par livraison.">
          <input inputMode="numeric" value={f.fee} onChange={(e) => setF({ ...f, fee: e.target.value.replace(/\D/g, "") })} className="input" placeholder="700" />
        </Field>
        <Field label="Quartiers couverts (facultatif)">
          <input value={f.zone} onChange={set("zone")} className="input" placeholder="Moungali, Poto-Poto" />
        </Field>
        <Field label="Remarques (facultatif)">
          <textarea value={f.notes} onChange={set("notes")} className="input" />
        </Field>
        {courier && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Actif
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        <Buttons onClose={onClose}>
          <button className="btn btn-primary" disabled={busy || !f.name.trim() || !f.phone.trim()}>
            Enregistrer
          </button>
        </Buttons>
      </form>
    </Dialog>
  );
}
