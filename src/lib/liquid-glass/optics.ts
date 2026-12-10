// Optics: material presets and the refraction profile shared by the map generator and the GPU backend.

export type Profile = "circle" | "squircle" | "concave" | "lip";

export type Material = {
  profile: Profile;
  index: number;
  relief: number;
  thickness: number;
  bezel: number;
  refraction: number;
  zoom: number;
  specular: number;
  lightAngle: number;
  saturation: number;
  blur: number;
  tintOpacity: number;
  dispersion: number;
  fresnel: number;
  brightness: number;
  contrast: number;
};

export type MaterialOption = string | (Partial<Record<keyof Material, unknown>> & { preset?: string }) | undefined;

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: unknown, fallback: number) => (Number.isFinite(value) ? (value as number) : fallback);
const range = (value: unknown, fallback: number, min: number, max: number) => clamp(finite(value, fallback), min, max);
const profiles = new Set<unknown>(["circle", "squircle", "concave", "lip"]);

const clear: Readonly<Material> = Object.freeze({
  profile: "squircle",
  index: 1.5,
  relief: 10,
  thickness: 22,
  bezel: 18,
  refraction: 1,
  zoom: 1,
  specular: 0.5,
  lightAngle: -65,
  saturation: 1.22,
  blur: 0.7,
  tintOpacity: 0.14,
  // Optional optics. Neutral defaults keep the baseline output and cost unchanged.
  dispersion: 0,
  fresnel: 0,
  brightness: 1,
  contrast: 1,
});

export const materials: Readonly<Record<string, Readonly<Material>>> = Object.freeze({
  clear,
  frost: Object.freeze({ ...clear, relief: 7, thickness: 15, blur: 7, tintOpacity: 0.36 }),
  lip: Object.freeze({ ...clear, profile: "lip" as const, bezel: 20, thickness: 18 }),
  lens: Object.freeze({ ...clear, thickness: 27, zoom: 1.2, blur: 0 }),
});

export function resolveMaterial(material: MaterialOption = "clear"): Material {
  const overrides = typeof material === "object" && material !== null ? material : {};
  const name = typeof material === "string" ? material : (overrides as { preset?: unknown }).preset;
  const base = typeof name === "string" && Object.hasOwn(materials, name) ? materials[name] : clear;
  const o = overrides as Partial<Record<keyof Material, unknown>>;
  return {
    profile: profiles.has(o.profile) ? (o.profile as Profile) : base.profile,
    index: range(o.index, base.index, 1, 2.5),
    relief: range(o.relief, base.relief, 0, 48),
    thickness: range(o.thickness, base.thickness, 0, 64),
    bezel: range(o.bezel, base.bezel, 1, 96),
    refraction: range(o.refraction, base.refraction, 0, 2),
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

export function interpolate(table: ArrayLike<number>, u: number) {
  const position = clamp(u, 0, 1) * (table.length - 1);
  const i = Math.floor(position);
  return table[i] + (table[Math.min(i + 1, table.length - 1)] - table[i]) * (position - i);
}

export function encodeOffset(offset: number, scale: number) {
  return scale > 0 ? Math.round(255 * clamp(0.5 + offset / scale, 0, 1)) : 128;
}
