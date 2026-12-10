import { describe, expect, it } from "vitest";
import { isVerifiedBackdropTarget } from "./glass";

describe("isVerifiedBackdropTarget", () => {
  it("accepts Chromium-based browsers, the pixel-verified target", () => {
    expect(isVerifiedBackdropTarget({ brands: [{ brand: "Google Chrome" }, { brand: "Chromium" }] })).toBe(true);
  });

  it("keeps the fallback where the brand list is missing or not Chromium", () => {
    expect(isVerifiedBackdropTarget(undefined)).toBe(false);
    expect(isVerifiedBackdropTarget({ brands: [{ brand: "Not.A/Brand" }] })).toBe(false);
  });
});
