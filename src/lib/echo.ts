// Temps réel (Laravel Reverb), comme dans ShopX : messages, accusés de lecture, présence.
import Echo from "laravel-echo";
import Pusher from "pusher-js";
import { API_URL, APP_ID, getToken } from "./api";

declare global {
  interface Window {
    Pusher: typeof Pusher;
  }
}

const key = process.env.NEXT_PUBLIC_REVERB_APP_KEY;

function create() {
  if (typeof window === "undefined" || !key) return null;
  window.Pusher = Pusher;
  return new Echo({
    broadcaster: "reverb",
    key,
    wsHost: process.env.NEXT_PUBLIC_REVERB_HOST ?? "127.0.0.1",
    wsPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    wssPort: Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080),
    forceTLS: false,
    enabledTransports: ["ws", "wss"],
    // Le token est relu à chaque autorisation de canal.
    channelAuthorization: {
      endpoint: `${API_URL}/broadcasting/auth`,
      transport: "ajax",
      headers: { Accept: "application/json", "X-App": APP_ID },
      headersProvider: () => ({ Authorization: `Bearer ${getToken() ?? ""}`, "X-App": APP_ID }),
    },
  });
}

/** null côté serveur ou si Reverb n'est pas configuré : la messagerie se rafraîchit alors toute seule. */
const echo = create();
export default echo;
