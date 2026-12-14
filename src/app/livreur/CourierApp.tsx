"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banknote, Check, KeyRound, Loader2, LogOut, MapPin, Navigation, Package, Phone, RefreshCw, Send, Store, TriangleAlert } from "lucide-react";
import { API_URL, APP_ID } from "@/lib/api";

const LINK_KEY = "pc_courier_link";
const TOKEN_KEY = "pc_courier_token";

type Pickup = { name: string; address: string | null; phone: string | null; latitude: number | null; longitude: number | null };
type Run = {
  id: number;
  tracking_number: string | null;
  delivery_status: "assigned" | "on_the_way" | "delivered" | "failed";
  ready: boolean;
  client: string;
  phone: string | null;
  address: string | null;
  address_details: string | null;
  neighborhood: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  delivery_date: string | null;
  delivery_time: string | null;
  delivery_note: string | null;
  items_count: number;
  to_collect: number;
  failed_reason: string | null;
  pickups: Pickup[];
};
type Me = { courier: { name: string; vehicle: string | null }; push_key?: string | null; deliveries: Run[] };

const money = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n)} FCFA`;
const tel = (p: string) => `tel:${p.replace(/\s/g, "")}`;
/** Itinéraire : coordonnées si connues, sinon l'adresse écrite. */
const route = (lat: number | null, lng: number | null, text: string) =>
  lat !== null && lng !== null
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(text)}`;

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, method: "GET" | "POST" | "DELETE" = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", "X-App": APP_ID };
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (token) headers["X-Courier-Token"] = token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("Pas de connexion internet. Réessayez dans un instant.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data?.errors ? (Object.values(data.errors)[0] as string[] | undefined)?.[0] : undefined;
    throw new ApiError(first ?? data?.message ?? "Une erreur est survenue.", res.status);
  }
  return data as T;
}

/** Espace livreur : ouvert depuis le lien personnel envoyé par la pharmacie, protégé par un code PIN. */
export function CourierApp() {
  const params = useSearchParams();
  const router = useRouter();
  const [state, setState] = useState<"loading" | "pin" | "app" | "nolink">("loading");

  useEffect(() => {
    // Le lien arrive dans l'adresse (?c=…) : on le garde sur le téléphone puis on le retire de l'adresse.
    const fromUrl = params.get("c");
    if (fromUrl) {
      if (fromUrl !== window.localStorage.getItem(LINK_KEY)) window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.setItem(LINK_KEY, fromUrl);
      router.replace("/livreur");
    }
    const hasLink = !!window.localStorage.getItem(LINK_KEY);
    const hasToken = !!window.localStorage.getItem(TOKEN_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du stockage du téléphone au premier affichage
    setState(hasToken ? "app" : hasLink ? "pin" : "nolink");
  }, [params, router]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-10 bg-brand px-4 py-3 text-white">
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-lime text-lg font-bold text-brand">+</span>
          <p className="font-semibold">
            PharmaConnect <span className="font-normal text-white/70">· Livreur</span>
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-5">
        {state === "loading" && <Loader2 className="mx-auto mt-16 animate-spin text-brand" />}
        {state === "nolink" && (
          <div className="mt-10 rounded-2xl bg-white p-6 text-center">
            <KeyRound className="mx-auto text-brand" size={32} />
            <h1 className="mt-3 text-lg font-semibold">Ouvrez votre lien personnel</h1>
            <p className="mt-2 text-sm text-muted">La pharmacie vous a envoyé un lien (par WhatsApp ou SMS). Ouvrez-le sur ce téléphone, puis tapez votre code.</p>
          </div>
        )}
        {state === "pin" && <PinForm onDone={() => setState("app")} />}
        {state === "app" && <Runs onLogout={() => setState(window.localStorage.getItem(LINK_KEY) ? "pin" : "nolink")} />}
      </main>
    </div>
  );
}

function PinForm({ onDone }: { onDone: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await call<{ token: string }>("/courier/login", "POST", { link: window.localStorage.getItem(LINK_KEY), pin });
      window.localStorage.setItem(TOKEN_KEY, r.token);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-10 rounded-2xl bg-white p-6 text-center">
      <KeyRound className="mx-auto text-brand" size={32} />
      <h1 className="mt-3 text-lg font-semibold">Votre code livreur</h1>
      <p className="mt-1 text-sm text-muted">Le code à 4 chiffres donné par la pharmacie.</p>
      <input
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        className="input mx-auto mt-5 w-48 text-center font-mono text-3xl tracking-[0.4em]"
        placeholder="····"
        aria-label="Code livreur"
      />
      {error && <p className="mt-3 text-sm text-[#c4262c]">{error}</p>}
      <button className="btn btn-primary mt-5 h-12 w-full text-base" disabled={busy || pin.length < 4}>
        {busy ? <Loader2 className="animate-spin" size={18} /> : "Entrer"}
      </button>
    </form>
  );
}

/** Alertes « Nouvelle course » sur ce téléphone, même application fermée. */
function CourierAlerts({ pushKey }: { pushKey: string | null }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  useEffect(() => {
    if (!supported || !pushKey) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((r) => r.pushManager.getSubscription())
      .then((s) => setOn(!!s && Notification.permission === "granted"))
      .catch(() => setOn(false));
  }, [supported, pushKey]);

  if (!pushKey) return null;
  if (!supported) return <p className="mt-4 rounded-xl bg-white p-3 text-xs text-muted">Ce téléphone ne peut pas recevoir d’alertes. Gardez cette page ouverte : elle se met à jour toute seule.</p>;

  async function toggle(key64: string) {
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (on) {
        if (sub) {
          await call("/courier/push", "DELETE", { endpoint: sub.endpoint }).catch(() => undefined);
          await sub.unsubscribe();
        }
        setOn(false);
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        setMsg("Autorisez les notifications dans les réglages du navigateur pour recevoir les nouvelles courses.");
        return;
      }
      const padded = (key64 + "=".repeat((4 - (key64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
      const raw = atob(padded);
      const key = new Uint8Array(new ArrayBuffer(raw.length));
      for (let i = 0; i < raw.length; i++) key[i] = raw.charCodeAt(i);
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await call("/courier/push", "POST", sub.toJSON());
      setOn(true);
      setMsg("C’est activé : vous serez prévenu à chaque nouvelle course.");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <div className="mt-4 rounded-2xl bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Alertes de nouvelles courses</p>
          <p className="text-xs text-muted">{on ? "Activées sur ce téléphone" : "Recevez une alerte dès qu’on vous confie une course"}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!on}
          aria-label="Alertes de nouvelles courses"
          onClick={() => void toggle(pushKey)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-line"}`}
        >
          <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>
      {msg && <p className="mt-2 text-xs text-muted">{msg}</p>}
    </div>
  );
}

function Runs({ onLogout }: { onLogout: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setMe(await call<Me>("/courier/me"));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        window.localStorage.removeItem(TOKEN_KEY);
        onLogout();
        return;
      }
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [onLogout]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial puis toutes les minutes
    void load();
    const t = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(t);
  }, [load]);

  async function logout() {
    await call("/courier/logout", "POST", {}).catch(() => undefined);
    window.localStorage.removeItem(TOKEN_KEY);
    onLogout();
  }

  const done = (m: string) => {
    setFlash(m);
    window.setTimeout(() => setFlash(null), 5000);
    void load();
  };

  const active = me?.deliveries.filter((d) => d.delivery_status === "assigned" || d.delivery_status === "on_the_way") ?? [];
  const finished = me?.deliveries.filter((d) => d.delivery_status === "delivered" || d.delivery_status === "failed") ?? [];
  const toCollect = active.reduce((n, d) => n + d.to_collect, 0);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Bonjour</p>
          <h1 className="text-xl font-semibold">{me?.courier.name ?? "…"}</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="grid size-11 place-items-center rounded-full bg-white" aria-label="Actualiser">
            <RefreshCw size={18} className={busy ? "animate-spin" : ""} />
          </button>
          <button onClick={() => void logout()} className="grid size-11 place-items-center rounded-full bg-white" aria-label="Se déconnecter">
            <LogOut size={18} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4">
          <p className="text-xs text-muted">Courses à faire</p>
          <p className="text-2xl font-semibold">{me ? active.length : "—"}</p>
        </div>
        <div className="rounded-2xl bg-white p-4">
          <p className="text-xs text-muted">Argent à encaisser</p>
          <p className="text-xl font-semibold">{me ? money(toCollect) : "—"}</p>
        </div>
      </div>

      {me && <CourierAlerts pushKey={me.push_key ?? null} />}
      {flash && <p className="mt-4 rounded-xl bg-[#e2f3e5] p-3 text-sm text-[#1e7b3a]">{flash}</p>}
      {error && <p className="mt-4 rounded-xl bg-[#fde2e2] p-3 text-sm text-[#9b1c20]">{error}</p>}

      {me && !active.length && (
        <div className="mt-6 rounded-2xl bg-white p-6 text-center text-sm text-muted">
          <Package className="mx-auto mb-2 text-brand" />
          Aucune course pour le moment. La page se met à jour toute seule chaque minute.
        </div>
      )}
      <div className="mt-5 grid gap-4">
        {active.map((r) => (
          <RunCard key={r.id} run={r} onDone={done} />
        ))}
      </div>

      {finished.length > 0 && (
        <>
          <h2 className="mt-8 mb-2 text-sm font-semibold text-muted">Terminées aujourd’hui</h2>
          <div className="grid gap-2">
            {finished.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm">
                <span>
                  {r.client} · {r.neighborhood ?? r.city}
                </span>
                {r.delivery_status === "delivered" ? <span className="text-[#1e7b3a]">Livrée</span> : <span className="text-[#c4262c]">Manquée</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function RunCard({ run: r, onDone }: { run: Run; onDone: (m: string) => void }) {
  const [mode, setMode] = useState<"" | "code" | "fail">("");
  const [code, setCode] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onTheWay = r.delivery_status === "on_the_way";
  const address = [r.address, r.neighborhood, r.city].filter(Boolean).join(", ");

  async function act(path: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await call<{ message: string }>(`/courier/deliveries/${r.id}/${path}`, "POST", body);
      setMode("");
      onDone(res.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`overflow-hidden rounded-2xl bg-white ${onTheWay ? "ring-2 ring-lime" : ""}`}>
      <div className={`px-4 py-2 text-xs font-semibold ${onTheWay ? "bg-lime text-brand" : "bg-chip text-ink/70"}`}>
        {onTheWay ? "EN ROUTE" : r.ready ? "À RÉCUPÉRER À LA PHARMACIE" : "EN PRÉPARATION À LA PHARMACIE"}
        {r.delivery_time && ` · vers ${r.delivery_time}`}
      </div>
      <div className="space-y-4 p-4">
        {!onTheWay &&
          r.pickups.map((p) => (
            <div key={p.name} className="flex gap-3">
              <Store size={18} className="mt-0.5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">{p.name}</p>
                {p.address && <p className="text-muted">{p.address}</p>}
                <div className="mt-1 flex flex-wrap gap-3">
                  {p.phone && (
                    <a href={tel(p.phone)} className="inline-flex items-center gap-1 text-brand">
                      <Phone size={14} /> Appeler
                    </a>
                  )}
                  {(p.address || p.latitude !== null) && (
                    <a href={route(p.latitude, p.longitude, p.address ?? p.name)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand">
                      <Navigation size={14} /> Itinéraire
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}

        <div className="flex gap-3">
          <MapPin size={18} className="mt-0.5 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{r.client}</p>
            <p className="text-sm">{address}</p>
            {r.address_details && <p className="text-sm text-muted">{r.address_details}</p>}
            {r.delivery_note && <p className="mt-1 text-sm italic text-muted">« {r.delivery_note} »</p>}
            <div className="mt-2 grid grid-cols-2 gap-2">
              {r.phone && (
                <a href={tel(r.phone)} className="btn btn-ghost h-11">
                  <Phone size={16} /> Appeler
                </a>
              )}
              <a href={route(r.latitude, r.longitude, address)} target="_blank" rel="noreferrer" className="btn btn-ghost h-11">
                <Navigation size={16} /> Itinéraire
              </a>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm">
          <span className="inline-flex items-center gap-2">
            <Package size={16} /> {r.items_count} article{r.items_count > 1 ? "s" : ""}
          </span>
          {r.to_collect > 0 ? (
            <span className="inline-flex items-center gap-2 font-semibold text-[#7a5a00]">
              <Banknote size={16} /> Encaisser {money(r.to_collect)}
            </span>
          ) : (
            <span className="text-[#1e7b3a]">Déjà payé</span>
          )}
        </div>

        {error && <p className="rounded-xl bg-[#fde2e2] p-3 text-sm text-[#9b1c20]">{error}</p>}

        {mode === "code" && (
          <div className="rounded-xl border border-line p-3">
            <p className="text-sm font-medium">Demandez au client son code à 4 chiffres</p>
            <p className="text-xs text-muted">Il le voit dans sa commande, sur PharmaConnect.</p>
            <input
              autoFocus
              inputMode="numeric"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="input mt-2 text-center font-mono text-3xl tracking-[0.4em]"
              placeholder="····"
              aria-label="Code du client"
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost h-11" onClick={() => setMode("")}>
                Retour
              </button>
              <button className="btn btn-primary h-11" disabled={busy || code.length !== 4} onClick={() => void act("deliver", { code })}>
                <Check size={16} /> Valider
              </button>
            </div>
          </div>
        )}

        {mode === "fail" && (
          <div className="rounded-xl border border-line p-3">
            <p className="text-sm font-medium">Que s’est-il passé ?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {["Client absent", "Client injoignable", "Adresse introuvable", "Colis refusé", "Panne"].map((x) => (
                <button key={x} onClick={() => setReason(x)} className={`rounded-full border px-3 py-1.5 text-sm ${reason === x ? "border-brand bg-lime/40" : "border-line"}`}>
                  {x}
                </button>
              ))}
            </div>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-2" placeholder="Ou écrivez ici" />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn btn-ghost h-11" onClick={() => setMode("")}>
                Retour
              </button>
              <button className="btn btn-danger h-11" disabled={busy || reason.trim().length < 3} onClick={() => void act("fail", { reason: reason.trim() })}>
                Envoyer
              </button>
            </div>
          </div>
        )}

        {mode === "" &&
          (onTheWay ? (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button className="btn btn-primary h-12 text-base" onClick={() => setMode("code")}>
                <Check size={18} /> Colis remis
              </button>
              <button className="btn btn-ghost h-12 text-[#c4262c]" onClick={() => setMode("fail")}>
                <TriangleAlert size={18} /> Problème
              </button>
            </div>
          ) : (
            <>
              <button className="btn btn-primary h-12 w-full text-base" disabled={busy || !r.ready} onClick={() => void act("depart", {})}>
                <Send size={18} /> J’ai le colis, je pars
              </button>
              {!r.ready && <p className="text-center text-xs text-muted">La pharmacie prépare encore la commande.</p>}
            </>
          ))}
      </div>
    </article>
  );
}
