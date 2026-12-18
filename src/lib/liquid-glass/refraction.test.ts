import { describe, expect, it } from "vitest";
import { resolveGeometry } from "./geometry";
import { createMaps, type MapArgs } from "./maps";
import { materials, maxRefraction, offsetTable, resolveMaterial, sampleTable, trace } from "./optics";

// Distance from the rim (CSS px) that the glass shows at distance e: e + gain * offset(e).
// It must never decrease toward the rim, or the outermost band mirrors content from further in.
function sampled(offsets: ArrayLike<number>, bezel: number, gain: number) {
  return Array.from(offsets, (offset, i) => (i / (offsets.length - 1)) * bezel + gain * offset);
}
// A non-finite position counts as a fold, so a broken input cannot pass vacuously.
const folds = (positions: number[], tolerance = 1e-9) =>
  positions.slice(1).filter((inner, i) => !(positions[i] <= inner + tolerance)).length;

describe("refraction sampling", () => {
  it("never folds toward the rim for any profile, preset, bezel or gain", () => {
    for (const preset of Object.keys(materials)) {
      for (const profile of ["circle", "squircle", "concave", "lip"] as const) {
        const material = resolveMaterial({ preset, profile });
        for (const bezel of [4, 18, 40, 96]) {
          const offsets = offsetTable(sampleTable(material, bezel), material.index, material.thickness, bezel);
          for (const gain of [0.5, 1, maxRefraction]) {
            // At exactly the maximum gain the position is flat at the rim; allow Float32 rounding only.
            expect(folds(sampled(offsets, bezel, gain), 1e-5), `${preset}/${profile}/${bezel}/${gain}`).toBe(0);
          }
        }
      }
    }
  });

  it("keeps Snell offsets where they already compress without folding", () => {
    const material = resolveMaterial("clear");
    const grades = sampleTable(material, 18);
    const offsets = offsetTable(grades, material.index, material.thickness, 18);
    // The flat interior and the gentle part of the bevel are physical Snell offsets, unchanged.
    for (const i of [512, 400, 300]) expect(offsets[i]).toBeCloseTo(trace(grades[i], material.index, material.thickness), 6);
    // The rim still refracts more strongly than the bevel inside it: compressed, not flattened.
    expect(offsets[0]).toBeGreaterThan(offsets[64]);
    expect(offsets[64]).toBeGreaterThan(offsets[128]);
  });

  it("generated maps sample monotonically across the bottom rim at maximum gain", async () => {
    const captured: Uint8ClampedArray<ArrayBuffer>[] = [];
    const canvas = {
      getContext: () => ({
        createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(4 * width * height) }),
        putImageData: (image: { data: Uint8ClampedArray<ArrayBuffer> }) => { captured.push(image.data.slice()); },
      }),
      convertToBlob: async () => new Blob([]),
    } as unknown as OffscreenCanvas;
    const width = 160, height = 100;
    const args: MapArgs = { width, height, cols: width, rows: height, fieldKey: "test-fold",
      shape: resolveGeometry({ type: "rounded", radius: 20 }, width, height), material: resolveMaterial("clear"), displacement: true };
    const { scale } = await createMaps(args, canvas);
    const pixels = captured[0];
    const x = width / 2;
    const positions: number[] = [];
    for (let y = height - 1; y >= height - 30; y--) {
      const dy = scale * (pixels[4 * (y * width + x) + 1] / 255 - 0.5);
      positions.push(height - (y + 0.5) - maxRefraction * dy);
    }
    // Positions run outer to inner; one channel step of quantization is the only allowed regression.
    const step = (maxRefraction * scale) / 255;
    expect(positions.every(Number.isFinite)).toBe(true);
    expect(folds(positions, step)).toBe(0);
  });
});
