// One render of a surface: choose the backend, then show maps that are ready or request new ones.
import { schedule, type GlassOptions } from "./environment";
import { elasticPlan, resolveGeometry } from "./geometry";
import { gpu, gpuLost, gpuShapes } from "./gpu";
import { mapResolution } from "./maps";
import { resolveMaterial, type Material } from "./optics";
import { effectiveResolution, peekMaps, retainMaps } from "./resources";
import {
  applyClip, applyColor, applyOptics, cancelPending, clearGpu, effective, ensureProgressive, fallback, prepareShape, renderGpu, style,
  type Backend, type Candidate, type SurfaceState,
} from "./surface";
import type { PixelSource } from "./webgl";

const algorithm = "liquid-glass-aa-2";

// Pixel source for the scene backends: an <img>, <video>, <canvas> or a CSS-painted element.
function sceneSource(scene: GlassOptions["scene"]) {
  const element = scene instanceof Element ? scene : scene?.source;
  return element instanceof Element && element.isConnected ? element : null;
}

function selectBackend(s: SurfaceState, o: GlassOptions): Backend | null {
  const { environment, width, height, near, visible, shape } = s;
  if (width < 5 || height < 5 || (!near && !visible) || document.hidden || o.mode === "blur" || o.mode === "solid"
    || environment.reduced.matches || environment.forced.matches) return null;
  if (o.scene) {
    const source = sceneSource(o.scene);
    if (!source) return null;
    // Policy: live pixels, or geometry that keeps changing over pixels, go to the GPU;
    // static geometry over images or CSS paintings stays on the SVG scene filter.
    const live = source.localName === "video" || source.localName === "canvas";
    const wantsGpu = o.backend === "webgl" || live || (source.localName === "img" && (o.dynamic || shape?.mask));
    if (wantsGpu && o.backend !== "svg" && gpu !== null && !gpuLost && gpuShapes(shape, width, height)) return { kind: "webgl", source };
    if (!live && environment.canScene) return { kind: "scene", source };
    return null;
  }
  if (environment.canOptical && o.backdropVerified === true) return { kind: "optical" };
  return null;
}

export function render(s: SurfaceState, peekOnly = false): boolean {
  if (s.stopped) return false;
  const { layer, environment } = s;
  const o = effective(s);
  const material: Material = resolveMaterial(o.material);
  const priority = s.visible ? 2 : 1;
  s.issue = undefined;
  style(layer, "--lg-blur", material.blur + "px");
  style(layer, "--lg-saturation", String(material.saturation));
  style(layer, "--lg-tint-opacity", String(material.tintOpacity));
  try {
    applyColor(s, o);
    ensureProgressive(s, o);
    if (s.width && s.height) prepareShape(s, o);
    const { width, height } = s;
    const nextBackend = selectBackend(s, o);
    if (nextBackend?.kind === "webgl") { if (!peekOnly) renderGpu(s, o, material, nextBackend.source as PixelSource); return true; }
    if (s.gpuSurface) clearGpu(s);
    const shape = s.shape!;
    const streaming = Boolean(o.dynamic || shape?.mask);
    if (!nextBackend && !(shape?.mask && width && height && (s.near || s.visible) && !document.hidden
      && !(o.mode === "solid" || environment.reduced.matches || environment.forced.matches))) {
      if (peekOnly) return false;
      cancelPending(s); fallback(s); s.resolvedMaterial = material; return true;
    }
    if (!streaming && !peekOnly) {
      const remaining = s.resizeDeadline - performance.now();
      if (remaining > 0) { schedule(s.render, remaining); return true; }
    }
    const bezel = Math.min(material.bezel, Math.min(width, height) / 2);
    const plan = o.elastic && material.zoom === 1 && !shape.mask ? elasticPlan(shape, width, height, bezel) : null;
    const mapWidth = plan ? plan.width : width, mapHeight = plan ? plan.height : height;
    const mapShape = plan ? resolveGeometry(o.geometry, mapWidth, mapHeight) : shape;
    // Streaming geometry renders a draft grid while it keeps changing, then converges.
    const drafting = streaming && performance.now() - s.lastGeometryChange < 120;
    const { cols, rows } = effectiveResolution(mapResolution(mapWidth, mapHeight, drafting ? "low" : (o.quality ?? "standard"), environment.dpr,
      { bezel, radii: mapShape.analytic?.radii }));
    const fieldKey = JSON.stringify([algorithm, mapWidth, mapHeight, cols, rows, mapShape.path, mapShape.fillRule,
      Boolean(mapShape.analytic), mapShape.analytic?.union, mapShape.analytic?.smoothness]);
    const profile = [fieldKey, material.profile, material.relief, bezel];
    const keys: { displacement?: string; highlight?: string; mask?: string } = {};
    if (nextBackend) {
      keys.displacement = JSON.stringify(["rg", ...profile, material.index, material.thickness, material.zoom]);
      keys.highlight = JSON.stringify(["rim", ...profile, material.lightAngle, material.fresnel || undefined]);
    }
    if (shape.mask) keys.mask = JSON.stringify(["mask", fieldKey]);
    const key = Object.values(keys).join("|");
    if (peekOnly) return s.active?.key === key || peekMaps(keys);
    const install = (candidate: Candidate) => {
      candidate.maskUrl = (candidate.backend ? candidate.pack![2] : candidate.pack![0])?.url;
      if (candidate.backend) applyOptics(s, o, candidate, material);
      else { fallback(s); applyClip(s, candidate.clipShape, candidate.maskUrl); }
    };
    if (s.active?.key === key && (s.active.backend?.kind ?? null) === (nextBackend?.kind ?? null)) {
      cancelPending(s);
      s.active.backend = nextBackend;
      install(s.active);
      return true;
    }
    // A geometry change makes the shown maps misaligned unless the surface streams.
    const geometryKey = JSON.stringify([mapWidth, mapHeight, mapShape.path, mapShape.fillRule, mapShape.analytic?.union]);
    if (!streaming && s.active && s.active.geometryKey !== geometryKey) { cancelPending(s); fallback(s); }
    const inFlight = s.pending && !s.pending.pack && !s.pending.error;
    if (s.pending?.key !== key && !(streaming && inFlight)) {
      cancelPending(s);
      const lease = retainMaps(keys, { fieldKey, width: mapWidth, height: mapHeight, cols, rows, shape: mapShape, material, bezel }, priority);
      const candidate: Candidate = { key, lease, pack: lease.pack, geometryKey, plan, backend: nextBackend,
        clipShape: plan ? { ...mapShape, radiusCss: mapShape.radiusCss } : shape };
      s.pending = candidate;
      if (!candidate.pack) lease.ready.then((pack) => {
        if (s.pending !== candidate || s.stopped) return;
        candidate.pack = pack;
        schedule(s.render);
      }, (error: unknown) => {
        if (s.pending !== candidate || s.stopped) return;
        candidate.error = error;
        schedule(s.render);
      });
    }
    const pending = s.pending!;
    if (pending.error) {
      if ((pending.error as { name?: unknown }).name === "AbortError") { cancelPending(s); schedule(s.render); return true; }
      throw pending.error;
    }
    if (pending.pack) {
      const ready = pending;
      s.pending = undefined;
      ready.backend = nextBackend;
      install(ready);
      if (s.active !== ready) s.active?.lease.release();
      s.active = ready;
      // Streaming: the newest request may already differ from what just landed.
      if (streaming && ready.key !== key) schedule(s.render);
    } else {
      pending.lease.priority(priority);
      if (streaming && s.active) install(s.active);
    }
    if (streaming) { clearTimeout(s.settleTimer); s.settleTimer = setTimeout(() => schedule(s.render), 140); }
    if (!s.active) s.resolvedMaterial = material;
  } catch (error) {
    cancelPending(s);
    fallback(s);
    s.issue = String((error as Error)?.message ?? error);
    s.resolvedMaterial = material;
  } finally {
    if (typeof s.options.onRender === "function" && !peekOnly) queueMicrotask(s.options.onRender);
  }
  return true;
}
