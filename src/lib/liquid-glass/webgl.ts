// Optional GPU scene backend, loaded on demand by the engine only when a surface
// refracts an explicit pixel source (<video>, <canvas>, or an image under changing geometry).
// It evaluates the same analytic geometry and the same optics tables (optics.ts) per pixel,
// so morphing and fusion need no map generation. It cannot see DOM pixels: none can.
import type { Box } from "./geometry";
import { offsetParts } from "./scenes";
import { offsetTable, sampleTable, type Material } from "./optics";
import { fragment, MAX_SHAPES, vertex } from "./webgl-shaders";

export type PixelSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
export type GpuConfig = {
  width: number;
  height: number;
  dpr: number;
  shapes: Box[];
  smoothness: number;
  material: Material;
  bezel: number;
  source: PixelSource;
  live?: unknown;
  glaze: number[];
  transmit: number[];
};
export type GpuSurface = {
  canvas: HTMLCanvasElement;
  update(config: GpuConfig): void;
  align(rect: { width: number; height: number }, offsetX: number, offsetY: number): void;
  redraw(): void;
  detach(): void;
};
type State = {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  lost: boolean;
  surfaces: Set<{ config: GpuConfig | null }>;
  textures: Map<PixelSource, { texture: WebGLTexture | null; frame: number | string }>;
  program: WebGLProgram | null;
  vao?: WebGLVertexArrayObject | null;
  uniforms: Record<string, WebGLUniformLocation | null>;
  lut: WebGLTexture | null;
  lutKey?: string;
  draws: number;
  uploads?: number;
};

let shared: State | undefined;
const watchers = new Set<(lost: boolean) => void>();
// Context loss and restoration notifications (true = lost), independent of surfaces.
export function watchGpu(callback: (lost: boolean) => void) {
  watchers.add(callback);
  return () => watchers.delete(callback);
}
function context() {
  if (shared) return shared;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const state: State = { canvas, gl, lost: false, surfaces: new Set(), textures: new Map(), program: null, lut: null, draws: 0, uniforms: {} };
  shared = state;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    state.lost = true;
    state.textures.clear(); state.program = null; state.lut = null;
    for (const watch of watchers) watch(true);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    state.lost = false;
    build(state);
    for (const watch of watchers) watch(false);
  });
  build(state);
  return state;
}

function build(state: State) {
  const { gl } = state;
  const compile = (type: number, text: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader compile failed");
    return shader;
  };
  const program = gl.createProgram();
  const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Program link failed");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const loc = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uniforms: State["uniforms"] = {};
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number; i < n; i++) {
    const name = gl.getActiveUniform(program, i)!.name;
    uniforms[name.replace(/\[0\]$/, "")] = gl.getUniformLocation(program, name);
  }
  state.program = program; state.vao = vao; state.uniforms = uniforms;
  state.lut = gl.createTexture();
  state.lutKey = "";
}

// One texture per source element, uploaded at most once per source frame for all surfaces.
function sourceTexture(state: State, source: PixelSource, frameId: number | string) {
  const { gl } = state;
  let entry = state.textures.get(source);
  if (!entry) { entry = { texture: gl.createTexture(), frame: -1 }; state.textures.set(source, entry); }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, entry.texture);
  if (entry.frame !== frameId) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); // throws SecurityError if tainted
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    entry.frame = frameId;
    state.uploads = (state.uploads ?? 0) + 1;
  }
  return entry;
}

function releaseTexture(state: State, source?: PixelSource) {
  if (!source || [...state.surfaces].some((surface) => surface.config?.source === source)) return;
  const entry = state.textures.get(source);
  if (entry) state.gl.deleteTexture(entry.texture);
  state.textures.delete(source);
}

function uploadTable(state: State, material: Material, bezel: number) {
  const key = [material.profile, material.relief, material.index, material.thickness, bezel].join();
  const { gl } = state;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.lut);
  if (state.lutKey === key) return;
  const grades = sampleTable(material, bezel);
  const offsets = offsetTable(grades, material.index, material.thickness, bezel);
  const data = new Float32Array(513 * 2);
  for (let i = 0; i <= 512; i++) {
    data[i] = offsets[i];
    data[513 + i] = -grades[i] / Math.hypot(1, grades[i]);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 513, 2, 0, gl.RED, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  state.lutKey = key;
}

// Map the source's displayed box (object-fit fill/cover/contain) to texture uv.
function sourceMatrix(source: PixelSource, rect: { width: number; height: number }, offsetX: number, offsetY: number) {
  const media = source as Partial<HTMLVideoElement & HTMLImageElement> & { width: number; height: number };
  const iw = media.videoWidth || media.naturalWidth || source.width, ih = media.videoHeight || media.naturalHeight || source.height;
  const style = source instanceof HTMLCanvasElement ? undefined : getComputedStyle(source);
  const fit = style?.objectFit ?? "fill";
  const contain = Math.min(rect.width / iw, rect.height / ih);
  const ratio = fit === "contain" ? contain : fit === "cover" ? Math.max(rect.width / iw, rect.height / ih)
    : fit === "scale-down" ? Math.min(1, contain) : 1;
  const width = fit === "fill" ? rect.width : iw * ratio;
  const height = fit === "fill" ? rect.height : ih * ratio;
  const [horizontal, vertical] = (style?.objectPosition || "50% 50%").split(/\s+(?![^(]*\))/).map(offsetParts);
  const x = horizontal.percent * (rect.width - width) / 100 + horizontal.px;
  const y = vertical.percent * (rect.height - height) / 100 + vertical.px;
  return { matrix: new Float32Array([1 / width, 0, 0, 0, 1 / height, 0,
    (offsetX - x) / width, (offsetY - y) / height, 1]), scale: iw / width };
}

export function gpuAvailable() {
  return typeof WebGL2RenderingContext === "function" && Boolean(context());
}

export function gpuStats() {
  return shared ? { surfaces: shared.surfaces.size, textures: shared.textures.size, draws: shared.draws, uploads: shared.uploads ?? 0, lost: shared.lost } : null;
}

// A surface draws into its own 2D canvas inside the glass decorator.
export function attachGpuSurface(layer: HTMLElement, before: Node, notification: {
  ready(): void; failed(error: unknown): void;
}): GpuSurface | null {
  const state = context();
  if (!state || state.lost) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "lg-gpu";
  const renderContext = canvas.getContext("2d");
  if (!renderContext) return null;
  const output = renderContext;
  layer.insertBefore(canvas, before);
  const surface: { invalid: boolean; config: GpuConfig | null; offset: number[]; rect: { width: number; height: number } | null;
    frame: number; video: number; stopFollow?: () => void } = { invalid: true, config: null, offset: [0, 0], rect: null, frame: 0, video: 0 };
  state.surfaces.add(surface);
  let raf = 0, detached = false, presented = false;
  const request = () => {
    if (!raf && !detached) raf = requestAnimationFrame(() => {
      try { draw(); }
      catch (error) { notification.failed(error); }
    });
  };
  function draw() {
    raf = 0;
    const config = surface.config;
    if (!config || !state || state.lost || !surface.rect) return;
    const { gl } = state, { width, height, dpr, shapes, material, bezel, glaze, transmit, source } = config;
    const ready = source instanceof HTMLVideoElement ? source.readyState >= 2 : source instanceof HTMLImageElement ? source.complete && source.naturalWidth : true;
    if (!ready) return;
    const pw = Math.max(1, Math.round(width * dpr)), ph = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    if (state.canvas.width < pw) state.canvas.width = pw;
    if (state.canvas.height < ph) state.canvas.height = ph;
    gl.viewport(0, state.canvas.height - ph, pw, ph);
    gl.useProgram(state.program);
    gl.bindVertexArray(state.vao ?? null);
    const u = state.uniforms;
    const frameId = source instanceof HTMLImageElement ?
      `${source.currentSrc || source.src}:${source.naturalWidth}:${source.naturalHeight}` : surface.frame;
    sourceTexture(state, source, frameId);
    uploadTable(state, material, bezel);
    gl.uniform1i(u.source, 0); gl.uniform1i(u.lut, 1);
    const { matrix, scale } = sourceMatrix(source, surface.rect, surface.offset[0], surface.offset[1]);
    gl.uniformMatrix3fv(u.toSource, false, matrix);
    gl.uniform1f(u.sourceScale, scale);
    gl.uniform2f(u.size, width, height);
    gl.uniform2f(u.dpr, pw / width, ph / height);
    const packed = new Float32Array(MAX_SHAPES * 4), radii = new Float32Array(MAX_SHAPES);
    shapes.slice(0, MAX_SHAPES).forEach((s, i) => { packed.set([s.x, s.y, s.width, s.height], i * 4); radii[i] = s.radius; });
    gl.uniform4fv(u.shapes, packed); gl.uniform1fv(u.radii, radii);
    gl.uniform1i(u.count, Math.min(MAX_SHAPES, shapes.length));
    gl.uniform1f(u.smoothness, config.smoothness);
    gl.uniform1f(u.bezel, bezel);
    gl.uniform1f(u.refraction, material.refraction);
    gl.uniform1f(u.zoom, material.zoom);
    gl.uniform1f(u.fringe, 2.5 / Math.max(2.25, dpr * 1.35));
    const angle = (material.lightAngle * Math.PI) / 180;
    gl.uniform2f(u.light, Math.cos(angle), Math.sin(angle));
    gl.uniform1f(u.fresnel, material.fresnel);
    gl.uniform1f(u.specular, material.specular);
    gl.uniform1f(u.saturation, material.saturation);
    gl.uniform1f(u.blur, material.blur);
    gl.uniform1f(u.brightness, material.brightness);
    gl.uniform1f(u.contrast, material.contrast);
    gl.uniform3fv(u.transmit, transmit);
    gl.uniform4fv(u.glaze, glaze);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    state.draws++;
    output.clearRect(0, 0, pw, ph);
    output.drawImage(state.canvas, 0, 0, pw, ph, 0, 0, pw, ph);
    surface.invalid = false;
    if (!presented) { presented = true; notification.ready(); }
  }
  // Live sources redraw per decoded video frame, or per animation frame while asked to.
  function follow(source: PixelSource) {
    if (surface.video) return;
    if (source instanceof HTMLVideoElement && "requestVideoFrameCallback" in source) {
      const step = () => { surface.frame++; request(); surface.video = source.requestVideoFrameCallback(step); };
      surface.video = source.requestVideoFrameCallback(step);
      surface.stopFollow = () => source.cancelVideoFrameCallback(surface.video);
    } else if (source.localName !== "img") {
      const step = () => { surface.frame++; request(); surface.video = requestAnimationFrame(step); };
      surface.video = requestAnimationFrame(step);
      surface.stopFollow = () => cancelAnimationFrame(surface.video);
    }
  }
  return {
    canvas,
    update(config) {
      const previous = surface.config?.source;
      if (previous !== config.source || config.live === false) {
        surface.stopFollow?.(); surface.stopFollow = undefined; surface.video = 0;
      }
      surface.config = config;
      if (previous !== config.source) releaseTexture(state, previous);
      if (config.live !== false) follow(config.source);
      request();
    },
    // Rects come from the engine's batched scene sync (measure all, then write all).
    align(rect, offsetX, offsetY) { surface.rect = rect; surface.offset = [offsetX, offsetY]; request(); },
    redraw() { surface.frame++; request(); },
    detach() {
      detached = true;
      cancelAnimationFrame(raf);
      surface.stopFollow?.();
      state.surfaces.delete(surface);
      canvas.remove();
      releaseTexture(state, surface.config?.source);
    },
  };
}
