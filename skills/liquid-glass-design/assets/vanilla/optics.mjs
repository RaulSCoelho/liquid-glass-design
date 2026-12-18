export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
const range = (value, fallback, min, max) => clamp(finite(value, fallback), min, max);
const profiles = new Set(['circle', 'squircle', 'concave', 'lip']);

// Largest refraction gain a material accepts; map offsets stay fold-free up to this gain.
export const maxRefraction = 2;

const clear = Object.freeze({
  profile: 'squircle', index: 1.5, relief: 10, thickness: 22, bezel: 18,
  refraction: 1, zoom: 1, specular: 0.5, lightAngle: -65, saturation: 1.22,
  blur: 0.7, tintOpacity: 0.14,
  // Optional optics. Neutral defaults keep the baseline output and cost unchanged.
  dispersion: 0, fresnel: 0, brightness: 1, contrast: 1
});
export const materials = Object.freeze({
  clear,
  frost: Object.freeze({ ...clear, relief: 7, thickness: 15, blur: 7, tintOpacity: 0.36 }),
  lip: Object.freeze({ ...clear, profile: 'lip', bezel: 20, thickness: 18 }),
  lens: Object.freeze({ ...clear, thickness: 27, zoom: 1.2, blur: 0 })
});

export function resolveMaterial(material = 'clear') {
  const overrides = typeof material === 'object' && material !== null ? material : {};
  const name = typeof material === 'string' ? material : overrides.preset;
  const base = Object.hasOwn(materials, name) ? materials[name] : clear;
  return {
    profile: profiles.has(overrides.profile) ? overrides.profile : base.profile,
    index: range(overrides.index, base.index, 1, 2.5),
    relief: range(overrides.relief, base.relief, 0, 48),
    thickness: range(overrides.thickness, base.thickness, 0, 64),
    bezel: range(overrides.bezel, base.bezel, 1, 96),
    refraction: range(overrides.refraction, base.refraction, 0, maxRefraction),
    zoom: range(overrides.zoom, base.zoom, 1, 1.5),
    specular: range(overrides.specular, base.specular, 0, 1),
    lightAngle: ((finite(overrides.lightAngle, base.lightAngle) % 360) + 360) % 360,
    saturation: range(overrides.saturation, base.saturation, 0, 3),
    blur: range(overrides.blur, base.blur, 0, 24),
    tintOpacity: range(overrides.tintOpacity, base.tintOpacity, 0, 1),
    dispersion: range(overrides.dispersion, base.dispersion, 0, 1),
    fresnel: range(overrides.fresnel, base.fresnel, 0, 1),
    brightness: range(overrides.brightness, base.brightness, 0.5, 1.5),
    contrast: range(overrides.contrast, base.contrast, 0.5, 1.5)
  };
}

const smooth = t => t ** 3 * (t * (6 * t - 15) + 10);
export function slope(profile, u) {
  if (!Number.isFinite(u) || u < 0 || u >= 1) return 0;
  const p = profile === 'circle' ? 2 : 4;
  const v = 1 - Math.max(0.001, u);
  const base = Math.max(1e-8, 1 - v ** p);
  const derivative = v ** (p - 1) * base ** (1 / p - 1);
  if (profile === 'concave') return -derivative;
  if (profile === 'lip') {
    const height = base ** (1 / p);
    const t = 1 - v;
    return derivative * (1 - 2 * smooth(t)) + 30 * t ** 2 * (t - 1) ** 2 * (1 - 2 * height);
  }
  return derivative;
}

// Signed lateral source offset along the inward gradient in CSS pixels.
export function trace(grade, index, depth) {
  if (!Number.isFinite(grade) || !Number.isFinite(depth) || depth <= 0 || !(index > 1)) return 0;
  const incidence = Math.atan(grade);
  const refracted = Math.asin(clamp(Math.sin(incidence) / index, -1, 1));
  return depth * Math.tan(incidence - refracted);
}

export function sampleTable(material, bezel, count = 512) {
  const table = new Float32Array(count + 1);
  for (let i = 0; i <= count; i++) {
    table[i] = slope(material.profile, i / count) * material.relief / bezel;
  }
  return table;
}

// Snell offsets per table entry, from the rim (index 0) to the inner bevel edge. Toward the rim an offset
// may grow by at most 1 / maxRefraction px per px, so the sampled distance e + gain * offset never
// decreases: the rim compresses the backdrop up to the outline instead of mirroring it.
export function offsetTable(grades, index, depth, bezel) {
  const offsets = Float32Array.from(grades, grade => trace(grade, index, depth));
  const growth = bezel / (offsets.length - 1) / maxRefraction;
  for (let i = offsets.length - 2; i >= 0; i--) offsets[i] = Math.min(offsets[i], offsets[i + 1] + growth);
  return offsets;
}

export function interpolate(table, u) {
  const position = clamp(u, 0, 1) * (table.length - 1);
  const i = Math.floor(position);
  return table[i] + (table[Math.min(i + 1, table.length - 1)] - table[i]) * (position - i);
}

export function encodeOffset(offset, scale) {
  return scale > 0 ? Math.round(255 * clamp(0.5 + offset / scale, 0, 1)) : 128;
}

