// The GPU backend is a separate module, fetched only when a surface needs it.
import { notifyEnvironment } from "./environment";
import type { Box, Shape } from "./geometry";

type WebGlModule = typeof import("./webgl");

/** undefined: not loaded yet; null: unavailable. */
export let gpu: WebGlModule | null | undefined;
export let gpuLost = false;
let gpuLoading: Promise<void> | undefined;

export function loadGpu() {
  gpuLoading ??= import("./webgl").then((module) => {
    gpu = module.gpuAvailable() ? module : null;
    gpu?.watchGpu((lost) => { gpuLost = lost; notifyEnvironment(); });
  }).catch(() => { gpu = null; });
  return gpuLoading;
}

export function gpuStats() { return gpu?.gpuStats() ?? null; }

// Rounded boxes, capsules, circles and unions have the same closed form on the GPU.
export function gpuShapes(shape: Shape | undefined, width: number, height: number): { shapes: Box[]; smoothness: number } | null {
  const a = shape?.analytic;
  if (!a) return null;
  if (a.union) return { shapes: a.union, smoothness: a.smoothness ?? 0 };
  if (a.circle !== undefined) return { shapes: [{ x: width / 2 - a.circle, y: height / 2 - a.circle, width: 2 * a.circle, height: 2 * a.circle, radius: a.circle }], smoothness: 0 };
  if (a.radii && a.radii.every((r) => r === a.radii![0])) return { shapes: [{ x: 0, y: 0, width, height, radius: a.radii[0] }], smoothness: 0 };
  return null;
}
