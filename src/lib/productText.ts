import type { Medicine } from "./types";

/**
 * Description automatique d'un médicament, à partir de sa fiche (DCI, dosage, forme, laboratoire),
 * quand ni la pharmacie ni PharmaConnect n'en ont écrit une.
 */
export function autoDescription(m: Pick<Medicine, "name" | "dci" | "dosage" | "form" | "laboratory" | "packaging" | "prescription_required">): string {
  const parts = [`${m.name}${m.dosage && !m.name.includes(m.dosage) ? ` ${m.dosage}` : ""} est un médicament`];
  if (m.dci) parts[0] += ` à base de ${m.dci}`;
  if (m.form) parts[0] += `, présenté sous forme de ${m.form.toLowerCase()}`;
  if (m.packaging) parts[0] += ` (${m.packaging})`;
  if (m.laboratory) parts[0] += `, fabriqué par le laboratoire ${m.laboratory}`;
  parts[0] += ".";
  parts.push(m.prescription_required ? "Il est délivré uniquement sur présentation d’une ordonnance." : "Il est disponible sans ordonnance.");
  return parts.join(" ");
}
