import { afterEach, describe, expect, it, vi } from "vitest";
import { elasticPlan, resolveGeometry, unionField, type GeometryOption } from "./geometry";
import { springStep, stretch } from "./motion";

// Reference integrator for x'' = -(k x + c v) / m.
function rk4(x: number, v: number, dt: number, k: number, c: number, m = 1, steps = 20000) {
  const h = dt / steps, a = (x: number, v: number) => -(k * x + c * v) / m;
  for (let i = 0; i < steps; i++) {
    const k1x = v, k1v = a(x, v);
    const k2x = v + (h / 2) * k1v, k2v = a(x + (h / 2) * k1x, v + (h / 2) * k1v);
    const k3x = v + (h / 2) * k2v, k3v = a(x + (h / 2) * k2x, v + (h / 2) * k2v);
    const k4x = v + h * k3v, k4v = a(x + h * k3x, v + h * k3v);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return [x, v];
}

describe("motion", () => {
  it("closed-form spring matches numerical integration in every damping regime", () => {
    for (const [k, c] of [[360, 22], [400, 40], [220, 60]]) { // under, critical, over
      const [x, v] = springStep(1, -3, 0.137, k, c);
      const [rx, rv] = rk4(1, -3, 0.137, k, c);
      expect(Math.abs(x - rx)).toBeLessThan(1e-9);
      expect(Math.abs(v - rv)).toBeLessThan(1e-7);
    }
  });

  it("spring is frame-rate independent: 30, 60, 120 and 144 Hz reach the same state", () => {
    const run = (hz: number) => {
      let s: [number, number] = [1, 0];
      for (let i = 0; i < hz / 2; i++) s = springStep(s[0], s[1], 1 / hz, 520, 38);
      return s;
    };
    const reference = run(60);
    for (const hz of [30, 120, 144]) {
      const [x, v] = run(hz);
      expect(Math.abs(x - reference[0])).toBeLessThan(1e-9);
      expect(Math.abs(v - reference[1])).toBeLessThan(1e-7);
    }
    expect(springStep(0.5, 2, 0, 520, 38)).toEqual([0.5, 2]);
  });

  // Chromium cuts and mirrors the backdrop of any backdrop-filter scaled below 1, so the stretch only grows.
  it("velocity stretch only grows along the motion, saturates, and is neutral at rest", () => {
    expect(stretch(0, 0)).toEqual({ sx: 1, sy: 1 });
    let previous = 1;
    for (const v of [200, 800, 2000, 8000, 1e6]) {
      const { sx, sy } = stretch(v, 0);
      expect(sy).toBe(1);
      expect(sx > previous && sx <= 1.18 + 1e-12).toBe(true);
      previous = sx;
    }
    for (const [x, y] of [[3000, 1500], [-900, 2400], [700, -700], [-1, 0], [0, 1]]) {
      const { sx, sy } = stretch(x, y);
      expect(sx >= 1 && sy >= 1 && sx <= 1.18 && sy <= 1.18).toBe(true);
      expect(Math.abs(x) >= Math.abs(y) ? sx >= sy : sy >= sx).toBe(true);
    }
    const vertical = stretch(0, -3000);
    expect(vertical.sy > 1 && vertical.sx === 1).toBe(true);
  });
});

describe("geometry", () => {
  it("union field: gradient matches finite differences and fusion bridges the gap", () => {
    const shapes = [{ x: 0, y: 0, width: 40, height: 40, radius: 20 }, { x: 48, y: 0, width: 40, height: 40, radius: 20 }];
    const field = unionField(shapes, 16, 0);
    const at = (x: number, y: number) => { const out = new Float64Array(3); field(x, y, out); return out; };
    // Points on the rim and inside the blend band (not on the medial seam).
    for (const [x, y] of [[44, 4], [44, 36], [30, 3], [58, 37], [2, 20], [86, 18], [20, 1]]) {
      const d = 1e-4, [, gx, gy] = at(x, y);
      const fx = (at(x + d, y)[0] - at(x - d, y)[0]) / (2 * d), fy = (at(x, y + d)[0] - at(x, y - d)[0]) / (2 * d);
      expect(Math.abs(gx - fx)).toBeLessThan(1e-3);
      expect(Math.abs(gy - fy)).toBeLessThan(1e-3);
    }
    // Gap midpoint: each disc gives -4, the smooth max adds smoothness/4 (0 at 16, +2 at 24).
    const out = new Float64Array(3);
    expect(Math.abs(at(44, 20)[0])).toBeLessThan(1e-12);
    unionField(shapes, 24, 0)(44, 20, out);
    expect(Math.abs(out[0] - 2)).toBeLessThan(1e-12);
    unionField(shapes, 0, 0)(44, 20, out);
    expect(out[0]).toBeLessThan(0);
    // Far from the junction the union equals the nearest shape exactly.
    expect(Math.abs(at(20, 20)[0] - 20)).toBeLessThan(1e-12);
  });

  it("elastic plan: canonical map is size-invariant and declines tiny surfaces", () => {
    const plan = (w: number, h: number, geometry: GeometryOption = { type: "rounded", radius: 12 }) =>
      elasticPlan(resolveGeometry(geometry, w, h), w, h, 18);
    const a = plan(200, 60)!, b = plan(437, 61)!;
    expect(a.capX).toBe(20);
    expect(a.width).toBe(2 * 20 + 4);
    expect([a.width, a.capX, a.span]).toEqual([b.width, b.capX, b.span]);
    expect(plan(30, 30)).toBeNull();
    expect(plan(200, 60, { type: "path", d: "M0 0 H1 V1 Z" })).toBeNull();
    const tall = plan(30, 200)!;
    expect(!tall.sliceX && tall.sliceY && tall.width === 30).toBe(true);
  });
});

describe("resolveGlassColor", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("resolves semantic tokens, custom properties and CSS colours", async () => {
    vi.stubGlobal("CSS", { supports: (property: string, value: string) => property === "color" && /^(#|rgb|hsl|oklch|red$|blue$)/.test(value) });
    const { resolveGlassColor } = await import("./color");
    expect(resolveGlassColor("primary")).toEqual({ name: "primary", css: "var(--lg-color-primary)" });
    expect(resolveGlassColor("brand-mint")).toEqual({ name: "brand-mint", css: "var(--lg-color-brand-mint)" });
    expect(resolveGlassColor("--my-glass")).toEqual({ name: "my-glass", css: "var(--my-glass)" });
    expect(resolveGlassColor("#ff0066")).toEqual({ name: "custom", css: "#ff0066" });
    expect(resolveGlassColor("red")).toEqual({ name: "custom", css: "red" });
    for (const none of [undefined, "", "none", "default", "  ", 42, "not a colour!"]) expect(resolveGlassColor(none)).toBeNull();
  });
});
