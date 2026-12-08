"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Tracks a CSS media query. The server snapshot is `false`, so only use the
 * result in markup that is not part of the server-rendered HTML.
 */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
