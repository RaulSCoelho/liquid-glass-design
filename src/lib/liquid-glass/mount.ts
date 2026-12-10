// mountGlass: the glass primitive. It adds a decorator (.lg-layer with .lg-highlight) as the host's first
// child, keeps the host's content and semantics untouched, and re-renders on resize, visibility and environment.
import { environment, unschedule, schedule, type GlassOptions } from "./environment";
import { render } from "./render";
import { resourceClient } from "./resources";
import { requestSceneSync } from "./scenes";
import { cancelPending, clearScene, effective, fallback, type SurfaceState } from "./surface";
import { acquireDefinitions, releaseClip, releaseDefinitions } from "./svg-defs";

export type Surface = {
  update(changes: GlassOptions): void;
  inspect(): { mode: string } & Record<string, unknown>;
  destroy(): void;
};

const mounted = new WeakMap<Element, Surface>();

export function mountGlass(host: HTMLElement, options: GlassOptions = {}): Surface {
  if (mounted.has(host)) throw new Error("Liquid Glass already mounted on this host");
  const root = host.getRootNode();
  if (!host.isConnected || (root !== document && !(root instanceof ShadowRoot))) {
    throw new Error("Mount Liquid Glass after connecting its host");
  }
  const hub = environment();
  const scope = acquireDefinitions(root as Document | ShadowRoot);
  const stopResources = resourceClient();
  const layer = document.createElement("span"), highlight = document.createElement("span");
  layer.className = "lg-layer";
  highlight.className = "lg-highlight";
  layer.setAttribute("aria-hidden", "true");
  layer.append(highlight);
  host.classList.add("lg-host");
  host.prepend(layer);
  const s: SurfaceState = { host, layer, highlight, scope, environment: hub, options,
    // One function per surface: the scheduler keys pending renders by its identity.
    render: (peekOnly) => render(s, peekOnly),
    width: 0, height: 0, near: false, visible: false, stopped: false,
    resizeDeadline: 0, lastGeometryChange: 0, settleTimer: undefined, colorDirty: true };

  layer.addEventListener("transitionrun", (event) => {
    if (event.target === layer && event.propertyName === "color") { s.colorDirty = true; schedule(s.render); }
  });
  fallback(s);
  const stopObservation = hub.watch(layer, {
    resize(rect) {
      if (s.width === rect.width && s.height === rect.height) return;
      const changed = Boolean(s.width && s.height);
      s.width = rect.width; s.height = rect.height;
      if (changed) {
        s.lastGeometryChange = performance.now();
        const o = effective(s);
        // Maps that already exist for the new size (or a nine-slice stretch) apply in this frame.
        if (o.dynamic || o.elastic || render(s, true)) { render(s); if (s.scene) requestSceneSync(); return; }
        s.resizeDeadline = performance.now() + 48;
      }
      cancelPending(s); fallback(s);
      schedule(s.render, changed ? 48 : 0);
    },
    visibility(type, value) {
      if (type === "near") s.near = value;
      else s.visible = value;
      if (!s.near && !s.visible) { cancelPending(s); fallback(s); }
      schedule(s.render);
    },
    environment() {
      if (document.hidden || hub.reduced.matches || hub.forced.matches) { cancelPending(s); fallback(s); }
      schedule(s.render);
    },
    theme() { s.colorDirty = true; },
  });

  const api: Surface = {
    update(changes) {
      if (s.stopped) return;
      if ("geometry" in changes && changes.geometry !== s.options.geometry) s.lastGeometryChange = performance.now();
      s.options = { ...s.options, ...changes };
      if (effective(s).dynamic && "geometry" in changes) { render(s); return; }
      schedule(s.render);
    },
    inspect() {
      const { active, width, height, near, visible, color, colorRgb, shape, resolvedMaterial } = s;
      let maps;
      if (active?.pack) {
        const [displaced, specular, mask] = active.pack;
        maps = active.backend ? { ...displaced, displacement: displaced.url, highlight: specular.url, mask: mask?.url,
          decodeMs: Math.max(displaced.decodeMs, specular.decodeMs) } : { mask: displaced.url };
      }
      return { mode: s.mode!, backend: s.mode, width, height, issue: s.issue, dpr: hub.dpr, near, visible,
        color: color && { ...color, rgb: colorRgb }, elastic: active?.plan && { ...active.plan },
        geometry: shape && structuredClone(shape), material: resolvedMaterial && { ...resolvedMaterial }, maps };
    },
    destroy() {
      if (s.stopped) return;
      s.stopped = true;
      unschedule(s.render);
      clearTimeout(s.settleTimer);
      stopObservation();
      cancelPending(s);
      s.active?.lease.release(); s.active = undefined;
      fallback(s);
      clearScene(s);
      stopResources();
      releaseClip(scope, s.clip);
      layer.remove();
      s.progressive?.remove();
      releaseDefinitions(root as Document | ShadowRoot, scope);
      host.classList.remove("lg-host");
      for (const name of ["--lg-color", "--lg-glaze"]) host.style.removeProperty(name);
      delete host.dataset.lgColor; delete host.dataset.lgInk;
      mounted.delete(host);
    },
  };
  mounted.set(host, api);
  return api;
}
