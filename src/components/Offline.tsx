"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CloudOff, RefreshCw, Send } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { dropPending, outbox } from "@/lib/offline";
import { useAuth } from "./AuthProvider";

/* Mode hors connexion : état du réseau, bandeau, enregistrement du service worker,
 * mise en mémoire des pages utiles en urgence, envoi des messages et avis en attente. */

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** true quand l'appareil a du réseau (toujours true côté serveur). */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine !== false,
    () => true,
  );
}

function usePendingCount(): number {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("pc:outbox", cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener("pc:outbox", cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => outbox().length,
    () => 0,
  );
}

/** Service worker : pages gardées pour la consultation hors connexion (et notifications). */
function useServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
}

/** Bandeau en haut de page : hors connexion, données anciennes, envois en attente. */
export function OfflineBar() {
  useServiceWorker();
  const online = useOnline();
  const pending = usePendingCount();
  const [copyAt, setCopyAt] = useState<number | null>(null);

  useEffect(() => {
    const onCopy = (e: Event) => setCopyAt((e as CustomEvent<number>).detail);
    window.addEventListener("pc:offline-copy", onCopy);
    return () => window.removeEventListener("pc:offline-copy", onCopy);
  }, []);

  if (online && pending === 0) return null;

  const when = copyAt ? new Date(copyAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;

  return (
    <div role="status" className={`sticky top-0 z-40 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-[13px] ${online ? "bg-brand-soft text-brand" : "bg-[#3a2f00] text-[#fff4c2]"}`}>
      {!online ? (
        <>
          <CloudOff size={15} aria-hidden="true" />
          <span>
            <strong>Vous êtes hors connexion.</strong> Vous voyez les informations enregistrées sur cet appareil
            {when ? ` (données du ${when})` : ""} : elles peuvent ne plus être à jour. Réserver et commander demandent Internet.
          </span>
        </>
      ) : (
        <>
          <Send size={15} aria-hidden="true" />
          <span>
            Connexion revenue : envoi de {pending} élément{pending > 1 ? "s" : ""} en attente…
          </span>
        </>
      )}
      {!online && pending > 0 && (
        <span className="rounded-full bg-white/15 px-2 py-0.5">
          {pending} envoi{pending > 1 ? "s" : ""} en attente
        </span>
      )}
    </div>
  );
}

/**
 * Compte connecté : garde en mémoire les pages utiles en cas d'urgence (pharmacies de garde,
 * commandes) et envoie la file d'attente dès que la connexion revient.
 */
export function OfflineSync() {
  const { user } = useAuth();
  const online = useOnline();

  // Pages utiles en urgence, enregistrées dès que possible (lecture seule).
  useEffect(() => {
    if (!user || !online) return;
    const t = window.setTimeout(() => {
      api("/duty").catch(() => {});
      api("/orders").catch(() => {});
    }, 4000);
    return () => window.clearTimeout(t);
  }, [user, online]);

  // Envoi des messages et avis écrits sans réseau.
  useEffect(() => {
    if (!user || !online) return;
    let stop = false;
    (async () => {
      for (const p of outbox()) {
        if (stop) return;
        try {
          await api(p.path, p.method, p.body);
          dropPending(p.id);
          window.dispatchEvent(new CustomEvent("pc:outbox-sent", { detail: p }));
        } catch (e) {
          // Refus du serveur (texte invalide, conversation fermée…) : retiré de la file, signalé.
          const status = (e as { status?: number }).status ?? 0;
          if (status === 0) return; // toujours pas de réseau : on réessaiera
          dropPending(p.id);
          window.dispatchEvent(new CustomEvent("pc:outbox-failed", { detail: { ...p, error: errorMessage(e) } }));
        }
      }
    })();
    return () => {
      stop = true;
    };
  }, [user, online]);

  return null;
}

/** Explication sous un bouton bloqué hors connexion. */
export function OfflineHint({ children = "Cette action demande Internet : elle sera possible dès le retour de la connexion." }: { children?: React.ReactNode }) {
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#7a5a00]">
      <CloudOff size={13} aria-hidden="true" /> {children}
    </p>
  );
}

/** Contenu de la page « Vous êtes hors connexion ». */
export function OfflinePage() {
  // Page servie sans réseau : « hors connexion » par défaut (aussi dans le HTML gardé en mémoire),
  // « connexion revenue » seulement quand le navigateur l'annonce.
  const [online, setOnline] = useState(false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    // Ouverte à la main (sans « depuis ») avec du réseau : on le dit tout de suite.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- état du réseau lu une fois après l'affichage
    if (!new URLSearchParams(window.location.search).has("depuis") && navigator.onLine) setOnline(true);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return (
    <div className="mx-auto max-w-lg rounded-[20px] bg-white p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-paper text-ink/70">
        <CloudOff size={26} aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-[22px] font-semibold tracking-tight">{online ? "La connexion est revenue" : "Vous êtes hors connexion"}</h1>
      <p className="mt-2 text-sm text-muted">
        {online
          ? "Vous pouvez reprendre là où vous en étiez."
          : "Cette page n’a pas encore été ouverte sur cet appareil, elle n’est donc pas disponible sans Internet. Les pages déjà consultées restent accessibles."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          className="btn btn-primary gap-1.5"
          onClick={() => {
            // Retour à la page demandée (adresse interne au site uniquement).
            const from = new URLSearchParams(window.location.search).get("depuis") ?? "/";
            window.location.href = /^\/(?![\/\\])/.test(from) ? from : "/";
          }}
        >
          <RefreshCw size={15} /> Réessayer
        </button>
        <Link href="/garde" className="btn btn-secondary">
          Pharmacies de garde
        </Link>
        <Link href="/commandes" className="btn btn-secondary">
          Mes commandes
        </Link>
      </div>
      <p className="mt-6 text-xs text-muted">Hors connexion, vous pouvez revoir les médicaments, pharmacies et commandes déjà consultés, et écrire des messages : ils partiront au retour du réseau.</p>
    </div>
  );
}
