// Shared environment for every mounted surface: capabilities, observers, application defaults
// and the frame-budgeted render scheduler.
import type { GeometryOption } from "./geometry";
import type { MaterialOption } from "./optics";
import { cancelSceneSync, requestSceneSync } from "./scenes";

export type SceneOption = Element | { source?: Element | null } | null | undefined;
export type ProgressiveOption = { direction?: string; blur?: number; start?: number; end?: number };
export type GlassOptions = {
  geometry?: GeometryOption;
  material?: MaterialOption;
  color?: unknown;
  tint?: number;
  ink?: string;
  transmit?: number;
  mode?: string;
  backend?: string;
  scene?: SceneOption;
  dynamic?: boolean;
  elastic?: boolean;
  quality?: string;
  progressive?: ProgressiveOption | false | null;
  live?: boolean;
  backdropVerified?: boolean;
  onRender?: () => void;
};
export type Handlers = {
  resize(rect: DOMRectReadOnly): void;
  visibility(type: "near" | "visible", value: boolean): void;
  environment(): void;
  theme?(): void;
};
export type Hub = {
  reduced: MediaQueryList;
  forced: MediaQueryList;
  dpr: number;
  canBlur: boolean;
  canOptical: boolean;
  canScene: boolean;
  watch(layer: Element, handlers: Handlers): () => void;
};

export const observed = new Map<Element, Handlers>();
export const defaults: GlassOptions = {};
const updates = new Map<() => unknown, number>();
let hub: Hub | undefined, frame = 0, timer: ReturnType<typeof setTimeout> | 0 = 0;
/** Per scheduled render, the host whose document backdrop it will check (null when it cannot pick it). */
export const renderHosts = new WeakMap<() => unknown, () => HTMLElement | null>();
let frameVerdicts: Map<HTMLElement, boolean> | undefined;

// Most website specimens sample content outside their host. An intervening backdrop
// root changes that source, so leave those contexts in the legible fallback.
const backdropProperties = new Set(["opacity", "filter", "backdrop-filter", "-webkit-backdrop-filter",
  "clip-path", "mask", "mask-image", "mask-border", "mask-border-source", "mix-blend-mode"]);
function backdropParent(node: Element): Element | null {
  const parent = node.assignedSlot ?? node.parentNode;
  return parent instanceof ShadowRoot ? parent.host : parent instanceof Element ? parent : null;
}

function readSamplesDocument(host: HTMLElement) {
  for (let node: Element | null = host; node && node !== document.documentElement; node = backdropParent(node)) {
    const style = getComputedStyle(node);
    const nonempty = (name: string) => {
      const value = style.getPropertyValue(name);
      return value && value !== "none";
    };
    if (Number(style.opacity) < 1 || style.mixBlendMode !== "normal" ||
        ["filter", "backdrop-filter", "-webkit-backdrop-filter", "clip-path", "mask-image", "mask-border-source"].some(nonempty) ||
        style.willChange.split(",").some((name) => backdropProperties.has(name.trim()))) return false;
  }
  return true;
}

/** Whether the host's backdrop reaches the document; inside a flush, the verdict read before any write. */
export const samplesDocument = (host: HTMLElement) => frameVerdicts?.get(host) ?? readSamplesDocument(host);

export const notifyEnvironment = () => { for (const info of observed.values()) info.environment(); };

// Application-wide defaults (for example the verified backdrop capability), merged under
// per-surface options. Changing them re-renders every mounted surface.
export function configureGlass(next: GlassOptions = {}) {
  Object.assign(defaults, next);
  notifyEnvironment();
}

function requestFlush() {
  if (frame || !updates.size) return;
  let soonest = Infinity;
  for (const time of updates.values()) soonest = Math.min(soonest, time);
  clearTimeout(timer);
  timer = 0;
  const wait = soonest - performance.now();
  if (wait > 8) timer = setTimeout(requestFlush, wait);
  else frame = requestAnimationFrame(flush);
}

/** Renders run in animation frames, at most ~6 ms of work per frame; a delay postpones one. */
export function schedule(render: () => unknown, delay = 0) {
  updates.set(render, performance.now() + delay);
  if (!frame && (!timer || !delay)) requestFlush();
}

export function unschedule(render: () => unknown) {
  updates.delete(render);
}

function flush() {
  frame = 0;
  const started = performance.now();
  // Read phase: one style flush for the frame instead of one per surface between writes.
  frameVerdicts = new Map();
  for (const [render, ready] of updates) {
    const host = ready <= started ? renderHosts.get(render)?.() : null;
    if (host?.isConnected) frameVerdicts.set(host, readSamplesDocument(host));
  }
  try {
    for (const [render, ready] of updates) {
      if (ready > started) continue;
      updates.delete(render);
      render();
      if (performance.now() - started >= 6) break;
    }
  } finally {
    frameVerdicts = undefined;
  }
  requestFlush();
}

export const environment = () => (hub ??= startHub());

function startHub(): Hub {
  const reduced = matchMedia("(prefers-reduced-transparency: reduce)");
  const forced = matchMedia("(forced-colors: active)");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const notify = notifyEnvironment;
  const themed = () => { for (const info of observed.values()) info.theme?.(); notify(); };
  let resolutionQuery: MediaQueryList | undefined;
  const dprChanged = () => {
    resolutionQuery?.removeEventListener("change", dprChanged);
    state.dpr = window.devicePixelRatio;
    resolutionQuery = matchMedia("(resolution: " + state.dpr + "dppx)");
    resolutionQuery.addEventListener("change", dprChanged);
    notify();
  };
  const viewportChanged = () => { if (state.dpr !== window.devicePixelRatio) dprChanged(); requestSceneSync(); };
  const resize = new ResizeObserver((records) => {
    for (const record of records) observed.get(record.target)?.resize(record.contentRect);
  });
  const hasIntersection = typeof IntersectionObserver === "function";
  const near = hasIntersection ? new IntersectionObserver((records) => {
    for (const record of records) observed.get(record.target)?.visibility("near", record.isIntersecting);
  }, { rootMargin: "192px" }) : null;
  const visible = hasIntersection ? new IntersectionObserver((records) => {
    for (const record of records) observed.get(record.target)?.visibility("visible", record.isIntersecting);
  }) : null;
  const state: Hub = { reduced, forced, dpr: window.devicePixelRatio,
    canBlur: CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)"),
    canOptical: CSS.supports("backdrop-filter", "url(#lg-probe)"),
    canScene: CSS.supports("filter", "url(#lg-probe)"),
    watch(layer, handlers) {
      observed.set(layer, handlers);
      resize.observe(layer);
      near?.observe(layer);
      visible?.observe(layer);
      if (!near) handlers.visibility("near", true);
      return () => {
        observed.delete(layer);
        resize.unobserve(layer);
        near?.unobserve(layer);
        visible?.unobserve(layer);
        if (observed.size) return;
        resize.disconnect(); near?.disconnect(); visible?.disconnect();
        document.removeEventListener("visibilitychange", notify);
        window.removeEventListener("resize", viewportChanged);
        window.removeEventListener("scroll", requestSceneSync, { capture: true });
        reduced.removeEventListener("change", notify); forced.removeEventListener("change", notify);
        dark.removeEventListener("change", themed);
        resolutionQuery?.removeEventListener("change", dprChanged);
        clearTimeout(timer); timer = 0;
        if (frame) cancelAnimationFrame(frame);
        cancelSceneSync();
        frame = 0;
        hub = undefined;
      };
    } };
  window.addEventListener("resize", viewportChanged);
  window.addEventListener("scroll", requestSceneSync, { capture: true, passive: true });
  document.addEventListener("visibilitychange", notify);
  reduced.addEventListener("change", notify);
  forced.addEventListener("change", notify);
  dark.addEventListener("change", themed);
  dprChanged();
  return state;
}
