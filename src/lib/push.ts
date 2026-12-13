import { api } from "./api";

/**
 * Notifications sur l'appareil (Web Push) : le navigateur s'abonne auprès de son
 * service de notifications (Google, Mozilla, Apple), puis transmet l'abonnement
 * au serveur PharmaConnect, qui l'utilise pour envoyer des messages chiffrés.
 */

export type PushState =
  | "unsupported" // navigateur trop ancien, ou iPhone sans « Sur l'écran d'accueil »
  | "denied" // l'utilisateur a bloqué les notifications pour ce site
  | "unavailable" // le serveur n'a pas encore de clés VAPID
  | "off"
  | "on";

/** Clé publique VAPID (base64url) → octets attendus par pushManager.subscribe. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Libellé lisible de l'appareil, affiché nulle part ailleurs que dans la base (« Chrome sur Android »). */
export function deviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navigateur";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} sur ${os}` : browser;
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

async function serverKey(): Promise<string | null> {
  const r = await api<{ public_key: string | null; enabled: boolean }>("/push/key");
  return r.enabled && r.public_key ? r.public_key : null;
}

/** État actuel sur cet appareil. */
export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const key = await serverKey().catch(() => null);
  if (!key) return "unavailable";
  const sub = await (await registration()).pushManager.getSubscription();
  if (!sub) return "off";
  // Réenvoie l'abonnement : rattache l'appareil au compte connecté (changement de compte).
  await api("/push/subscriptions", "POST", { ...sub.toJSON(), device: deviceLabel(navigator.userAgent) }).catch(() => {});
  return "on";
}

/** Demande l'autorisation, abonne l'appareil et l'enregistre côté serveur. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const key = await serverKey();
  if (!key) return "unavailable";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) });
  await api("/push/subscriptions", "POST", { ...sub.toJSON(), device: deviceLabel(navigator.userAgent) });
  return "on";
}

/** Désabonne cet appareil (bouton « Désactiver » et déconnexion). */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await api("/push/subscriptions", "DELETE", { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

export async function sendTestPush(): Promise<void> {
  await api("/push/test", "POST");
}
