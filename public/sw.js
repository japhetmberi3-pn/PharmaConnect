/* PharmaConnect — service worker.
 * 1. Notifications sur l'appareil (Web Push) : le serveur envoie {title, body, url, tag} chiffré ;
 *    le navigateur le déchiffre et l'affiche ici comme une notification système, même site fermé.
 * 2. Hors connexion : les pages et fichiers du site sont toujours demandés au réseau d'abord
 *    (jamais de version périmée quand Internet marche) ; une copie est gardée et resservie
 *    quand le réseau manque, sinon la page « Vous êtes hors connexion ».
 *    Les données (API) sont gardées par l'application elle-même (src/lib/offline.ts). */

const PAGES = "pc-pages-v1";
const OFFLINE_URL = "/hors-ligne";
const PRECACHE = [OFFLINE_URL, "/", "/garde", "/icon-192.png", "/icon"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES);
      // Une page qui échoue ne bloque pas les autres.
      await Promise.all(PRECACHE.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => {})));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("pc-pages") && k !== PAGES).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  ),
);

/** Ce que le service worker garde : pages, fichiers du site, polices, icônes (même origine, lecture). */
function cacheable(request, url) {
  if (request.method !== "GET" || url.origin !== self.location.origin) return false;
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return false; // navigation interne de Next
  if (/^\/(_next\/webpack-hmr|__nextjs|api\/)/.test(url.pathname)) return false;
  return true;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (!cacheable(request, url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(PAGES);
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") cache.put(request, response.clone()).catch(() => {});
        return response;
      } catch {
        const copy = await cache.match(request, { ignoreSearch: request.mode === "navigate", ignoreVary: true });
        if (copy) return copy;
        // Page jamais ouverte : on renvoie vers « Vous êtes hors connexion » (à sa propre adresse,
        // pour que le site s'y retrouve), en gardant la page voulue pour « Réessayer ».
        if (request.mode === "navigate" && url.pathname !== OFFLINE_URL) {
          return Response.redirect(`${OFFLINE_URL}?depuis=${encodeURIComponent(url.pathname + url.search)}`, 302);
        }
        return Response.error();
      }
    })(),
  );
});

/** N'ouvre que des pages du site (jamais un lien externe reçu dans un message). */
function safeUrl(url) {
  return typeof url === "string" && /^\/(?![\/\\])/.test(url) ? url : "/notifications";
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "PharmaConnect";
  const url = safeUrl(data.url);

  event.waitUntil(
    (async () => {
      // Prévient les onglets ouverts : compteurs et bandeau « en direct ».
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      tabs.forEach((tab) => tab.postMessage({ type: "pharma:push", title, body: data.body || "", url }));
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icon-192.png",
        badge: "/badge-72.png",
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url },
        lang: "fr",
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const tab of tabs) {
        if (new URL(tab.url).origin === self.location.origin && "focus" in tab) {
          await tab.focus();
          if ("navigate" in tab) await tab.navigate(url).catch(() => {});
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
