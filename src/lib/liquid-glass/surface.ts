// Per-surface state and the paint steps a render applies to the decorator (.lg-layer):
// clip, fallback, colour, progressive blur, SVG scene copy, GPU backend and optical maps.
import { colorToRgb, resolveGlassColor, type GlassColor } from "./color";
import { defaults, schedule, type GlassOptions, type Hub } from "./environment";
import { resolveGeometry, type ElasticPlan, type Shape } from "./geometry";
import { gpu, gpuShapes, loadGpu } from "./gpu";
import type { Material } from "./optics";
import type { MapAsset, MapLease } from "./resources";
import { removeScene, requestSceneSync, scenePaint, scenes, watchCssMotion, type SceneEntry, type ScenePaintStyle } from "./scenes";
import { acquireClip, releaseClip, releaseFilter, selectFilter, unionClip, type Clip, type Definitions, type Filter, type FilterSpec } from "./svg-defs";
import type { GpuSurface, PixelSource } from "./webgl";

export type Backend = { kind: "webgl" | "scene" | "optical"; source?: Element };
export type Candidate = {
  key: string;
  lease: MapLease;
  pack?: MapAsset[];
  geometryKey: string;
  plan: ElasticPlan | null;
  backend: Backend | null;
  clipShape: Shape;
  maskUrl?: string;
  error?: unknown;
};
type Scene = SceneEntry & { node: HTMLSpanElement; key: string; pad: number; side: number; paint: ScenePaintStyle };

export type SurfaceState = {
  host: HTMLElement;
  layer: HTMLSpanElement;
  highlight: HTMLSpanElement;
  scope: Definitions;
  environment: Hub;
  options: GlassOptions;
  render: (peekOnly?: boolean) => boolean;
  width: number;
  height: number;
  near: boolean;
  visible: boolean;
  stopped: boolean;
  resizeDeadline: number;
  lastGeometryChange: number;
  settleTimer: ReturnType<typeof setTimeout> | undefined;
  colorDirty: boolean;
  shape?: Shape;
  shapeOption?: unknown;
  shapeWidth?: number;
  shapeHeight?: number;
  clip?: Clip;
  filter?: Filter;
  mode?: string;
  issue?: string;
  resolvedMaterial?: Material;
  active?: Candidate;
  pending?: Candidate;
  color?: GlassColor | null;
  colorRgb?: number[] | null;
  scene?: Scene;
  progressive?: HTMLSpanElement;
  gpuSurface?: GpuSurface;
  gpuEntry?: SceneEntry;
  gpuRejectedSource?: Element;
  sourceWatch?: { element: Element; disconnect(): void };
};

export const effective = (s: SurfaceState): GlassOptions => ({ ...defaults, ...s.options });

export function style(node: HTMLElement, key: string, value: string) {
  if (node.style.getPropertyValue(key) !== value) node.style.setProperty(key, value);
}

export function setMode(s: SurfaceState, next: string) {
  if (s.mode !== next) {
    s.mode = next;
    s.layer.dataset.lgMode = next;
  }
}

// Clip, border radius or coverage mask for the decorator, from the shape being shown.
export function applyClip(s: SurfaceState, source: Shape, maskUrl?: string, shaded = false) {
  const { layer, scope } = s;
  const nextClip = acquireClip(scope, source);
  // A union without its coverage mask (offscreen, reduced transparency, forced colours)
  // clips to the plain union of its boxes instead of painting the whole host rectangle.
  // The GPU shader already covers the smooth union: a hard clip there would cut its bridges.
  const hardUnion = !shaded && source.mask && !maskUrl && source.analytic?.union;
  style(layer, "clip-path", hardUnion ? unionClip(hardUnion) : (nextClip?.url ?? "none"));
  style(layer, "border-radius", source.radiusCss ?? "0");
  releaseClip(scope, s.clip);
  s.clip = nextClip;
  if (maskUrl) {
    style(layer, "mask-image", 'url("' + maskUrl + '")'); style(layer, "-webkit-mask-image", 'url("' + maskUrl + '")');
    style(layer, "mask-size", "100% 100%"); style(layer, "-webkit-mask-size", "100% 100%");
  } else if (layer.style.maskImage || layer.style.getPropertyValue("-webkit-mask-image")) {
    for (const name of ["mask-image", "-webkit-mask-image", "mask-size", "-webkit-mask-size"]) layer.style.removeProperty(name);
  }
  if (s.progressive) for (const name of ["clip-path", "border-radius"]) style(s.progressive, name, layer.style.getPropertyValue(name));
}

export function trackSource(s: SurfaceState, source: Element | null) {
  if (s.sourceWatch?.element === source) return;
  s.sourceWatch?.disconnect();
  s.sourceWatch = undefined;
  s.gpuRejectedSource = undefined;
  if (!source) return;
  const controller = new AbortController();
  const invalidate = () => {
    if (s.stopped || s.sourceWatch?.element !== source) return;
    s.gpuRejectedSource = undefined;
    schedule(s.render);
  };
  for (const type of ["load", "loadeddata", "emptied", "error"]) source.addEventListener(type, invalidate, { signal: controller.signal });
  const mutations = new MutationObserver(invalidate);
  const picture = source.parentElement?.closest("picture");
  mutations.observe(picture ?? source, { attributes: true, subtree: Boolean(picture), childList: Boolean(picture) });
  for (let ancestor = (picture ?? source).parentElement; ancestor; ancestor = ancestor.parentElement) {
    mutations.observe(ancestor, { attributes: true, attributeFilter: ["class", "style", "data-theme", "dir"] });
  }
  s.sourceWatch = { element: source, disconnect() { controller.abort(); mutations.disconnect(); } };
}

export function clearScene(s: SurfaceState) {
  if (!s.scene) return;
  removeScene(s.scene);
  s.scene.node.remove();
  s.scene = undefined;
}

export function clearGpu(s: SurfaceState) {
  if (!s.gpuSurface) return;
  if (s.gpuEntry) removeScene(s.gpuEntry);
  s.gpuSurface.detach();
  s.gpuSurface = s.gpuEntry = undefined;
}

export function fallback(s: SurfaceState, preserveMask = true) {
  const o = effective(s);
  const { environment, layer, highlight } = s;
  const solid = o.mode === "solid" || environment.reduced.matches || environment.forced.matches || !environment.canBlur;
  setMode(s, solid ? "solid" : "blur");
  layer.style.removeProperty("--lg-filter");
  clearScene(s);
  clearGpu(s);
  for (const name of ["background-image", "border-image", "border-image-source", "border-image-slice", "border-image-width", "border-style", "border-width"])
    highlight.style.removeProperty(name);
  releaseFilter(s.scope, s.filter);
  s.filter = undefined;
  // A fused silhouette keeps its coverage mask in fallback; analytic shapes keep their clip.
  const keepMask = preserveMask && s.shape?.mask && s.active?.clipShape === s.shape && s.active.maskUrl;
  if (s.shape) applyClip(s, s.shape, keepMask || undefined);
  if (!keepMask) { s.active?.lease.release(); s.active = undefined; }
}

export function cancelPending(s: SurfaceState) {
  s.pending?.lease.release();
  s.pending = undefined;
}

export function prepareShape(s: SurfaceState, o: GlassOptions) {
  if (s.shape && s.shapeOption === o.geometry && s.shapeWidth === s.width && s.shapeHeight === s.height) return;
  s.shape = resolveGeometry(o.geometry, s.width, s.height);
  s.shapeOption = o.geometry; s.shapeWidth = s.width; s.shapeHeight = s.height;
  if (!s.active) applyClip(s, s.shape);
}

export function applyColor(s: SurfaceState, o: GlassOptions) {
  const { host, layer } = s;
  const next = resolveGlassColor(o.color);
  if (next?.css !== s.color?.css) {
    s.color = next; s.colorDirty = true;
    if (next) {
      style(host, "--lg-color", next.css);
      host.dataset.lgColor = next.name;
      layer.dataset.lgColored = "";
    } else {
      host.style.removeProperty("--lg-color");
      delete host.dataset.lgColor;
      delete layer.dataset.lgColored;
    }
  }
  if (s.color) {
    if (Number.isFinite(o.tint)) style(host, "--lg-glaze", String(Math.min(1, Math.max(0, o.tint!))));
    else host.style.removeProperty("--lg-glaze");
    if (o.ink === "auto" || o.ink === undefined) host.dataset.lgInk = "auto"; else delete host.dataset.lgInk;
  }
  if (s.color && s.colorDirty) {
    s.colorRgb = colorToRgb(getComputedStyle(layer).columnRuleColor);
    s.colorDirty = false;
  }
}

export function ensureProgressive(s: SurfaceState, o: GlassOptions) {
  const config = o.progressive;
  if (!config) { s.progressive?.remove(); s.progressive = undefined; return; }
  if (!s.progressive) {
    s.progressive = document.createElement("span");
    s.progressive.className = "lg-progressive";
    s.progressive.setAttribute("aria-hidden", "true");
    s.layer.after(s.progressive);
  }
  const direction = config.direction ?? "to bottom";
  style(s.progressive, "--lg-progressive-blur", (config.blur ?? 12) + "px");
  style(s.progressive, "--lg-progressive-mask", "linear-gradient(" + direction + ", transparent " + (config.start ?? 0.35) * 100 + "%, #000 " + (config.end ?? 1) * 100 + "%)");
}

function ensureScene(s: SurfaceState, source: Element, pad: number, side: number) {
  const { layer, highlight } = s;
  if (s.scene && s.scene.source !== source) clearScene(s);
  const computed = getComputedStyle(source);
  const paint: ScenePaintStyle = { objectFit: computed.objectFit, objectPosition: computed.objectPosition,
    backgroundImage: computed.backgroundImage, backgroundSize: computed.backgroundSize,
    backgroundPositionX: computed.backgroundPositionX, backgroundPositionY: computed.backgroundPositionY,
    backgroundRepeat: computed.backgroundRepeat, backgroundColor: computed.backgroundColor };
  if (!s.scene) {
    const node = document.createElement("span");
    node.className = "lg-scene";
    layer.insertBefore(node, highlight);
    s.scene = { node, source, paint, key: "", pad: NaN, side: NaN,
      measure() {
        if (!node.isConnected || !s.scene) return null;
        const scene = s.scene;
        const b = source.getBoundingClientRect(), l = layer.getBoundingClientRect();
        const scaleX = l.width / (layer.offsetWidth || 1) || 1, scaleY = l.height / (layer.offsetHeight || 1) || 1;
        const image = source instanceof HTMLImageElement ? [source.currentSrc || source.src, source.naturalWidth, source.naturalHeight] : null;
        return () => {
          if (s.scene !== scene) return;
          const dx = (b.left - l.left) / scaleX + scene.pad, dy = (b.top - l.top) / scaleY + scene.pad;
          const w = b.width / scaleX, h = b.height / scaleY;
          const box = [dx, dy, w, h, scene.side, scaleX, scaleY].map((v) => v.toFixed(3));
          const key = JSON.stringify([box, scene.paint, image]);
          if (key === scene.key) return;
          scene.key = key;
          const p = scenePaint(source, scene.paint, dx, dy, w, h, scene.side, scaleX, scaleY);
          style(node, "background-image", p.image); style(node, "background-repeat", p.repeat);
          style(node, "background-size", p.size); style(node, "background-position", p.position);
        };
      } };
    scenes.add(s.scene);
    watchCssMotion();
  }
  const scene = s.scene;
  scene.paint = paint;
  if (scene.pad !== pad || scene.side !== side) {
    scene.pad = pad; scene.side = side; scene.key = "";
    style(scene.node, "left", -pad + "px"); style(scene.node, "top", -pad + "px");
    style(scene.node, "width", side + "px"); style(scene.node, "height", side + "px");
    scene.measure()?.();
  } else requestSceneSync();
}

export function renderGpu(s: SurfaceState, o: GlassOptions, material: Material, source: PixelSource) {
  const { layer, highlight, host, width, height } = s;
  if (gpu === undefined) {
    void loadGpu().then(() => { if (!s.stopped) schedule(s.render); });
    if (s.mode !== "webgl") { cancelPending(s); fallback(s); }
    return;
  }
  cancelPending(s);
  s.active?.lease.release(); s.active = undefined;
  releaseFilter(s.scope, s.filter); s.filter = undefined;
  layer.style.removeProperty("--lg-filter");
  clearScene(s);
  if (s.gpuSurface && s.gpuEntry?.source !== source) clearGpu(s);
  if (!s.gpuSurface) {
    setMode(s, "blur");
    const surface = gpu?.attachGpuSurface(layer, highlight, {
      ready() {
        if (s.stopped || s.gpuSurface !== surface || !s.shape) return;
        applyClip(s, s.shape, undefined, true);
        setMode(s, "webgl");
      },
      failed(error) {
        if (s.stopped || s.gpuSurface !== surface) return;
        s.gpuRejectedSource = source;
        s.issue = error instanceof Error ? error.message : "GPU source could not be rendered";
        fallback(s, false);
        schedule(s.render);
      },
    }) ?? undefined;
    if (!surface) { fallback(s); return; }
    s.gpuSurface = surface;
    s.gpuEntry = { source, node: layer, measure() {
      if (!s.gpuSurface || !layer.isConnected) return null;
      const b = source.getBoundingClientRect(), l = layer.getBoundingClientRect();
      const sx = l.width / (layer.offsetWidth || 1) || 1, sy = l.height / (layer.offsetHeight || 1) || 1;
      return () => s.gpuSurface?.align({ width: b.width / sx, height: b.height / sy }, (l.left - b.left) / sx, (l.top - b.top) / sy);
    } };
    scenes.add(s.gpuEntry); watchCssMotion();
    s.gpuEntry.measure()?.();
  } else requestSceneSync();
  const bezel = Math.min(material.bezel, Math.min(width, height) / 2);
  const tint = colorToRgb(getComputedStyle(host).getPropertyValue("--lg-tint").trim() || "white") ?? [1, 1, 1];
  const strength = o.transmit ?? 0.5;
  const colored = s.color && s.colorRgb ? s.colorRgb : null;
  s.gpuSurface.update({ width, height, dpr: s.environment.dpr, ...gpuShapes(s.shape, width, height)!, material, bezel, source, live: o.live,
    glaze: colored ? [...colored, Number.isFinite(o.tint) ? o.tint! : 0.5] : [...tint, material.tintOpacity],
    transmit: colored ? colored.map((c) => 1 + (c - 1) * strength) : [1, 1, 1] });
  applyClip(s, s.shape!, undefined, s.mode === "webgl");
  s.resolvedMaterial = material;
}

export function applyOptics(s: SurfaceState, o: GlassOptions, candidate: Candidate, material: Material) {
  const { layer, highlight, width, height } = s;
  const [displacement, specular, mask] = candidate.pack!;
  const plan = candidate.plan, gain = displacement.scale * material.refraction;
  const spec: FilterSpec = { asset: displacement, width, height, gain, material, elastic: plan,
    tone: material.brightness !== 1 || material.contrast !== 1,
    transmit: s.color && s.colorRgb && (o.transmit ?? 0.5) > 0 ? [...s.colorRgb.map((c) => +c.toFixed(3)), o.transmit ?? 0.5] : null,
    dispersion: material.dispersion > 0, units: "user", unit: 1, offset: 0 };
  if (candidate.backend!.kind === "scene") {
    const pad = Math.ceil(3 * material.blur + gain / 2) + 2;
    const side = Math.ceil(Math.max(width, height)) + 2 * pad;
    // A square filtered element makes objectBoundingBox scaling identical in every engine.
    Object.assign(spec, { units: "obb", unit: side, offset: pad });
    ensureScene(s, candidate.backend!.source!, pad, side);
    s.filter = selectFilter(s.scope, s.filter, spec);
    style(s.scene!.node, "filter", s.filter.url);
    layer.style.removeProperty("--lg-filter");
    setMode(s, "scene");
  } else {
    clearScene(s);
    s.filter = selectFilter(s.scope, s.filter, spec);
    style(layer, "--lg-filter", s.filter.url);
    setMode(s, "optical");
  }
  if (plan) {
    const sx = specular.cols / plan.width, sy = specular.rows / plan.height;
    const capX = plan.sliceX ? plan.capX : 0, capY = plan.sliceY ? plan.capY : 0;
    highlight.style.removeProperty("background-image");
    style(highlight, "border-style", "solid"); style(highlight, "border-width", "0");
    style(highlight, "border-image-source", 'url("' + specular.url + '")');
    style(highlight, "border-image-slice", [capY * sy, capX * sx, capY * sy, capX * sx].map((v) => +v.toFixed(3)).join(" ") + " fill");
    style(highlight, "border-image-width", capY + "px " + capX + "px");
  } else {
    for (const name of ["border-image-source", "border-image-slice", "border-image-width", "border-style", "border-width"])
      highlight.style.removeProperty(name);
    style(highlight, "background-image", 'url("' + specular.url + '")');
  }
  style(highlight, "opacity", String(material.specular));
  applyClip(s, candidate.clipShape, mask?.url);
  s.resolvedMaterial = material;
}
