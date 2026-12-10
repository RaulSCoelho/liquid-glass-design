// Public entry of the website's glass engine. Client-only: every module touches the DOM when called.
import { resourceStats } from "./resources";
import { scenes } from "./scenes";
import { observed } from "./environment";
import { svgStats } from "./svg-defs";

export { materials, resolveMaterial } from "./optics";
export { configureGlass, type GlassOptions } from "./environment";
export { syncScenes } from "./scenes";
export { resolveGlassColor } from "./color";
export { gpuStats } from "./gpu";
export { mountGlass, type Surface } from "./mount";
export { glassTabs } from "./tabs";
export { glassButton, glassDraggable, glassGroup, glassMorph } from "./components";
export { animate, onMotionFrame, pressable, reducedMotion, springs, stretch } from "./motion";

export function glassStats() {
  return { ...resourceStats(), mounted: observed.size, ...svgStats(), scenes: scenes.size };
}
