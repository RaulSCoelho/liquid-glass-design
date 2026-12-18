// Scene alignment: surfaces that refract a known pixel source (SVG scene filter or GPU) keep a
// copy of that source aligned with their own box. Alignment is batched: measure all, then write all.

export type SceneEntry = {
  node: Element;
  source: Element;
  /** Reads layout and returns the write to apply, or null when the entry is gone. */
  measure(): (() => void) | null;
};

export const scenes = new Set<SceneEntry>();
let sceneFrame = 0;

// Scene alignment: measure every scene surface, then write every offset (no interleaving).
export function syncScenes() {
  if (!scenes.size) return;
  const reads = [...scenes].map((scene) => scene.measure());
  for (const write of reads) write?.();
}

export function requestSceneSync() {
  if (sceneFrame || !scenes.size) return;
  sceneFrame = requestAnimationFrame(() => { sceneFrame = 0; syncScenes(); });
}

export function cancelSceneSync() {
  if (sceneFrame) cancelAnimationFrame(sceneFrame);
  sceneFrame = 0;
  cssWatch?.abort();
  cssWatch = undefined;
  cancelAnimationFrame(cssFrame);
  cssFrame = 0;
  cssMotion.clear();
}

// CSS-driven motion (a component library's transitions or keyframes) moves scene hosts without a JS
// frame callback: while a geometric transition or animation runs on a scene host, its source or an
// ancestor of either, scenes re-align every frame. JS-driven motion calls syncScenes() itself.
const cssMotion = new Map<Node, Map<string, number>>();
let cssFrame = 0, cssWatch: AbortController | undefined;
let sceneRemoved = false;
const hasSceneUnder = (target: Node) => [...scenes].some((scene) => target.contains(scene.node) || target.contains(scene.source));
export function removeScene(entry: SceneEntry) {
  if (scenes.delete(entry)) sceneRemoved = true;
}
function cssMotionLoop() {
  cssFrame = 0;
  for (const target of cssMotion.keys()) {
    if (!target.isConnected || (sceneRemoved && !hasSceneUnder(target))) cssMotion.delete(target);
  }
  sceneRemoved = false;
  if (!cssMotion.size || !scenes.size) return;
  syncScenes();
  cssFrame = requestAnimationFrame(cssMotionLoop);
}
export function watchCssMotion() {
  if (cssWatch || typeof document === "undefined") return;
  cssWatch = new AbortController();
  const options = { capture: true, signal: cssWatch.signal };
  type MotionEvent = Event & { propertyName?: string; animationName?: string; pseudoElement?: string };
  const eventKey = ({ propertyName, animationName, pseudoElement }: MotionEvent) =>
    `${propertyName ? "transition" : "animation"}:${propertyName ?? animationName}:${pseudoElement ?? ""}`;
  const start = (event: MotionEvent) => {
    const target = event.target;
    if (!(target instanceof Node) || /color|opacity|shadow|outline|filter/.test(event.propertyName ?? "") || !hasSceneUnder(target)) return;
    const runs = cssMotion.get(target) ?? new Map<string, number>();
    const key = eventKey(event);
    runs.set(key, (runs.get(key) ?? 0) + 1);
    cssMotion.set(target, runs);
    if (!cssFrame) cssFrame = requestAnimationFrame(cssMotionLoop);
  };
  const end = (event: MotionEvent) => {
    const target = event.target;
    if (!(target instanceof Node)) return;
    const runs = cssMotion.get(target);
    const key = eventKey(event), count = runs?.get(key);
    if (!runs || !count) return;
    if (count === 1) runs.delete(key); else runs.set(key, count - 1);
    if (!runs.size) cssMotion.delete(target);
    requestSceneSync();
  };
  for (const type of ["transitionrun", "animationstart"]) document.addEventListener(type, start, options);
  for (const type of ["transitionend", "transitioncancel", "animationend", "animationcancel"]) document.addEventListener(type, end, options);
}

// Scene paint helpers. WebKit sizes objectBoundingBox from overflowing descendants, so the
// filtered square paints the source as its own background instead of holding a larger copy.
const splitLayers = (list: string) => {
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && !depth) { out.push(list.slice(start, i).trim()); start = i + 1; }
  }
  out.push(list.slice(start).trim());
  return out;
};
// A computed offset as percent + px ("50%", "10px", "calc(100% - 10px)").
export function offsetParts(token: string) {
  let percent = 0, px = 0;
  for (const [, sign, number, unit] of token.matchAll(/([+-]?)\s*([\d.]+)(%|px)/g)) {
    const value = (sign === "-" ? -1 : 1) * Number(number);
    if (unit === "%") percent += value; else px += value;
  }
  return { percent, px };
}

/** The computed paint of a scene source, refreshed when the source is invalidated. */
export type ScenePaintStyle = Pick<CSSStyleDeclaration, "objectFit" | "objectPosition" | "backgroundImage" | "backgroundSize"
  | "backgroundPositionX" | "backgroundPositionY" | "backgroundRepeat" | "backgroundColor">;

// Background layers that reproduce the source's painting at (x,y,w,h) inside a square of side.
export function scenePaint(source: Element, computed: ScenePaintStyle, x: number, y: number, w: number, h: number, side: number, scaleX = 1, scaleY = 1) {
  if (source instanceof HTMLImageElement) {
    // object-fit resolves in the source's own (screen) box, then maps into the layer's local units:
    // under an anisotropic host scale the local box has another aspect ratio and cover would pick the wrong axis.
    const nw = source.naturalWidth, nh = source.naturalHeight, fit = computed.objectFit, W = w * scaleX, H = h * scaleY;
    let k = fit === "contain" || fit === "scale-down" ? Math.min(W / nw, H / nh) : fit === "cover" ? Math.max(W / nw, H / nh) : 1;
    if (fit === "scale-down") k = Math.min(1, k);
    const [cw, ch] = fit === "fill" || !nw || !nh ? [W, H] : [nw * k, nh * k];
    const [px, py] = computed.objectPosition.split(/\s+(?![^(]*\))/).map(offsetParts);
    return { image: 'url("' + (source.currentSrc || source.src) + '")', repeat: "no-repeat", size: cw / scaleX + "px " + ch / scaleY + "px",
      position: (x + ((px.percent / 100) * (W - cw) + px.px) / scaleX) + "px " + (y + ((py.percent / 100) * (H - ch) + py.px) / scaleY) + "px" };
  }
  // shortcut: borders, background-origin/clip and cover/contain of url() layers resolve against
  // the source box only approximately; extend when a CSS-painted source needs them.
  const images = computed.backgroundImage === "none" ? [] : splitLayers(computed.backgroundImage);
  const at = (list: string[], i: number) => list[i % list.length];
  const sizes = splitLayers(computed.backgroundSize), xs = splitLayers(computed.backgroundPositionX),
    ys = splitLayers(computed.backgroundPositionY), repeats = splitLayers(computed.backgroundRepeat);
  const layers = images.map((image, i) => {
    const size = at(sizes, i), gradient = !image.startsWith("url(");
    const resolved = size === "cover" || size === "contain" ? (gradient ? w + "px " + h + "px" : size)
      : size.split(/\s+/).map((part, axis) => (part.endsWith("%") ? (parseFloat(part) / 100) * (axis ? h : w) + "px" : part)).join(" ");
    // Percentages place against the square; the px term rebases them on the source box.
    const ox = offsetParts(at(xs, i)), oy = offsetParts(at(ys, i));
    return { image, repeat: at(repeats, i), size: resolved,
      position: "calc(" + ox.percent + "% + " + (x + (ox.percent / 100) * (w - side) + ox.px) + "px) calc(" + oy.percent + "% + " + (y + (oy.percent / 100) * (h - side) + oy.px) + "px)" };
  });
  const color = computed.backgroundColor;
  if (color && color !== "transparent" && color !== "rgba(0, 0, 0, 0)")
    layers.push({ image: "linear-gradient(" + color + "," + color + ")", repeat: "no-repeat", size: w + "px " + h + "px", position: x + "px " + y + "px" });
  const join = (key: "image" | "repeat" | "size" | "position") => layers.map((layer) => layer[key]).join(",") || "none";
  return { image: join("image"), repeat: join("repeat"), size: join("size"), position: join("position") };
}
