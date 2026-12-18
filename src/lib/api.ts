import { announceCopy, clearOfflineData, isOnline, readCopy, saveCopy } from "./offline";
// Client HTTP vers l'API Laravel (Sanctum, authentification par token Bearer).

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api"
).replace(/\/$/, "");

/**
 * Même backend que ShopX : cet en-tête lui fait utiliser la base de PharmaConnect
 * (« pharmaconnect ») au lieu de celle de ShopX. Voir mon-backend/config/pharma.php.
 */
export const APP_ID = "pharmaconnect";

const TOKEN_KEY = "pharma_connect_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else {
    window.localStorage.removeItem(TOKEN_KEY);
    clearOfflineData(); // copies locales du compte qui part
  }
}

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;

  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }

  /** Premier message de validation (traduit si besoin), ou le message général. */
  get firstMessage(): string {
    const first = Object.values(this.errors)[0]?.[0];
    return translate(first ?? this.message);
  }

  /** Vrai si le champ a une erreur de validation (ex. "email"). */
  has(field: string): boolean {
    return (this.errors[field]?.length ?? 0) > 0;
  }
}

/**
 * Le backend renvoie les messages de validation Laravel en anglais (APP_LOCALE=en).
 * On traduit les plus courants ; un message inconnu est affiché tel quel.
 */
const TRANSLATIONS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^The email has already been taken\.$/, () => "Un compte existe déjà avec cette adresse e-mail."],
  [/^The (.+) has already been taken\.$/, () => "Cette valeur est déjà utilisée."],
  [/^The (.+) field is required\.$/, () => "Ce champ est obligatoire."],
  [/^The (.+) field must be a valid email address\.$/, () => "Adresse e-mail invalide."],
  [/^The (.+) field must be at least (\d+) characters\.$/, (m) => `${m[2]} caractères minimum.`],
  [/^The (.+) field must not be greater than (\d+) characters\.$/, (m) => `${m[2]} caractères maximum.`],
  [/^The (.+) field must be at least (\d+)\.$/, (m) => `La valeur doit être au moins ${m[2]}.`],
  [/^The (.+) field must be a number\.$/, () => "La valeur doit être un nombre."],
  [/^The (.+) field must be an integer\.$/, () => "La valeur doit être un nombre entier."],
  [/^The (.+) field must be a date after or equal to today\.$/, () => "La date doit être aujourd'hui ou plus tard."],
  [/^The selected (.+) is invalid\.$/, () => "Valeur invalide."],
  [/^Unauthenticated\.$/, () => "Veuillez vous connecter."],
  [/^Too Many Attempts\.$/, () => "Trop de tentatives, réessayez dans une minute."],
];

function translate(message: string): string {
  for (const [re, fr] of TRANSLATIONS) {
    const m = message.match(re);
    if (m) return fr(m);
  }
  return message;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Lectures identiques en cours (même page qui demande deux fois la même chose, compteurs, double rendu
 * de React en développement) : une seule requête part, tous reçoivent la même réponse.
 */
const inflight = new Map<string, Promise<unknown>>();

export function api<T>(path: string, method: Method = "GET", body?: unknown): Promise<T> {
  if (method !== "GET") return request<T>(path, method, body);
  const key = `${getToken() ?? ""}|${path}`;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = request<T>(path, method, body).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function request<T>(path: string, method: Method, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", "X-App": APP_ID };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  // FormData (envoi de fichier) : le navigateur pose lui-même le Content-Type multipart.
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    // Pas de réseau : relit la dernière copie locale d'une lecture.
    if (method === "GET") {
      const copy = readCopy<T>(path);
      if (copy) {
        announceCopy(copy.at);
        return copy.data;
      }
    }
    if (!isOnline()) {
      throw new ApiError(
        0,
        method === "GET"
          ? "Vous êtes hors connexion et cette page n'a pas encore été enregistrée sur cet appareil."
          : "Vous êtes hors connexion : cette action demande Internet. Réessayez quand la connexion revient.",
      );
    }
    throw new ApiError(0, `Impossible de joindre le serveur (${API_URL}). Vérifiez que le backend est démarré sur ce port.`);
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.ok && method === "GET") saveCopy(path, data);

  if (!res.ok) {
    if (res.status === 401) setToken(null);
    // Erreur de connexion MySQL côté Laravel (APP_DEBUG renvoie le détail SQL) : message clair.
    if (res.status >= 500 && typeof data?.message === "string" && data.message.includes("SQLSTATE[HY000] [2002]")) {
      throw new ApiError(res.status, "Le serveur est démarré mais sa base de données (MySQL) ne répond pas.");
    }
    const message =
      (data && typeof data.message === "string" && data.message) ||
      (res.status === 401
        ? "Veuillez vous connecter."
        : res.status === 403
          ? "Accès refusé."
          : res.status === 429
            ? "Trop de tentatives, réessayez dans une minute."
            : "Une erreur est survenue.");
    throw new ApiError(res.status, message, data?.errors ?? {});
  }

  return data as T;
}

/** Fichier binaire de l'API (PDF du reçu ou du rapport de caisse), avec le jeton de session. */
export async function apiBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = { Accept: "application/pdf, application/json", "X-App": APP_ID };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { headers });
  } catch {
    throw new ApiError(0, `Impossible de joindre le serveur (${API_URL}).`);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, (data && typeof data.message === "string" && data.message) || "Le document n’a pas pu être généré.", data?.errors ?? {});
  }
  return res.blob();
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.firstMessage;
  if (e instanceof Error) return e.message;
  return "Une erreur est survenue.";
}
