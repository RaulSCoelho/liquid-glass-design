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

export type MaterialOption = string | (Partial<Material> & { preset?: string }) | undefined;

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

export const materials = Object.freeze({
  clear,
  frost: Object.freeze({ ...clear, relief: 7, thickness: 15, blur: 7, tintOpacity: 0.36 }),
  lip: Object.freeze({ ...clear, profile: "lip" as const, bezel: 20, thickness: 18 }),
  lens: Object.freeze({ ...clear, thickness: 27, zoom: 1.2, blur: 0 }),
});

