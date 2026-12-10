import { describe, expect, it } from "vitest";
import { buildConfig } from "./config";

const clear = { refraction: 1, thickness: 22, bezel: 18, lightAngle: -65, specular: 0.5 };

describe("buildConfig", () => {
  it("exports only the material values that differ from the preset", () => {
    const { export: out } = buildConfig({ preset: "clear", values: { ...clear, thickness: 40 }, shape: "rounded", color: "" }, clear);
    expect(out).toEqual({
      format: "liquid-glass/config",
      version: 1,
      surface: { geometry: { type: "rounded", radius: 32 }, material: { preset: "clear", thickness: 40 } },
      usage: 'mountGlass(element, {"geometry":{"type":"rounded","radius":32},"material":{"preset":"clear","thickness":40}});',
    });
  });

  it("passes named shapes and colour tokens through as mountGlass options", () => {
    const { surface } = buildConfig({ preset: "lens", values: clear, shape: "pill", color: "success" }, undefined);
    expect(surface).toEqual({ geometry: "pill", material: { preset: "lens" }, color: "success" });
  });
});
