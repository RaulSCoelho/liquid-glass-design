import { describe, expect, it } from "vitest";
import { distanceTransform } from "./distance-transform";
import { analyticField, resolveGeometry, type GeometryOption } from "./geometry";
import { createMaps, mapResolution, zoomFactor, type MapArgs } from "./maps";
import { encodeOffset, interpolate, resolveMaterial, sampleTable, slope, trace } from "./optics";
import { resourceStats, retainMaps } from "./resources";

describe("optics", () => {
  it("Snell produces signed, finite offsets and neutral transmission", () => {
    expect(trace(0.8, 1, 10)).toBe(0);
    expect(trace(0, 1.5, 10)).toBe(0);
    expect(trace(Infinity, 1.5, 10)).toBe(0);
    expect(trace(2, 1.5, 0)).toBe(0);
    const incidence = Math.atan(1);
    const transmitted = incidence - Math.atan(trace(1, 1.5, 20) / 20);
    expect(Math.abs(Math.sin(incidence) - 1.5 * Math.sin(transmitted))).toBeLessThan(1e-12);
    expect(trace(1, 1.5, 20)).toBeGreaterThan(0);
    expect(trace(-1, 1.5, 20)).toBe(-trace(1, 1.5, 20));
  });

  it("analytic slopes match finite differences, including both signs of the lip", () => {
    const f = (profile: string, t: number) => {
      const p = profile === "circle" ? 2 : 4;
      const height = (1 - (1 - t) ** p) ** (1 / p);
      if (profile === "concave") return 1 - height;
      if (profile === "lip") return height + (1 - 2 * height) * t ** 3 * (t * (6 * t - 15) + 10);
      return height;
    };
    for (const profile of ["circle", "squircle", "concave", "lip"]) {
      for (const u of [0.04, 0.15, 0.4, 0.7, 0.9]) {
        const delta = 1e-5;
        const expected = (f(profile, u + delta) - f(profile, u - delta)) / (2 * delta);
        expect(Math.abs(slope(profile, u) - expected)).toBeLessThan(1e-5);
      }
      expect(Number.isFinite(slope(profile, 0))).toBe(true);
      expect(slope(profile, 1)).toBe(0);
    }
    expect(slope("lip", 0.08) > 0 && slope("lip", 0.65) < 0).toBe(true);
    expect(interpolate(sampleTable(resolveMaterial(), 14), 1)).toBe(0);
  });

  it("quantized channels obey SVG source offsets and bounded error", () => {
    expect([-20, 0, 20].map((value) => encodeOffset(value, 40))).toEqual([0, 128, 255]);
    expect(encodeOffset(0, 0)).toBe(128);
    for (let offset = -20; offset <= 20; offset += 0.02) {
      const decoded = 40 * (encodeOffset(offset, 40) / 255 - 0.5);
      expect(Math.abs(offset - decoded)).toBeLessThanOrEqual(40 / 510 + 1e-9);
    }
  });

  it("anisotropic distance transform matches brute force for both seed classes", () => {
    const w = 11, h = 7, sx = 0.9, sy = 1.3;
    const mask = Uint8Array.from({ length: w * h }, (_, i) => Number((i * 13) % 19 < 7));
    for (const seed of [0, 1]) {
      const result = distanceTransform(mask, w, h, sx, sy, seed);
      for (let i = 0; i < mask.length; i++) {
        let min = Infinity;
        for (let j = 0; j < mask.length; j++) {
          if (mask[j] !== seed) continue;
          min = Math.min(min, (((i % w) - (j % w)) * sx) ** 2 + ((Math.floor(i / w) - Math.floor(j / w)) * sy) ** 2);
        }
        expect(Math.abs(result[i] - min)).toBeLessThan(1e-4);
      }
    }
  });

  it("geometry and materials validate and keep independent dimensions", () => {
    expect(resolveGeometry("circle", 200, 50).path).toContain("A 0.125 0.5");
    expect(resolveGeometry({ type: "path", d: "M0 0 H1 V1 Z", fillRule: "evenodd" }, 100, 80).fillRule).toBe("evenodd");
    expect(() => resolveGeometry({ type: "path", d: "<svg>" }, 100, 80)).toThrow();
    expect(resolveGeometry({ type: "rounded", radius: [100, 20, 60, 13] }, 10, 6).path).not.toContain("NaN");
    expect(resolveMaterial({ preset: "lip", thickness: -2, index: NaN }).thickness).toBe(0);
    expect(resolveMaterial({ preset: "unknown", index: 100 }).index).toBe(2.5);
    // Zoom below 1 is a wide field (a glass ball); the range stops at half and one and a half.
    expect(resolveMaterial({ preset: "lens", zoom: 0.7 }).zoom).toBe(0.7);
    expect(resolveMaterial({ preset: "lens", zoom: 0.1 }).zoom).toBe(0.5);
  });

  it("analytic circle and mixed rounded corners have correct distances and normals", () => {
    const at = (shape: GeometryOption, w: number, h: number) => (x: number, y: number) => {
      const output: number[] = [];
      analyticField(resolveGeometry(shape, w, h), w, h)!(x, y, output);
      return output;
    };
    const circle = at("circle", 32, 24);
    expect(circle(16, 12)).toEqual([12, 0, 0]);
    expect(circle(3, 12)).toEqual([-1, 1, 0]);
    expect(circle(6, 12)).toEqual([2, 1, 0]);
    const card = at({ type: "rounded", radius: [20, 6, 14, 4] }, 100, 64);
    const r = 16 / Math.sqrt(2);
    const [distance, dx, dy] = card(20 - r, 20 - r);
    expect(Math.abs(distance - 4)).toBeLessThan(1e-10);
    expect(Math.abs(dx - 1 / Math.sqrt(2)) < 1e-10 && Math.abs(dx - dy) < 1e-10).toBe(true);
    // The quarter arc and its tangent straight edge agree on both sides of the join.
    const left = card(19.99, 2), right = card(20.01, 2);
    expect(Math.hypot(left[1] - right[1], left[2] - right[2])).toBeLessThan(0.002);
    const pill = at("pill", 80, 24)(40, 2);
    expect(pill[0] === 2 && pill[1] === 0 && pill[2] === 1).toBe(true);
  });

  it("small surfaces supersample by default, react to DPR and fit central budgets", () => {
    expect(mapResolution(24, 24, "standard", 1)).toEqual({ cols: 60, rows: 60 });
    expect(mapResolution(24, 24, "standard", 3)).toEqual({ cols: 72, rows: 72 });
    const large = mapResolution(1400, 800, "standard", 3);
    expect(large.cols * large.rows).toBeLessThanOrEqual(160000);
    expect(mapResolution(8000, 8, "high", 3).cols).toBeLessThanOrEqual(1600);
    expect(mapResolution(64, 64, "standard", 1, { bezel: 3 }).cols).toBe(170);
    expect(mapResolution(64, 64, "standard", 1, { radii: [1, 0, 20, 18] }).cols).toBe(192);
  });

  it("distance transform has no finite distance when the mask has no matching seed", () => {
    expect([...distanceTransform(new Uint8Array(6), 3, 2, 1, 2, 1)]).toEqual(Array(6).fill(Infinity));
  });

  it("map leases deduplicate the same key and discard unused jobs independently", async () => {
    const args = {} as MapArgs;
    const before = resourceStats();
    const first = retainMaps({ displacement: "test-displacement-a" }, args, 0);
    const shared = retainMaps({ displacement: "test-displacement-a" }, args, 0);
    const distinct = retainMaps({ displacement: "test-displacement-b" }, args, 0);
    const queued = resourceStats();
    expect(queued.misses - before.misses).toBe(2);
    expect(queued.deduplicated - before.deduplicated).toBe(1);
    expect(queued.queued - before.queued).toBe(2);
    for (const lease of [first, shared, distinct]) lease.release();
    const results = await Promise.allSettled([first.ready, shared.ready, distinct.ready]);
    const reasons = results.map((result) => (result.status === "rejected" ? result.reason : null));
    expect(reasons.every((reason) => reason?.name === "AbortError")).toBe(true);
    expect(reasons[0]).toBe(reasons[1]);
    expect(reasons[0]).not.toBe(reasons[2]);
    expect(resourceStats().queued).toBe(before.queued);
  });

  it("analytic circle mask keeps a transparent exterior and partial edge coverage", async () => {
    let pixels = new Uint8ClampedArray();
    const canvas = {
      getContext: () => ({
        createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(4 * width * height) }),
        putImageData: (image: { data: Uint8ClampedArray<ArrayBuffer> }) => { pixels = image.data; },
      }),
      convertToBlob: async () => new Blob([pixels]),
    } as unknown as OffscreenCanvas;
    const args: MapArgs = { width: 9, height: 9, cols: 9, rows: 9, fieldKey: "test-circle",
      shape: resolveGeometry("circle", 9, 9), material: resolveMaterial(), mask: true };
    const { maskBlob } = await createMaps(args, canvas);
    const rgba = new Uint8Array(await maskBlob!.arrayBuffer());
    const alpha = (x: number, y: number) => rgba[(y * args.cols + x) * 4 + 3];
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(4, 4)).toBe(255);
    expect(alpha(1, 1)).toBeGreaterThan(0);
    expect(alpha(1, 1)).toBeLessThan(255);
    expect(alpha(1, 1)).toBe(alpha(7, 7));
    await expect(createMaps(args, { getContext: () => null } as unknown as OffscreenCanvas)).rejects.toThrow(/Canvas 2D unavailable/);
  });

  it("widens the field below zoom 1 without sampling beyond the shape", () => {
    // A circle of radius 50: the sample radius d (1 + factor) grows with d, is d / Z at the centre and reaches the edge.
    const R = 50, Z = 0.5, sampled = (d: number) => d * (1 + zoomFactor(Z, 1, d, R - d));
    expect(zoomFactor(Z, 1, 0, R)).toBe(1 / Z - 1);
    let last = 0;
    for (let d = 1; d <= R; d++) {
      expect(sampled(d)).toBeLessThanOrEqual(R + 1e-9);
      expect(sampled(d)).toBeGreaterThan(last);
      last = sampled(d);
    }
    expect(sampled(R)).toBeCloseTo(R, 9);
    expect(zoomFactor(1.2, 0.25, 10, 5)).toBe((1 / 1.2 - 1) * 0.5);
  });
  it("keeps zoom on the medial axis of a wide rounded box, where the normal vanishes", async () => {
    let pixels = new Uint8ClampedArray();
    const canvas = {
      getContext: () => ({
        createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(4 * width * height) }),
        putImageData: (image: { data: Uint8ClampedArray<ArrayBuffer> }) => { pixels = image.data; },
      }),
      convertToBlob: async () => new Blob([pixels]),
    } as unknown as OffscreenCanvas;
    // An odd row count puts a sample row exactly on the horizontal centre line (dy = 0).
    const args: MapArgs = { width: 47, height: 25, cols: 47, rows: 25, fieldKey: "test-medial-zoom",
      shape: resolveGeometry({ type: "rounded", radius: 10 }, 47, 25), material: resolveMaterial({ zoom: 1.2, bezel: 6 }), displacement: true };
    const { displacementBlob } = await createMaps(args, canvas);
    const rgba = new Uint8Array(await displacementBlob!.arrayBuffer());
    const red = (x: number, y: number) => rgba[(y * args.cols + x) * 4];
    for (const x of [8, 15, 31, 38]) {
      expect(red(x, 12)).not.toBe(128);
      expect(Math.abs(red(x, 12) - red(x, 11))).toBeLessThanOrEqual(1);
    }
  });
});
