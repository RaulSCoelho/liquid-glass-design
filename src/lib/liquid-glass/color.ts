export type GlassColor = { name: string; css: string };

let colorContext: CanvasRenderingContext2D | null | undefined;
/** Any CSS color as sRGB channels in 0–1, or null when it is fully transparent. */
export function colorToRgb(value: string): number[] | null {
  colorContext ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!colorContext) return null;
  colorContext.clearRect(0, 0, 1, 1);
  colorContext.fillStyle = "#000";
  colorContext.fillStyle = value;
  colorContext.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = colorContext.getImageData(0, 0, 1, 1).data;
  return a ? [r / 255, g / 255, b / 255] : null;
}

// Semantic names resolve to CSS custom properties (--lg-color-NAME), so an application's
// existing tokens and themes drive glass colors without duplicating the palette.
export function resolveGlassColor(color: unknown): GlassColor | null {
  if (typeof color !== "string" || !color.trim() || color === "default" || color === "none") return null;
  const value = color.trim();
  if (value.startsWith("--")) return { name: value.slice(2), css: "var(" + value + ")" };
  if (/^[a-z][\w-]*$/i.test(value) && !CSS.supports("color", value)) return { name: value, css: "var(--lg-color-" + value + ")" };
  if (CSS.supports("color", value)) return { name: "custom", css: value };
  return null;
}
