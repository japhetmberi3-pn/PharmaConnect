/**
 * Lecture des horaires saisis librement par les pharmacies (« Lun-Sam 8h-20h, Dim 9h-13h », « 24h/24 7j/7 »…)
 * pour afficher « Ouvert » ou « Fermé ». Si le texte n'est pas compris, on ne devine pas : résultat null.
 */

/** Jour (0 = dimanche … 6 = samedi) → plages en minutes depuis minuit [début, fin] (fin > 1440 : après minuit). */
export type Schedule = Map<number, [number, number][]>;

const DAYS: [RegExp, number][] = [
  [/^lun/, 1],
  [/^mar/, 2],
  [/^mer/, 3],
  [/^jeu/, 4],
  [/^ven/, 5],
  [/^sam/, 6],
  [/^dim/, 0],
];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const NAMES = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const dayOf = (word: string): number | null => DAYS.find(([re]) => re.test(word))?.[1] ?? null;

/** Jours d'un morceau de texte : « lun-sam », « du lundi au samedi », « sam, dim », « tous les jours », « 7j/7 ». */
function daysIn(text: string): number[] | null {
  if (/tous les jours|7\s*j\s*\/\s*7|7\s*jours/.test(text)) return ALL;
  const found: number[] = [];
  const range = text.match(/\b([a-z]{3,9})\.?\s*(?:-|au|a)\s*([a-z]{3,9})\b/);
  if (range) {
    const a = dayOf(range[1]);
    const b = dayOf(range[2]);
    if (a !== null && b !== null) {
      for (let d = a; ; d = (d + 1) % 7) {
        found.push(d);
        if (d === b) break;
      }
    }
  }
  for (const w of text.match(/\b[a-z]{3,9}\b/g) ?? []) {
    const d = dayOf(w);
    if (d !== null && !found.includes(d)) found.push(d);
  }
  return found.length ? found : null;
}

/** Plages horaires d'un morceau : « 8h-20h », « 08:30 - 19h », « 8h à 12h30 ». */
function rangesIn(text: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(?:-|a)\s*(\d{1,2})\s*(?:h|:)?\s*(\d{2})?/g;
  for (const m of text.matchAll(re)) {
    const start = Number(m[1]) * 60 + Number(m[2] ?? 0);
    let end = Number(m[3]) * 60 + Number(m[4] ?? 0);
    if (Number(m[1]) > 24 || Number(m[3]) > 24) continue;
    if (end <= start) end += 1440; // ouvre le soir, ferme après minuit
    out.push([start, end]);
  }
  return out;
}

export function parseHours(raw: string | null | undefined): Schedule | null {
  if (!raw) return null;
  const text = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[–—]/g, "-");

  const schedule: Schedule = new Map();
  const add = (days: number[], ranges: [number, number][]) => days.forEach((d) => schedule.set(d, [...(schedule.get(d) ?? []), ...ranges]));

  if (/24\s*h?\s*\/\s*24|24\s*h\s*sur\s*24|24h24|jour et nuit/.test(text)) {
    add(daysIn(text.replace(/24\s*h?\s*\/\s*24|24\s*h\s*sur\s*24|24h24/g, "")) ?? ALL, [[0, 1440]]);
    return schedule;
  }

  const closed: number[] = [];
  let pendingDays: number[] | null = null;
  let lastDays: number[] | null = null;
  for (const part of text.split(/[;\n|]|,(?!\s*\d)|\bet\b(?=\s*[a-z])/)) {
    const days = daysIn(part);
    const ranges = rangesIn(part);
    if (/ferme/.test(part)) {
      if (days) closed.push(...days);
      continue;
    }
    if (!ranges.length) {
      // « sam, dim 9h-13h » : les jours sans horaire attendent les horaires du morceau suivant.
      if (days) pendingDays = [...(pendingDays ?? []), ...days];
      continue;
    }
    const target: number[] = days ? [...(pendingDays ?? []), ...days] : (pendingDays ?? lastDays ?? ALL);
    add(target, ranges);
    lastDays = target;
    pendingDays = null;
  }
  closed.forEach((d) => schedule.delete(d));
  return schedule.size ? schedule : null;
}

const hhmm = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h${String(r).padStart(2, "0")}` : `${h}h`;
};

export type OpeningStatus = { open: boolean; label: string };

/** « Ouvert · ferme à 20h », « Fermé · ouvre à 8h », « Fermé · ouvre lundi à 8h », « Ouvert 24h/24 ». */
export function openingStatus(raw: string | null | undefined, now: Date = new Date()): OpeningStatus | null {
  const schedule = parseHours(raw);
  if (!schedule) return null;
  const day = now.getDay();
  const minute = now.getHours() * 60 + now.getMinutes();

  // Plages en cours : celles du jour, et celles de la veille qui débordent après minuit.
  const current = [
    ...(schedule.get(day) ?? []).map(([s, e]) => [s, e] as const),
    ...(schedule.get((day + 6) % 7) ?? []).filter(([, e]) => e > 1440).map(([s, e]) => [s - 1440, e - 1440] as const),
  ].find(([s, e]) => minute >= s && minute < e);
  if (current) {
    if (current[0] <= 0 && current[1] >= 1440 && [...schedule.values()].every((r) => r.some(([s, e]) => s === 0 && e >= 1440)) && schedule.size === 7) {
      return { open: true, label: "Ouvert 24h/24" };
    }
    return { open: true, label: `Ouvert · ferme à ${hhmm(current[1])}` };
  }

  // Prochaine ouverture, sur les 7 prochains jours.
  for (let i = 0; i < 7; i++) {
    const d = (day + i) % 7;
    const next = (schedule.get(d) ?? []).map(([s]) => s).filter((s) => i > 0 || s > minute).sort((a, b) => a - b)[0];
    if (next !== undefined) {
      const when = i === 0 ? "" : i === 1 ? "demain " : `${NAMES[d]} `;
      return { open: false, label: `Fermé · ouvre ${when}à ${hhmm(next)}` };
    }
  }
  return { open: false, label: "Fermé" };
}
