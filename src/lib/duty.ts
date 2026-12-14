/** Libellés des périodes de garde (heure de Brazzaville, affichées en français). */

const TIME: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const DAY: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" };

function hour(d: Date): string {
  const s = d.toLocaleTimeString("fr-FR", TIME).replace(/^0(\d)/, "$1");
  return s.endsWith(":00") ? s.replace(":00", " h") : s.replace(":", " h ");
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function dayName(d: Date, now: Date): string {
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(d, now)) return "aujourd’hui";
  if (sameDay(d, tomorrow)) return "demain";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

/** « jusqu’à demain 8 h », « jusqu’à lundi 15 décembre 8 h ». */
export function dutyUntil(endsAt: string, now = new Date()): string {
  const end = new Date(endsAt);
  return `jusqu’à ${dayName(end, now)} ${hour(end)}`;
}

/** « samedi 20 décembre, 20 h → dimanche 21 décembre, 8 h » ; même jour : « 8 h → 20 h ». */
export function dutyPeriod(startsAt: string, endsAt: string, now = new Date()): string {
  const a = new Date(startsAt);
  const b = new Date(endsAt);
  if (sameDay(a, b)) return `${dayName(a, now)}, ${hour(a)} → ${hour(b)}`;
  return `${dayName(a, now)}, ${hour(a)} → ${dayName(b, now)}, ${hour(b)}`;
}

/** Clé et titre du jour (début de la garde) pour regrouper le calendrier. */
export function dutyDay(startsAt: string, now = new Date()): { key: string; label: string } {
  const d = new Date(startsAt);
  const label = dayName(d, now);
  return {
    key: d.toDateString(),
    label: label === "aujourd’hui" || label === "demain" ? label.charAt(0).toUpperCase() + label.slice(1) : d.toLocaleDateString("fr-FR", DAY).replace(/^./, (c) => c.toUpperCase()),
  };
}
