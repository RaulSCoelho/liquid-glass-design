// The website's single entry to its glass engine (src/lib/liquid-glass/), written from the skill's
// guidance for this stack. The engine touches the DOM, so it loads only in the browser, inside client effects.
export { materials } from "./liquid-glass/materials";
export type { GlassOptions, Surface } from "./liquid-glass";

export type Destroyable = { destroy(): void };
export type Glass = typeof import("./liquid-glass");

type UserAgentData = { brands?: { brand: string }[] };

/**
 * The website opts in to the live-backdrop backend on the tested Chromium family.
 * The renderer separately checks for intervening backdrop roots. Browser brand and
 * syntax checks are eligibility signals; visual regression tests validate actual pixels.
 */
export function isVerifiedBackdropTarget(userAgentData: UserAgentData | undefined) {
  return Boolean(userAgentData?.brands?.some(({ brand }) => brand === "Chromium"));
}

/** The known image behind a specimen: the plate of the case it sits in. Glass over it uses the scene backend. */
export const plateOf = (host: Element) =>
  host.closest("[data-case]")?.querySelector<HTMLImageElement>("[data-plate]") ?? undefined;

let loading: Promise<Glass> | undefined;
let syncScenes: Glass["syncScenes"] | undefined;
export function syncMountedGlassScenes() { syncScenes?.(); }

export function loadGlass(): Promise<Glass> {
  loading ??= import("./liquid-glass").then((engine) => {
    const { userAgentData } = navigator as Navigator & { userAgentData?: UserAgentData };
    engine.configureGlass({ backdropVerified: isVerifiedBackdropTarget(userAgentData) });
    syncScenes = engine.syncScenes;
    return engine;
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
