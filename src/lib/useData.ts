"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";

/** Lecture d'une ressource de l'API ; `reload` la relit après une action. */
export function useData<T>(path: string | null) {
  const [tick, setTick] = useState(0);
  const key = `${path}#${tick}`;
  // Résultat mémorisé avec la clé (chemin + rechargement) qui l'a produit : « loading » tant qu'elle diffère.
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null } | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path)
      .then((data) => live && setResult({ key, data, error: null }))
      .catch((e) => live && setResult({ key, data: null, error: errorMessage(e) }));
    return () => {
      live = false;
    };
  }, [path, key]);
  return {
    data: result?.data ?? null,
    error: result?.error ?? null,
    loading: result?.key !== key,
    reload: useCallback(() => setTick((t) => t + 1), []),
  };
}

