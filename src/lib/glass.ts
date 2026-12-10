// The website's single entry to its glass engine (src/lib/liquid-glass/), written from the skill's
// guidance for this stack. The engine touches the DOM, so it loads only in the browser, inside client effects.
import type { Animation, Spring, SpringOption } from "./liquid-glass/motion";

/** mountGlass options (geometry, material, color, scene, mode, …); the engine validates them. */
export type GlassOptions = Record<string, unknown>;

export type Surface = {
  update(changes: GlassOptions): void;
  inspect(): { mode: string } & Record<string, unknown>;
  destroy(): void;
};

export type Destroyable = { destroy(): void };
type Behaviour = Destroyable & { surface: Surface; update(changes: GlassOptions): void };

/** The slice of the engine API the site uses (src/lib/liquid-glass/index.ts). */
export type Glass = {
  materials: Record<string, Record<string, unknown>>;
  configureGlass(defaults: GlassOptions): void;
  syncScenes(): void;
  mountGlass(host: Element, options?: GlassOptions): Surface;
  glassButton(host: Element, options?: GlassOptions): Behaviour;
  glassTabs(list: Element, options?: GlassOptions): Behaviour & { select(index: number): void; readonly selected: number };
  glassDraggable(host: Element, options?: GlassOptions): Destroyable & { surface: Surface };
  glassGroup(container: Element, options?: GlassOptions): Destroyable & { readonly surface: Surface | null; refresh(): void; refreshNow(): void };
  glassMorph(host: Element, options?: GlassOptions): Destroyable & { surface: Surface; to(next: Record<string, number>, options?: GlassOptions): void };
  animate<T extends Record<string, number>>(initial: T, options?: {
    spring?: SpringOption;
    precision?: number;
    onFrame?: (values: T, velocities: Record<string, number>) => void;
    onRest?: (values: T) => void;
  }): Animation<T>;
  springs: Readonly<Record<"snappy" | "smooth" | "bouncy" | "gentle", Readonly<Spring>>>;
  stretch(vx: number, vy?: number, options?: { gain?: number; max?: number }): { sx: number; sy: number };
  onMotionFrame(callback: () => void): () => void;
};

type UserAgentData = { brands?: { brand: string }[] };

/**
 * Live-backdrop refraction (SVG Backdrop) is pixel-verified only in Blink: the skill's browser-check
 * runner validates it in Chromium, and WebKit accepts the syntax without drawing it. This is the one
 * central place that declares the verified target; every other browser keeps the shared fallback.
 */
export function isVerifiedBackdropTarget(userAgentData: UserAgentData | undefined) {
  return Boolean(userAgentData?.brands?.some(({ brand }) => brand === "Chromium"));
}

/** The known image behind a specimen: the plate of the case it sits in. Glass over it uses the scene backend. */
export const plateOf = (host: Element) =>
  host.closest("[data-case]")?.querySelector<HTMLImageElement>("[data-plate]") ?? undefined;

let loading: Promise<Glass> | undefined;

export function loadGlass(): Promise<Glass> {
  loading ??= import("./liquid-glass").then((engine) => {
    // The engine's option types are stricter than the site's open GlassOptions record.
    const glass = engine as unknown as Glass;
    const { userAgentData } = navigator as Navigator & { userAgentData?: UserAgentData };
    glass.configureGlass({ backdropVerified: isVerifiedBackdropTarget(userAgentData) });
    return glass;
  });
  return loading;
}
