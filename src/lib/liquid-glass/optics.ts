// Optics: material presets and the refraction profile shared by the map generator and the GPU backend.

import { materials, type Material, type MaterialOption, type Profile } from "./materials";
export { materials, type Material, type MaterialOption, type Profile } from "./materials";

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Largest refraction gain a material accepts; map offsets stay fold-free up to this gain. */
export const maxRefraction = 2;
const finite = (value: unknown, fallback: number) => (Number.isFinite(value) ? (value as number) : fallback);
const range = (value: unknown, fallback: number, min: number, max: number) => clamp(finite(value, fallback), min, max);
const profiles = new Set<unknown>(["circle", "squircle", "concave", "lip"]);

function isPreset(name: unknown): name is keyof typeof materials {
  return typeof name === "string" && Object.hasOwn(materials, name);
}

export function resolveMaterial(material: MaterialOption = "clear"): Material {
  const overrides = typeof material === "object" && material !== null ? material : {};
  const name = typeof material === "string" ? material : overrides.preset;
  const base = isPreset(name) ? materials[name] : materials.clear;
  const o = overrides;
  return {
    profile: profiles.has(o.profile) ? (o.profile as Profile) : base.profile,
    index: range(o.index, base.index, 1, 2.5),
    relief: range(o.relief, base.relief, 0, 48),
    thickness: range(o.thickness, base.thickness, 0, 64),
    bezel: range(o.bezel, base.bezel, 1, 96),
    refraction: range(o.refraction, base.refraction, 0, maxRefraction),
    zoom: range(o.zoom, base.zoom, 1, 1.5),
    specular: range(o.specular, base.specular, 0, 1),
    lightAngle: ((finite(o.lightAngle, base.lightAngle) % 360) + 360) % 360,
    saturation: range(o.saturation, base.saturation, 0, 3),
    blur: range(o.blur, base.blur, 0, 24),
    tintOpacity: range(o.tintOpacity, base.tintOpacity, 0, 1),
    dispersion: range(o.dispersion, base.dispersion, 0, 1),
    fresnel: range(o.fresnel, base.fresnel, 0, 1),
    brightness: range(o.brightness, base.brightness, 0.5, 1.5),
    contrast: range(o.contrast, base.contrast, 0.5, 1.5),
  };
}

const smooth = (t: number) => t ** 3 * (t * (6 * t - 15) + 10);
export function slope(profile: string, u: number) {
  if (!Number.isFinite(u) || u < 0 || u >= 1) return 0;
  const p = profile === "circle" ? 2 : 4;
  const v = 1 - Math.max(0.001, u);
  const base = Math.max(1e-8, 1 - v ** p);
  const derivative = v ** (p - 1) * base ** (1 / p - 1);
  if (profile === "concave") return -derivative;
  if (profile === "lip") {
    const height = base ** (1 / p);
    const t = 1 - v;
    return derivative * (1 - 2 * smooth(t)) + 30 * t ** 2 * (t - 1) ** 2 * (1 - 2 * height);
  }
  return derivative;
}

// Signed lateral source offset along the inward gradient in CSS pixels.
export function trace(grade: number, index: number, depth: number) {
  if (!Number.isFinite(grade) || !Number.isFinite(depth) || depth <= 0 || !(index > 1)) return 0;
  const incidence = Math.atan(grade);
  const refracted = Math.asin(clamp(Math.sin(incidence) / index, -1, 1));
  return depth * Math.tan(incidence - refracted);
}

export function sampleTable(material: Pick<Material, "profile" | "relief">, bezel: number, count = 512) {
  const table = new Float32Array(count + 1);
  for (let i = 0; i <= count; i++) {
    table[i] = (slope(material.profile, i / count) * material.relief) / bezel;
  }
  return table;
}

// Snell offsets per table entry, from the rim (index 0) to the inner bevel edge. Toward the rim an offset
// may grow by at most 1 / maxRefraction px per px, so the sampled distance e + gain * offset never
// decreases: the rim compresses the backdrop up to the outline instead of mirroring it.
export function offsetTable(grades: ArrayLike<number>, index: number, depth: number, bezel: number) {
  const offsets = Float32Array.from(grades, (grade) => trace(grade, index, depth));
  const growth = bezel / (offsets.length - 1) / maxRefraction;
  for (let i = offsets.length - 2; i >= 0; i--) offsets[i] = Math.min(offsets[i], offsets[i + 1] + growth);
  return offsets;
}

export function interpolate(table: ArrayLike<number>, u: number) {
  const position = clamp(u, 0, 1) * (table.length - 1);
  const i = Math.floor(position);
  return table[i] + (table[Math.min(i + 1, table.length - 1)] - table[i]) * (position - i);
}

export function encodeOffset(offset: number, scale: number) {
  return scale > 0 ? Math.round(255 * clamp(0.5 + offset / scale, 0, 1)) : 128;
}
