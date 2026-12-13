/* PharmaConnect — service worker des notifications sur l'appareil (Web Push).
 * Le serveur envoie {title, body, url, tag} chiffré ; le navigateur le déchiffre
 * et l'affiche ici comme une notification système, même site fermé. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
