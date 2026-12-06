import { Baby, Bandage, Bug, Citrus, Droplet, HeartPulse, Pill, SprayCan, Stethoscope, Thermometer, Utensils, Wind } from "lucide-react";

/**
 * Catégories de produits. Le backend n'a pas de champ catégorie : la pharmacie
 * la choisit dans son catalogue et elle est enregistrée en première ligne de la
 * description (« Catégorie : … »). La recherche par catégorie interroge
 * /products/search pour chaque mot-clé (le premier est contenu dans le libellé
 * enregistré) et fusionne les résultats : les produits pas encore classés sont
 * retrouvés par leur nom ou leur substance active.
 */
export const CATEGORIES = [
  { slug: "douleur", label: "Douleur et fièvre", keywords: ["douleur", "fièvre", "antalgique", "paracétamol", "ibuprofène"], icon: Thermometer },
  { slug: "paludisme", label: "Paludisme", keywords: ["palud", "artéméther", "quinine"], icon: Bug },
  { slug: "antibiotiques", label: "Antibiotiques", keywords: ["antibiotique", "amoxicilline"], icon: Pill },
  { slug: "toux", label: "Toux et rhume", keywords: ["toux", "rhume", "sirop"], icon: Wind },
  { slug: "digestion", label: "Digestion", keywords: ["digesti", "diarrhée", "estomac"], icon: Utensils },
  { slug: "vitamines", label: "Vitamines", keywords: ["vitamine"], icon: Citrus },
  { slug: "chroniques", label: "Maladies chroniques", keywords: ["chronique", "diabète", "tension"], icon: HeartPulse },
  { slug: "dermatologie", label: "Dermatologie", keywords: ["dermato", "crème", "pommade"], icon: Droplet },
  { slug: "bebe", label: "Bébé et maman", keywords: ["bébé", "nourrisson"], icon: Baby },
  { slug: "hygiene", label: "Hygiène", keywords: ["hygiène", "savon", "dentifrice"], icon: SprayCan },
  { slug: "soins", label: "Premiers soins", keywords: ["premiers soins", "pansement", "compresse", "antiseptique"], icon: Bandage },
  { slug: "materiel", label: "Matériel médical", keywords: ["matériel", "thermomètre", "tensiomètre", "seringue"], icon: Stethoscope },
] as const;

export type Category = (typeof CATEGORIES)[number];

export const categoryBySlug = (slug: string | null | undefined) => CATEGORIES.find((c) => c.slug === slug);

const PREFIX = "Catégorie : ";

/** Sépare la ligne « Catégorie : … » du reste de la description. */
export function splitCategory(description: string | null): { category: string | null; text: string } {
  const lines = (description ?? "").split("\n");
  const i = lines.findIndex((l) => l.startsWith(PREFIX));
  if (i < 0) return { category: null, text: (description ?? "").trim() };
  const category = lines[i].slice(PREFIX.length).trim();
  lines.splice(i, 1);
  return { category, text: lines.join("\n").trim() };
}

export function joinCategory(category: string, text: string): string | null {
  return [category && `${PREFIX}${category}`, text.trim()].filter(Boolean).join("\n") || null;
}
