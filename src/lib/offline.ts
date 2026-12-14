/*
 * Mode hors connexion du site.
 * - Copie locale des dernières réponses de lecture (GET) de l'API : relues quand le réseau manque,
 *   avec leur date (« données du … »). Rangées par compte, effacées à la déconnexion.
 * - File d'envoi (« outbox ») : messages et avis écrits sans réseau, envoyés au retour de la connexion.
 * Jamais de copie locale pour la caisse, la comptabilité, les livreurs ou les clés de notification.
 */

const CACHE_PREFIX = "pc_off:";
const INDEX_KEY = "pc_off_index";
const OUTBOX_KEY = "pc_outbox";
const MAX_ENTRIES = 150;
const MAX_SIZE = 250_000; // caractères par réponse
const NEVER = /^\/(cash|shop\/cash|shop\/accounting|accounting|courier|push|products\/suggest|login|logout|register|password|two-factor)/;

export function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

function owner(): string {
  try {
    const t = localStorage.getItem("pharma_connect_token") ?? "";
    // Empreinte courte du jeton : sépare les comptes sans garder le jeton lui-même dans les clés.
    let h = 0;
    for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
    return t ? `u${(h >>> 0).toString(36)}` : "guest";
  } catch {
    return "guest";
  }
}

const keyFor = (path: string) => `${CACHE_PREFIX}${owner()}:${path}`;

export function canCache(path: string): boolean {
  return !NEVER.test(path);
}

export function saveCopy(path: string, data: unknown): void {
  if (!canCache(path)) return;
  try {
    const json = JSON.stringify({ at: Date.now(), data });
    if (json.length > MAX_SIZE) return;
    const key = keyFor(path);
    localStorage.setItem(key, json);
    const index: string[] = JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]").filter((k: string) => k !== key);
    index.push(key);
    while (index.length > MAX_ENTRIES) localStorage.removeItem(index.shift()!);
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    // mémoire pleine : on ne garde simplement pas cette copie
  }
}

export function readCopy<T>(path: string): { at: number; data: T } | null {
  try {
    const raw = localStorage.getItem(keyFor(path));
    return raw ? (JSON.parse(raw) as { at: number; data: T }) : null;
  } catch {
    return null;
  }
}

/** Efface toutes les copies locales (déconnexion, changement de compte) et le cache des pages. */
export function clearOfflineData(): void {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem(INDEX_KEY);
    localStorage.removeItem(OUTBOX_KEY);
  } catch {}
  if (typeof caches !== "undefined") caches.keys().then((ks) => ks.filter((k) => k.startsWith("pc-pages")).forEach((k) => caches.delete(k))).catch(() => {});
}

/** Prévient l'interface qu'une page affiche une copie locale (bandeau « données du … »). */
export function announceCopy(at: number): void {
  window.dispatchEvent(new CustomEvent("pc:offline-copy", { detail: at }));
}

/* ---------- File d'envoi ---------- */

export type Pending = { id: string; path: string; method: "POST"; body: unknown; label: string; at: number };

export function outbox(): Pending[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function queue(path: string, body: unknown, label: string): Pending {
  const item: Pending = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, path, method: "POST", body, label, at: Date.now() };
  localStorage.setItem(OUTBOX_KEY, JSON.stringify([...outbox(), item]));
  window.dispatchEvent(new Event("pc:outbox"));
  return item;
}

export function dropPending(id: string): void {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox().filter((p) => p.id !== id)));
  window.dispatchEvent(new Event("pc:outbox"));
}
