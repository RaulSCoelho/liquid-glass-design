// Optical map generation: displacement, specular rim and coverage mask, encoded as PNG.
// Runs in the maps Worker (maps-worker.ts) or, without one, on the main thread in time slices.
import { distanceTransform, distanceTransformSteps } from "./distance-transform";
import { analyticField, type Shape } from "./geometry";
import { clamp, encodeOffset, interpolate, sampleTable, trace, type Material } from "./optics";

export type MapArgs = {
  width: number;
  height: number;
  shape: Shape;
  material: Material;
  cols: number;
  rows: number;
  fieldKey: string;
  bezel?: number;
  displacement?: boolean;
  highlight?: boolean;
  mask?: boolean;
};
export type Maps = {
  displacementBlob?: Blob;
  highlightBlob?: Blob;
  maskBlob?: Blob;
  scale: number;
  cols: number;
  rows: number;
  bezel: number;
  generationMs: number;
  encodeMs: number;
  thread: "main" | "worker";
  geometryMode: "analytic" | "raster";
  fieldReuse: boolean;
};
export type Checkpoint = () => Promise<void>;
type MapCanvas = HTMLCanvasElement | OffscreenCanvas;
type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const qualityProfiles: Record<string, { density: number; budget: number }> = Object.freeze({
  low: { density: 2, budget: 80000 },
  standard: { density: 2.25, budget: 160000 },
  high: { density: 3, budget: 230000 },
});

/**
 * Zoom term per unit of (p − centre). Above 1 it magnifies, fading out across the bezel. Below 1 it widens the field
 * only as far as the shape reaches, since a backdrop has no pixels beyond the element: with t = d / (d + distance) the
 * position along the ray from the centre to the edge, the sample radius d / (Z + (1 − Z) t) is d / Z at the centre and
 * meets the edge at t = 1, smoothly and without folds.
 */
export function zoomFactor(zoom: number, u: number, d: number, distance: number) {
  if (zoom >= 1) return (1 / zoom - 1) * Math.min(1, 2 * u);
  const t = d > 0 ? Math.min(1, d / (d + Math.max(0, distance))) : 0;
  return 1 / (zoom + (1 - zoom) * t) - 1;
}

export function mapResolution(width: number, height: number, quality: unknown, dpr = 1,
  { bezel, radii }: { bezel?: number; radii?: number[] } = {}) {
  const { density, budget } = typeof quality === "string" && Object.hasOwn(qualityProfiles, quality)
    ? qualityProfiles[quality] : qualityProfiles.standard;
  const detail = Math.min(width, height) <= 48 ? 2.5 : density;
  const narrow = bezel !== undefined && bezel > 0 ? 8 / bezel : 0;
  let smallCorner = Infinity;
  for (const radius of radii ?? []) if (radius > 0) smallCorner = Math.min(smallCorner, radius);
  const target = Math.min(3, Math.max(density, detail, dpr * 1.35, narrow, 5 / smallCorner));
  const ratio = Math.min(target, Math.sqrt(budget / (width * height)), 1600 / Math.max(width, height));
  return { cols: Math.max(1, Math.floor(width * ratio)), rows: Math.max(1, Math.floor(height * ratio)) };
}

type Tables = { grades: Float32Array; normals?: Float32Array; offsets: Map<string, Float32Array> };
const fields = new Map<string, Float32Array>(), tables = new Map<string, Tables>();
const fieldLimit = 4 * 1024 * 1024;
let fieldBytes = 0;

export function clearMapScratch() {
  fields.clear();
  tables.clear();
  fieldBytes = 0;
}

async function rasterField(context: Context2D, shape: Shape, cols: number, rows: number, sx: number, sy: number, checkpoint?: Checkpoint) {
  const halo = 3, w = cols + 2 * halo, h = rows + 2 * halo;
  context.canvas.width = w;
  context.canvas.height = h;
  context.setTransform(cols, 0, 0, rows, halo, halo);
  context.fill(new Path2D(shape.path), shape.fillRule);
  const pixels = context.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  let hasInterior = false;
  for (let y = halo; y < h - halo; y++) {
    for (let x = halo; x < w - halo; x++) {
      const i = y * w + x;
      if (pixels[4 * i + 3] >= 128) { mask[i] = 1; hasInterior = true; }
    }
    if (checkpoint && y % 16 === 15) await checkpoint();
  }
  if (!hasInterior) throw new Error("Shape has no interior at this map resolution");
  async function transform(site: number) {
    if (!checkpoint) return distanceTransform(mask, w, h, sx, sy, site);
    const steps = distanceTransformSteps(mask, w, h, sx, sy, site);
    for (;;) {
      const step = steps.next();
      if (step.done) return step.value;
      await checkpoint();
    }
  }
  const toOutside = await transform(0), toInside = await transform(1);
  const step = Math.min(sx, sy), half = step / 2;
  const field = new Float32Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, alpha = pixels[4 * i + 3];
      if (alpha > 0 && alpha < 255 && x >= halo && x < w - halo && y >= halo && y < h - halo) {
        field[i] = step * (alpha / 255 - 0.5);
      } else field[i] = mask[i] ? Math.sqrt(toOutside[i]) - half : half - Math.sqrt(toInside[i]);
    }
    if (checkpoint && y % 16 === 15) await checkpoint();
  }
  const horizontal = new Float32Array(field.length), filtered = new Float32Array(field.length);
  for (let y = 0; y < h; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      horizontal[i] = (field[i - 2] + 4 * field[i - 1] + 6 * field[i] + 4 * field[i + 1] + field[i + 2]) / 16;
    }
    if (checkpoint && y % 16 === 15) await checkpoint();
  }
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      filtered[i] = (horizontal[i - 2 * w] + 4 * horizontal[i - w] + 6 * horizontal[i]
        + 4 * horizontal[i + w] + horizontal[i + 2 * w]) / 16;
    }
    if (checkpoint && y % 16 === 15) await checkpoint();
  }
  return filtered;
}

async function cachedField(key: string, context: Context2D, shape: Shape, cols: number, rows: number, sx: number, sy: number, checkpoint?: Checkpoint) {
  const existing = fields.get(key);
  if (existing) {
    fields.delete(key);
    fields.set(key, existing);
    return existing;
  }
  const field = await rasterField(context, shape, cols, rows, sx, sy, checkpoint);
  if (field.byteLength <= fieldLimit) {
    while (fieldBytes + field.byteLength > fieldLimit) {
      const first = fields.keys().next().value as string;
      fieldBytes -= fields.get(first)!.byteLength;
      fields.delete(first);
    }
    fields.set(key, field);
    fieldBytes += field.byteLength;
  }
  return field;
}

function opticalTables(material: Material, bezel: number, displacement?: boolean, highlight?: boolean) {
  const { profile, relief, index, thickness } = material;
  const key = JSON.stringify([profile, relief, bezel]);
  let table = tables.get(key);
  if (!table) {
    table = { grades: sampleTable(material, bezel), offsets: new Map() };
    if (tables.size >= 32) tables.delete(tables.keys().next().value as string);
    tables.set(key, table);
  }
  if (highlight && !table.normals) {
    table.normals = Float32Array.from(table.grades, (grade) => -grade / Math.hypot(1, grade));
  }
  let offsets: Float32Array | undefined;
  if (displacement) {
    const key = index + ":" + thickness;
    offsets = table.offsets.get(key);
    if (!offsets) {
      offsets = Float32Array.from(table.grades, (grade) => trace(grade, index, thickness));
      if (table.offsets.size >= 8) table.offsets.delete(table.offsets.keys().next().value as string);
      table.offsets.set(key, offsets);
    }
  }
  return { offsets, normals: table.normals };
}

export async function createMaps(args: MapArgs, canvas: MapCanvas, checkpoint?: Checkpoint): Promise<Maps> {
  const { width, height, shape, material, cols, rows, fieldKey, displacement, highlight, mask } = args;
  const started = performance.now();
  const sx = width / cols, sy = height / rows;
  const context = canvas.getContext("2d", { willReadFrequently: true }) as Context2D | null;
  if (!context) throw new Error("Canvas 2D unavailable");
  const analytic = analyticField(shape, width, height);
  const fieldReuse = !analytic && fields.has(fieldKey);
  const field = analytic ? null : await cachedField(fieldKey, context, shape, cols, rows, sx, sy, checkpoint);
  const pitch = cols + 6;
  const bezel = args.bezel ?? Math.min(material.bezel, Math.min(width, height) / 2);
  const { offsets, normals } = opticalTables(material, bezel, displacement, highlight);
  const rad = (material.lightAngle * Math.PI) / 180;
  const lightX = Math.cos(rad), lightY = Math.sin(rad);
  const vectors = displacement ? new Float32Array(cols * rows * 2) : null;
  canvas.width = cols;
  canvas.height = rows;
  const displaced = displacement ? context.createImageData(cols, rows) : null;
  const specular = highlight ? context.createImageData(cols, rows) : null;
  const coverage = mask ? context.createImageData(cols, rows) : null;
  const fresnel = material.fresnel ?? 0;
  const texel = Math.min(sx, sy);
  const sample = new Float64Array(3);
  const fringe = 2.5 * Math.max(sx, sy);
  const zoomPower = displacement ? 1 / material.zoom - 1 : 0;
  // The central cross of a rounded box is guaranteed to be flat wherever
  // it clears every side by B. Mixed radii use the largest corner as a bound.
  const centerInset = !zoomPower && shape.analytic?.radii ? Math.max(...shape.analytic.radii) + bezel : Infinity;
  let maxAxis = 0;
  for (let y = 0; y < rows; y++) {
    const py = (y + 0.5) * sy;
    const flatRow = py >= bezel && py <= height - bezel;
    const centralRow = py >= centerInset && py <= height - centerInset;
    for (let x = 0; x < cols; x++) {
      const px = (x + 0.5) * sx;
      if (!coverage && flatRow && ((px >= centerInset && px <= width - centerInset) || (centralRow && px >= bezel && px <= width - bezel))) continue;
      if (analytic) analytic(px, py, sample);
      else {
        const i = (y + 3) * pitch + x + 3;
        const distance = field![i];
        if (distance <= -fringe || (distance >= bezel && !zoomPower)) continue;
        sample[0] = distance;
        sample[1] = (field![i + 1] - field![i - 1]) / (2 * sx);
        sample[2] = (field![i + pitch] - field![i - pitch]) / (2 * sy);
      }
      const distance = sample[0];
      if (coverage) coverage.data[4 * (y * cols + x) + 3] = Math.round(255 * clamp(0.5 + distance / texel, 0, 1));
      if (distance <= -fringe || (distance >= bezel && !zoomPower)) continue;
      const gx = sample[1], gy = sample[2], k = y * cols + x;
      const norm = Math.sqrt(gx * gx + gy * gy);
      // A vanishing normal (medial axis) only drops the refraction term; zoom does not depend on it, as in the WebGL path.
      if (norm < 1e-5 && !zoomPower) continue;
      const dx = norm < 1e-5 ? 0 : gx / norm, dy = norm < 1e-5 ? 0 : gy / norm;
      const edge = clamp(2 + (2 * distance) / fringe, 0, 1);
      const confidence = clamp(norm / (analytic ? 1 : 0.8), 0, 1) * edge;
      const u = clamp(distance / bezel, 0, 1);
      if (vectors) {
        const offset = interpolate(offsets!, u) * confidence;
        const zoom = zoomPower ? zoomFactor(material.zoom, u, Math.hypot(px - width / 2, py - height / 2), distance) : 0;
        const vx = clamp(dx * offset + (px - width / 2) * zoom, -64, 64);
        const vy = clamp(dy * offset + (py - height / 2) * zoom, -64, 64);
        vectors[2 * k] = vx;
        vectors[2 * k + 1] = vy;
        maxAxis = Math.max(maxAxis, Math.abs(vx), Math.abs(vy));
      }
      if (specular) {
        const lateral = interpolate(normals!, u);
        const directional = clamp((dx * lightX + dy * lightY) * lateral, 0, 1);
        const falloff = Math.min(1, directional / 0.15);
        const lobe = directional ** 0.65 * falloff * falloff * (3 - 2 * falloff);
        // Optional view-independent Fresnel rim; zero keeps the established highlight exactly.
        const rim = Math.min(1, confidence * Math.abs(lateral) * (1 - u) *
          (0.12 + 0.88 * lobe + (fresnel && fresnel * 0.9 * (1 - u) * (1 - u))));
        const i = 4 * k;
        specular.data[i] = specular.data[i + 1] = specular.data[i + 2] = 255;
        specular.data[i + 3] = Math.round(255 * rim);
      }
    }
    if (checkpoint && y % 8 === 7) await checkpoint();
  }
  const scale = 2 * maxAxis;
  if (displaced && vectors) {
    for (let k = 0; k < cols * rows; k++) {
      const i = 4 * k;
      displaced.data[i] = encodeOffset(vectors[2 * k], scale);
      displaced.data[i + 1] = encodeOffset(vectors[2 * k + 1], scale);
      displaced.data[i + 3] = 255;
      if (checkpoint && k % 8192 === 8191) await checkpoint();
    }
  }
  const png = (): Promise<Blob> => "convertToBlob" in canvas ? canvas.convertToBlob({ type: "image/png" })
    : new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encode failed"))), "image/png"));
  const encoding = performance.now();
  let displacementBlob: Blob | undefined, highlightBlob: Blob | undefined;
  if (displaced) {
    context.putImageData(displaced, 0, 0);
    displacementBlob = await png();
  }
  if (specular) {
    context.putImageData(specular, 0, 0);
    highlightBlob = await png();
  }
  let maskBlob: Blob | undefined;
  if (coverage) {
    for (let k = 0; k < cols * rows; k++) coverage.data[4 * k] = coverage.data[4 * k + 1] = coverage.data[4 * k + 2] = 255;
    context.putImageData(coverage, 0, 0);
    maskBlob = await png();
  }
  return { displacementBlob, highlightBlob, maskBlob, scale, cols, rows, bezel,
    generationMs: performance.now() - started, encodeMs: performance.now() - encoding,
    thread: checkpoint ? "main" : "worker", geometryMode: analytic ? "analytic" : "raster", fieldReuse };
}
