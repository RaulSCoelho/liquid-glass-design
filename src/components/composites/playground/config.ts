// Builds the skill's liquid-glass/config export (references/playground.md): `surface` is literally the
// mountGlass options object, and `material` holds only what differs from its preset.
export const keys = ["refraction", "thickness", "bezel", "lightAngle", "specular"] as const;
export type MaterialValues = Record<(typeof keys)[number], number>;

export type Settings = { preset: string; values: MaterialValues; shape: string; color: string };

export function buildConfig(settings: Settings, preset: MaterialValues | undefined) {
  const material: Partial<MaterialValues> & { preset: string } = { preset: settings.preset };
  for (const key of keys) {
    if (preset && settings.values[key] !== preset[key]) material[key] = settings.values[key];
  }
  const surface = {
    geometry: settings.shape === "rounded" ? { type: "rounded", radius: 32 } : settings.shape,
    material,
    ...(settings.color && { color: settings.color }),
  };
  const usage = `mountGlass(element, ${JSON.stringify(surface)});`;
  return { surface, export: { format: "liquid-glass/config", version: 1, surface, usage } };
}
