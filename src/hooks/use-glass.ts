"use client";

import { useCallback, useLayoutEffect, useRef } from "react";
import { loadGlass, type Destroyable, type Glass } from "@/lib/glass";

/**
 * A callback ref that mounts glass when its element connects and destroys it when the element leaves.
 * Being a ref (React 19 cleanup), it also follows elements a component library mounts later, such as
 * popups that render only while open. The content stays in React's DOM; the engine only adds decorators.
 */
export function useGlass<T extends HTMLElement>(mount: (host: T, glass: Glass) => Destroyable | void) {
  const latest = useRef(mount);
  useLayoutEffect(() => {
    latest.current = mount;
  });
  return useCallback((host: T | null) => {
    if (!host) return;
    let disposed = false;
    let handle: Destroyable | void;
    void loadGlass().then((glass) => {
      if (!disposed && host.isConnected) handle = latest.current(host, glass);
    });
    return () => {
      disposed = true;
      handle?.destroy();
    };
  }, []);
}
