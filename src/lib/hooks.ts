import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * false pendant le rendu serveur ET pendant l'hydratation, true ensuite.
 * Permet d'afficher ce qui dépend du navigateur (session, localStorage)
 * sans écart entre le HTML serveur et le premier rendu client.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
