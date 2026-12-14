"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { BellOff, BellRing, X } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { Switch } from "@/components/Switch";
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from "@/lib/push";

const DISMISS_KEY = "pc_push_prompt_dismissed";

function usePush() {
  const [state, setState] = useState<PushState | null>(null);
  useEffect(() => {
    let cancelled = false;
    pushState()
      .then((s) => !cancelled && setState(s))
      .catch(() => !cancelled && setState("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);
  return [state, setState] as const;
}

const HINT: Record<Exclude<PushState, "on" | "off">, string> = {
  unsupported:
    "Ce navigateur ne reçoit pas les notifications. Sur iPhone : ouvrez le site dans Safari, touchez Partager puis « Sur l'écran d'accueil », et activez-les depuis l'icône PharmaConnect.",
  denied: "Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur (icône à gauche de l'adresse), puis rechargez la page.",
  unavailable: "Les notifications sur l'appareil ne sont pas encore activées sur le serveur PharmaConnect.",
};

/** Carte « Notifications sur cet appareil » (onglet Réglages de la page Notifications). */
export function DevicePushCard() {
  const [state, setState] = usePush();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const run = useCallback(
    async (action: () => Promise<PushState | void>, ok: string) => {
      setBusy(true);
      setNote(null);
      try {
        const next = await action();
        if (next) setState(next);
        setNote({ ok: true, text: ok });
      } catch (e) {
        setNote({ ok: false, text: errorMessage(e) });
      } finally {
        setBusy(false);
      }
    },
    [setState],
  );

  const on = state === "on";
  return (
    <section className="panel mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
      <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${on ? "bg-[#e2f3e5] text-[#1e7b3a]" : "bg-paper text-muted"}`}>
        {on ? <BellRing size={20} /> : <BellOff size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Notifications sur cet appareil</h2>
        <p className="mt-1 text-sm text-muted">
          {on
            ? "Activées : vous recevez une alerte sur ce téléphone ou cet ordinateur, comme un message, même quand PharmaConnect est fermé."
            : "Recevez une alerte comme un message dès qu'il se passe quelque chose : nouvelle commande, commande prête, nouveau message…"}
        </p>
        {state && state !== "on" && state !== "off" && <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-sm">{HINT[state]}</p>}
        {on && (
          <button disabled={busy} onClick={() => run(sendTestPush, "Notification de test envoyée : elle arrive dans quelques secondes.")} className="mt-2 cursor-pointer text-sm font-medium text-brand underline-offset-2 hover:underline disabled:opacity-50">
            Envoyer une alerte de test
          </button>
        )}
        {note && <p className={`mt-2 text-sm ${note.ok ? "text-[#1e7b3a]" : "text-red-600"}`}>{note.text}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:pt-1">
        {state === null ? (
          <span className="text-sm text-muted">Vérification…</span>
        ) : (
          <>
            <span className={`text-sm font-medium ${on ? "text-[#1e7b3a]" : "text-muted"}`}>{on ? "Activées" : "Désactivées"}</span>
            <Switch
              checked={on}
              label="Notifications sur cet appareil"
              disabled={busy || (state !== "on" && state !== "off")}
              onChange={(v) =>
                v
                  ? run(enablePush, "Notifications activées sur cet appareil.")
                  : run(async () => (await disablePush(), "off" as const), "Notifications désactivées sur cet appareil.")
              }
            />
          </>
        )}
      </div>
    </section>
  );
}

/** Ligne compacte « Alertes sur cet appareil » + interrupteur (panneau de la cloche). */
export function DevicePushToggle() {
  const [state, setState] = usePush();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (state === null || state === "unsupported") return null;
  const on = state === "on";
  const toggle = async (v: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (v) setState(await enablePush());
      else {
        await disablePush();
        setState("off");
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="border-t border-line px-4 py-2.5">
      <div className="flex items-center gap-3">
        {on ? <BellRing size={16} className="shrink-0 text-[#1e7b3a]" /> : <BellOff size={16} className="shrink-0 text-muted" />}
        <span className="min-w-0 flex-1 text-sm">Alertes sur cet appareil</span>
        <Switch checked={on} label="Alertes sur cet appareil" disabled={busy || (state !== "on" && state !== "off")} onChange={toggle} />
      </div>
      {state !== "on" && state !== "off" && <p className="mt-1 text-xs text-muted">{HINT[state]}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Bandeau discret proposé une fois, tant que l'appareil n'est ni activé ni refusé. */
export function DevicePushPrompt() {
  const pathname = usePathname();
  const [state, setState] = usePush();
  // Lu à l'initialisation : le bandeau n'existe qu'après vérification de l'appareil (état « off »).
  const [hidden, setHidden] = useState(() => typeof window === "undefined" || window.localStorage.getItem(DISMISS_KEY) === "1");
  const [busy, setBusy] = useState(false);

  if (hidden || state !== "off" || pathname === "/notifications" || pathname === "/profil" || pathname === "/messages") return null;
  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setHidden(true);
  };

  return (
    <div role="region" aria-label="Activer les notifications" className="mb-5 flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-sm">
      <BellRing size={20} className="shrink-0 text-brand" />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-medium">Ne manquez rien :</span> recevez vos commandes et messages en notification sur cet appareil.{" "}
        <Link href="/notifications?tab=reglages" className="text-muted underline">Réglages</Link>
      </p>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            setState(await enablePush());
          } catch {
            /* la carte de la page Notifications affiche le détail */
          } finally {
            setBusy(false);
            dismiss();
          }
        }}
        className="btn btn-primary shrink-0"
      >
        Activer
      </button>
      <button onClick={dismiss} aria-label="Plus tard" className="shrink-0 cursor-pointer text-muted hover:text-ink">
        <X size={18} />
      </button>
    </div>
  );
}

type Live = { title: string; body: string; url: string };

/**
 * Alerte « en direct » dans l'application : quand une notification arrive alors que
 * le site est ouvert, les compteurs se mettent à jour et un bandeau apparaît en bas.
 */
export function LiveNotificationToast({ onPush }: { onPush: () => void }) {
  const [live, setLive] = useState<Live | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const listener = (event: MessageEvent) => {
      const d = event.data as Partial<Live> & { type?: string };
      if (d?.type !== "pharma:push") return;
      onPush();
      setLive({ title: d.title ?? "PharmaConnect", body: d.body ?? "", url: d.url ?? "/notifications" });
    };
    navigator.serviceWorker.addEventListener("message", listener);
    return () => navigator.serviceWorker.removeEventListener("message", listener);
  }, [onPush]);

  useEffect(() => {
    if (!live) return;
    const t = window.setTimeout(() => setLive(null), 8000);
    return () => window.clearTimeout(t);
  }, [live]);

  if (!live) return null;
  // Rendu dans <body> : aucun conteneur de la mise en page ne peut le décaler ou le couper.
  return createPortal(
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-[#0e3b2e] px-4 py-3 text-white shadow-xl sm:bottom-6">
      <BellRing size={18} className="mt-0.5 shrink-0 text-[#d4e85c]" />
      <Link href={live.url} onClick={() => setLive(null)} className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{live.title}</p>
        {live.body && <p className="mt-0.5 line-clamp-2 text-sm text-white/80">{live.body}</p>}
      </Link>
      <button onClick={() => setLive(null)} aria-label="Fermer" className="shrink-0 cursor-pointer text-white/70 hover:text-white">
        <X size={16} />
      </button>
    </div>,
    document.body,
  );
}
