import type { LatLngLiteral } from "./geo";

/** Itinéraire renvoyé par GET /route (service de routage OpenStreetMap). */
export type RouteStep = { type: string | null; modifier: string | null; exit: number | null; name: string; distance: number; location: [number, number] };
export type Route = { distance: number; duration: number; mode: "car" | "foot"; path: [number, number][]; steps: RouteStep[] };

const DIRECTION: Record<string, string> = {
  left: "à gauche",
  right: "à droite",
  "slight left": "légèrement à gauche",
  "slight right": "légèrement à droite",
  "sharp left": "franchement à gauche",
  "sharp right": "franchement à droite",
  straight: "tout droit",
  uturn: "demi-tour",
};

const ordinal = (n: number) => (n === 1 ? "1re" : `${n}e`);

/** Consigne en français à partir de la manœuvre (le service ne fournit pas de texte). */
export function instruction(s: RouteStep): string {
  const on = s.name ? ` sur ${s.name}` : "";
  const dir = s.modifier ? DIRECTION[s.modifier] ?? s.modifier : "";
  switch (s.type) {
    case "depart":
      return `Partez${s.name ? ` par ${s.name}` : ""}`;
    case "arrive":
      return "Vous êtes arrivé à la pharmacie";
    case "roundabout":
    case "rotary":
      return `Au rond-point, prenez la ${ordinal(s.exit ?? 1)} sortie${on}`;
    case "exit roundabout":
    case "exit rotary":
      return `Sortez du rond-point${on}`;
    case "continue":
    case "new name":
      return s.modifier === "straight" || !s.modifier ? `Continuez tout droit${on}` : `Continuez ${dir}${on}`;
    case "merge":
      return `Rejoignez la voie${on}`;
    case "fork":
      return `À la bifurcation, restez ${dir}${on}`;
    case "end of road":
      return `Au bout de la route, tournez ${dir}${on}`;
    case "on ramp":
      return `Prenez la bretelle ${dir}${on}`;
    case "off ramp":
      return `Prenez la sortie ${dir}${on}`;
    default:
      if (s.modifier === "uturn") return `Faites demi-tour${on}`;
      if (s.modifier === "straight") return `Continuez tout droit${on}`;
      return `Tournez ${dir}${on}`;
  }
}

export function formatMeters(m: number) {
  const rounded = Math.max(10, Math.round(m / 10) * 10); // arrondi à 10 m d'abord : 999 m → « 1 km », pas « 1000 m »
  return rounded < 1000 ? `${rounded} m` : `${(rounded / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;
}

export function formatDuration(seconds: number) {
  const min = Math.max(1, Math.round(seconds / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

/** Distance en mètres entre deux points (haversine). */
export function meters(a: LatLngLiteral, b: LatLngLiteral) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance en mètres d'un point au tracé (projection locale, suffisante à l'échelle d'une ville). */
export function distanceToPath(p: LatLngLiteral, path: [number, number][]) {
  const k = Math.cos((p.lat * Math.PI) / 180) * 111320;
  const x = (lng: number) => lng * k;
  const y = (lat: number) => lat * 110540;
  if (path.length === 0) return Infinity;
  // Tracé réduit à un point (départ = arrivée) : distance à ce point.
  if (path.length === 1) return meters(p, { lat: path[0][0], lng: path[0][1] });
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ay, ax, by, bx] = [y(path[i - 1][0]), x(path[i - 1][1]), y(path[i][0]), x(path[i][1])];
    const [px, py] = [x(p.lng), y(p.lat)];
    const dx = bx - ax;
    const dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}
