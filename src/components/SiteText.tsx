"use client";

import { useSiteInfo } from "@/lib/site";
import { textFor, type TextKey } from "@/lib/texts";

/** Texte modifiable du site (back-office → Textes du site), pour les composants serveur : <T k="home.subtitle" />. */
export function T({ k }: { k: TextKey }) {
  return <>{textFor(k, useSiteInfo()?.texts)}</>;
}
