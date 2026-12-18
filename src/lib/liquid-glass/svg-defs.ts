// Shared SVG definitions per document or shadow root: reference-counted clip paths and filter graphs.
import type { Box, ElasticPlan, Shape } from "./geometry";
import type { Material } from "./optics";

const svgNS = "http://www.w3.org/2000/svg";
const namespace = "lg-" + Math.random().toString(36).slice(2) + "-";
let filterCount = 0, clipCount = 0, nextId = 0;

export type Clip = { node: SVGClipPathElement; key: string; refs: number; url: string };
type Slice = { bx: string; by: string; offset: SVGElement; tile: SVGElement | null; name: string };
export type Filter = {
  node: SVGFilterElement;
  refs: number;
  url: string;
  structure: string;
  key?: string;
  blur?: SVGElement;
  saturation?: SVGElement;
  tone?: SVGElement;
  toneFuncs?: SVGElement[];
  transmit?: SVGElement;
  image?: SVGElement;
  slices?: Slice[];
  warp?: SVGElement;
  warps?: SVGElement[];
};
export type Definitions = {
  container: SVGSVGElement;
  defs: SVGDefsElement;
  users: number;
  filters: Map<string, Filter>;
  clips: Map<string, Clip>;
};
export type FilterSpec = {
  asset: { url: string };
  width: number;
  height: number;
  gain: number;
  material: Material;
  elastic: ElasticPlan | null;
  tone: boolean;
  transmit: number[] | null;
  dispersion: boolean;
  units: "obb" | "user";
  unit: number;
  offset: number;
};

const registry = new WeakMap<Document | ShadowRoot, Definitions>();
export const svgStats = () => ({ filters: filterCount, clips: clipCount });

export function setAttributeIfChanged(node: Element, key: string, value: unknown) {
  const text = String(value);
  if (node.getAttribute(key) !== text) node.setAttribute(key, text);
}

function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) {
  const node = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

export function acquireDefinitions(root: Document | ShadowRoot) {
  let entry = registry.get(root);
  if (!entry) {
    const container = svg("svg", { class: "lg-definitions", width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    const defs = svg("defs");
    container.append(defs);
    (root === document ? document.body : root).append(container);
    entry = { container, defs, users: 0, filters: new Map(), clips: new Map() };
    registry.set(root, entry);
  }
  entry.users++;
  return entry;
}

export function releaseDefinitions(root: Document | ShadowRoot, entry: Definitions) {
  if (--entry.users === 0) { entry.container.remove(); registry.delete(root); }
}

export function releaseClip(root: Definitions, clip: Clip | undefined) {
  if (!clip || --clip.refs) return;
  clip.node.remove();
  root.clips.delete(clip.key);
  clipCount--;
}

export function acquireClip(root: Definitions, shape: Shape) {
  if (shape.radiusCss || shape.mask) return;
  const key = JSON.stringify([shape.path, shape.fillRule]);
  let clip = root.clips.get(key);
  if (!clip) {
    const id = namespace + "clip-" + ++nextId;
    const node = svg("clipPath", { id, clipPathUnits: "objectBoundingBox" });
    node.append(svg("path", { d: shape.path, "clip-rule": shape.fillRule }));
    root.defs.append(node);
    clip = { node, key, refs: 0, url: "url(#" + id + ")" };
    root.clips.set(key, clip);
    clipCount++;
  }
  clip.refs++;
  return clip;
}

// CSS path() of rounded boxes in host px; nonzero fill gives their union (no smooth bridges).
export function unionClip(shapes: Box[]) {
  const n = (v: number) => +v.toFixed(2);
  return 'path("' + shapes.map(({ x, y, width: w, height: h, radius: r }) =>
    `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}`
    + `H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`).join("") + '")';
}

export function releaseFilter(root: Definitions, filter: Filter | undefined) {
  if (!filter || --filter.refs) return;
  if (filter.key !== undefined) root.filters.delete(filter.key);
  filter.node.remove();
  filterCount--;
}

// Filter graph. With every optional effect neutral the primitives, order and attributes
// are exactly the established blur, saturate, map and displacement chain.
function structureOf(spec: FilterSpec) {
  return [spec.units, spec.tone ? "t" : "", spec.transmit ? "c" : "", spec.dispersion ? "d" : "",
    spec.elastic ? "e" + Number(spec.elastic.sliceX) + Number(spec.elastic.sliceY) : ""].join("");
}

function buildFilter(root: Definitions, spec: FilterSpec): Filter {
  const id = namespace + "filter-" + ++nextId;
  const units = spec.units === "obb" ? "objectBoundingBox" : "userSpaceOnUse";
  const node = svg("filter", { id, filterUnits: units, primitiveUnits: units, "color-interpolation-filters": "sRGB" });
  const filter: Filter = { node, refs: 1, url: "url(#" + id + ")", structure: structureOf(spec) };
  const add = (tag: keyof SVGElementTagNameMap, attrs: Record<string, string | number>) => {
    const part = svg(tag, attrs);
    node.append(part);
    return part;
  };
  filter.blur = add("feGaussianBlur", { in: "SourceGraphic", result: "blurred", edgeMode: "duplicate" });
  filter.saturation = add("feColorMatrix", { in: "blurred", type: "saturate", result: spec.tone || spec.transmit ? "saturated" : "prepared" });
  if (spec.tone) {
    const transfer = add("feComponentTransfer", { in: "saturated", result: spec.transmit ? "toned" : "prepared" });
    filter.tone = transfer;
    filter.toneFuncs = (["feFuncR", "feFuncG", "feFuncB"] as const).map((tag) => {
      const f = svg(tag, { type: "linear" });
      transfer.append(f);
      return f;
    });
  }
  if (spec.transmit) filter.transmit = add("feColorMatrix", { in: spec.tone ? "toned" : "saturated", type: "matrix", result: "prepared" });
  if (spec.elastic) {
    // Canonical map, then nine slices: corners by offset, edges and centre by tiling an
    // invariant band. Overlapping slices hide seams; values agree in the overlap.
    filter.image = add("feImage", { result: "canon", preserveAspectRatio: "none" });
    const slices: Slice[] = (filter.slices = []);
    const { sliceX, sliceY } = spec.elastic;
    const bandsX = sliceX ? ["start", "mid", "end"] : ["all"], bandsY = sliceY ? ["start", "mid", "end"] : ["all"];
    for (const bx of bandsX) for (const by of bandsY) {
      const name = "s" + slices.length;
      const tiled = bx === "mid" || by === "mid";
      const offset = add("feOffset", { in: "canon", result: name + (tiled ? "t" : "") });
      const tile = tiled ? add("feTile", { in: name + "t", result: name }) : null;
      slices.push({ bx, by, offset, tile, name });
    }
    const merge = svg("feMerge", { result: "map" });
    for (const slice of slices) merge.append(svg("feMergeNode", { in: slice.name }));
    node.append(merge);
  } else filter.image = add("feImage", { result: "map", preserveAspectRatio: "none", x: 0, y: 0 });
  if (spec.dispersion) {
    filter.warps = (["R", "G", "B"] as const).map((channel, i) => {
      const warp = add("feDisplacementMap", { in: "prepared", in2: "map", xChannelSelector: "R", yChannelSelector: "G", result: "warp" + channel });
      const keep = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
      keep[i * 6] = 1;
      add("feColorMatrix", { in: "warp" + channel, type: "matrix", values: keep.join(" "), result: "only" + channel });
      return warp;
    });
    add("feBlend", { in: "onlyR", in2: "onlyG", mode: "screen", result: "rg" });
    add("feBlend", { in: "rg", in2: "onlyB", mode: "screen" });
  } else filter.warp = add("feDisplacementMap", { in: "prepared", in2: "map", xChannelSelector: "R", yChannelSelector: "G", x: 0, y: 0 });
  root.defs.append(node);
  filterCount++;
  return filter;
}

function applyFilter(filter: Filter, spec: FilterSpec) {
  const { asset, width, height, gain, material, unit, offset, elastic } = spec;
  // Every coordinate below is host CSS px, mapped into the filter's unit space.
  const u = (value: number) => value / unit, at = (value: number) => (value + offset) / unit;
  const padding = Math.ceil(3 * material.blur + gain / 2);
  const set = (node: Element, attrs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(attrs)) setAttributeIfChanged(node, name, value);
  };
  if (spec.units === "obb") set(filter.node, { x: 0, y: 0, width: 1, height: 1 });
  else set(filter.node, { x: -padding, y: -padding, width: width + 2 * padding, height: height + 2 * padding });
  set(filter.blur!, { stdDeviation: u(material.blur) });
  set(filter.saturation!, { values: material.saturation });
  if (filter.toneFuncs) {
    const slope = material.brightness * material.contrast, intercept = material.brightness * (0.5 - 0.5 * material.contrast);
    for (const f of filter.toneFuncs) set(f, { slope, intercept });
  }
  if (filter.transmit && spec.transmit) {
    const [r, g, b, s] = spec.transmit;
    const k = [r, g, b].map((c) => 1 + (c - 1) * s);
    set(filter.transmit, { values: [k[0], 0, 0, 0, 0, 0, k[1], 0, 0, 0, 0, 0, k[2], 0, 0, 0, 0, 0, 1, 0].join(" ") });
  }
  const region = { x: at(0), y: at(0), width: u(width), height: u(height) };
  if (elastic && filter.slices) {
    const { capX, capY, span } = elastic, W0 = elastic.width, H0 = elastic.height;
    set(filter.image!, { href: asset.url, x: at(0), y: at(0), width: u(W0), height: u(H0) });
    type Band = { from: number; to: number; shift: number; tile?: number[] };
    const band = (kind: string, size: number, cap: number, canon: number): Band => kind === "all" ? { from: 0, to: size, shift: 0 }
      : kind === "start" ? { from: 0, to: Math.min(size, cap + 1), shift: 0 }
      : kind === "end" ? { from: Math.max(0, size - cap - 1), to: size, shift: size - canon }
      : { from: cap - 1, to: size - cap + 1, shift: 0, tile: [cap, cap + span] };
    for (const slice of filter.slices) {
      const x = band(slice.bx, width, capX, W0), y = band(slice.by, height, capY, H0);
      // A tiled slice first isolates one invariant period, then repeats it over the band. feTile repeats on both axes:
      // across the band the source overhangs it by 2px, so the rounding of fractional subregions cannot wrap the rim's
      // column or row into the band (a seam line cap px inside the edge).
      const m = slice.tile ? 2 : 0;
      const source = { x: x.tile ? x.tile[0] : x.from - m, y: y.tile ? y.tile[0] : y.from - m,
        width: x.tile ? span : x.to - x.from + 2 * m, height: y.tile ? span : y.to - y.from + 2 * m };
      set(slice.offset, { dx: u(x.shift), dy: u(y.shift), x: at(source.x), y: at(source.y), width: u(source.width), height: u(source.height) });
      if (slice.tile) set(slice.tile, { x: at(x.from), y: at(y.from), width: u(x.to - x.from), height: u(y.to - y.from) });
    }
  } else set(filter.image!, spec.units === "obb" ? { ...region, href: asset.url } : { width, height, href: asset.url });
  if (filter.warps) {
    const d = 0.25 * material.dispersion;
    filter.warps.forEach((warp, i) => set(warp, { ...region, scale: u(gain * (1 + (i - 1) * d)) }));
  } else set(filter.warp!, spec.units === "obb" ? { ...region, scale: u(gain) } : { width, height, scale: gain });
}

export function selectFilter(root: Definitions, current: Filter | undefined, spec: FilterSpec) {
  const key = JSON.stringify([spec.asset.url, spec.units, spec.width, spec.height, spec.gain, spec.material.blur,
    spec.material.saturation, spec.tone && [spec.material.brightness, spec.material.contrast], spec.transmit,
    spec.dispersion && spec.material.dispersion, spec.unit, spec.offset, spec.elastic]);
  if (current?.key === key) return current;
  let filter = root.filters.get(key);
  if (filter) {
    filter.refs++;
    releaseFilter(root, current);
    return filter;
  }
  const structure = structureOf(spec);
  if (current?.refs === 1 && current.structure === structure) {
    filter = current;
    if (filter.key !== undefined) root.filters.delete(filter.key);
  } else {
    filter = buildFilter(root, spec);
    releaseFilter(root, current);
  }
  filter.key = key;
  root.filters.set(key, filter);
  applyFilter(filter, spec);
  return filter;
}
