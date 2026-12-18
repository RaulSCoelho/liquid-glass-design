"use client";

import { useCallback, useLayoutEffect, useRef, type Ref } from "react";
import { loadGlass, type Destroyable, type Glass, type GlassOptions } from "@/lib/glass";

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
      if (disposed || !host.isConnected) return;
      handle = latest.current(host, glass);
      delete host.dataset.lgError;
    }).catch(() => {
      if (!disposed && host.isConnected) host.dataset.lgError = "mount";
    });
    return () => {
      disposed = true;
      delete host.dataset.lgError;
      handle?.destroy();
    };
  }, []);
}

/** React 19 callback refs can supply their own teardown. */
export function connectRef<T>(ref: Ref<T> | undefined, element: T) {
  if (typeof ref === "function") {
    const release = ref(element);
    return typeof release === "function" ? release : () => { ref(null); };
  }
  if (ref) {
    ref.current = element;
    return () => { ref.current = null; };
  }
}

type GlassController = Destroyable & { update(options: GlassOptions): void };

/** Update the mounted instance and retain the public React ref contract. */
export function useGlassOptions<T extends HTMLElement>(
  mount: (host: T, engine: Glass, options: GlassOptions) => GlassController | undefined,
  getOptions: (element: T) => GlassOptions,
  outer?: Ref<T>,
) {
  const mounted = useRef<{ host: T; controller: GlassController; options: GlassOptions }>(null);
  const attach = useGlass<T>((host, glass) => {
    const options = getOptions(host);
    const controller = mount(host, glass, options);
    if (!controller) return;
    mounted.current = { host, controller, options };
    return { destroy() { mounted.current = null; controller.destroy(); } };
  });
  useLayoutEffect(() => {
    const current = mounted.current;
    if (!current) return;
    const options = getOptions(current.host);
    const keys = new Set([...Object.keys(current.options), ...Object.keys(options)]) as Set<keyof GlassOptions>;
    if ([...keys].every((key) => Object.is(options[key], current.options[key]))) return;
    current.options = options;
    current.controller.update(options);
  });
  return useCallback((element: T | null) => {
    if (!element) return;
    const release = attach(element);
    const releaseOuter = connectRef(outer, element);
    return () => {
      release?.();
      releaseOuter?.();
    };
  }, [attach, outer]);
}

export function useGlassSurface<T extends HTMLElement>(getOptions: (element: T) => GlassOptions, outer?: Ref<T>) {
  return useGlassOptions((host, engine, options) => {
    const surface = engine.mountGlass(host, options);
    return { destroy: surface.destroy, update: (next) => surface.update(next, { replace: true }) };
  }, getOptions, outer);
}
