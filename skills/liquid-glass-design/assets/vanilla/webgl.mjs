// Optional GPU scene backend, loaded on demand by liquid-glass.mjs only when a surface
// refracts an explicit pixel source (<video>, <canvas>, or an image under changing geometry).
// It evaluates the same analytic geometry and the same optics tables (optics.mjs) per pixel,
// so morphing and fusion need no map generation. It cannot see DOM pixels: none can.
import { sampleTable, trace } from './optics.mjs';
import { offsetParts } from './source-position.mjs';

const MAX_SHAPES = 32;
const vertex = `#version 300 es
in vec2 a;
out vec2 v;
void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;
const fragment = `#version 300 es
precision highp float;
in vec2 v;
out vec4 o;
uniform sampler2D source;
uniform sampler2D lut;          // row 0: Snell offsets, row 1: lateral normal, 513 entries
uniform vec2 size;              // surface CSS px
uniform vec2 dpr;               // device px per CSS px (x, y)
uniform vec4 shapes[${MAX_SHAPES}]; // x, y, w, h in surface CSS px
uniform float radii[${MAX_SHAPES}];
uniform int count;
uniform float smoothness, bezel, refraction, zoom, fringe;
uniform vec2 light;
uniform float fresnel, specular, saturation, blur, brightness, contrast;
uniform vec3 transmit;
uniform vec4 glaze;             // rgb + alpha, composited after refraction like the CSS tint
uniform mat3 toSource;          // surface CSS px -> source texture uv
uniform float sourceScale;      // source texels per CSS px (for blur level)

vec3 box(vec4 s, float r, vec2 p){
  vec2 h = s.zw * .5, q0 = p - s.xy - h;
  vec2 q = abs(q0) - h + r, sg = vec2(q0.x < 0. ? -1. : 1., q0.y < 0. ? -1. : 1.);
  if (q.x > 0. && q.y > 0.) { float l = length(q); return vec3(r - l, -sg * q / l); }
  float d = r - max(q.x, q.y);
  if (q.x > 0. || q.y > 0.) return vec3(d, q.x > 0. ? -sg.x : 0., q.y > 0. ? -sg.y : 0.);
  float b = clamp(.5 + (q.x - q.y) / .8, 0., 1.);
  return vec3(d, -sg.x * b, -sg.y * (1. - b));
}
vec3 field(vec2 p){
  vec3 f = box(shapes[0], radii[0], p);
  for (int i = 1; i < ${MAX_SHAPES}; i++) {
    if (i >= count) break;
    vec3 g = box(shapes[i], radii[i], p);
    float h = smoothness > 0. ? max(smoothness - abs(f.x - g.x), 0.) / smoothness : 0.;
    vec2 w = f.x >= g.x ? vec2(1. - h * .5, h * .5) : vec2(h * .5, 1. - h * .5);
    f = vec3(max(f.x, g.x) + h * h * smoothness * .25, w.x * f.yz + w.y * g.yz);
  }
  return f;
}
float table(int row, float u){
  float x = clamp(u, 0., 1.) * 512.;
  int i = int(floor(x));
  float a = texelFetch(lut, ivec2(i, row), 0).r, b = texelFetch(lut, ivec2(min(i + 1, 512), row), 0).r;
  return mix(a, b, x - float(i));
}
vec3 sampleAt(vec2 p){
  vec2 uv = (toSource * vec3(p, 1.)).xy;
  float level = blur > 0. ? log2(max(1., blur * 2.5 * sourceScale)) : 0.;
  return textureLod(source, uv, level).rgb;
}
void main(){
  vec2 p = vec2(v.x, 1. - v.y) * size;
  vec3 f = field(p);
  float d = f.x, coverage = clamp(.5 + d * max(dpr.x, dpr.y), 0., 1.);
  if (coverage <= 0.) { o = vec4(0.); return; }
  float norm = length(f.yz);
  vec2 n = norm > 1e-5 ? f.yz / norm : vec2(0.);
  float edge = clamp(2. + 2. * d / fringe, 0., 1.);
  float confidence = clamp(norm, 0., 1.) * edge;
  float u = clamp(d / bezel, 0., 1.);
  // zoomFactor in the maps: below 1 the field widens only as far as the shape reaches.
  float r = length(p - size * .5), t = min(1., r / max(1e-5, r + max(d, 0.)));
  float zoomTerm = zoom >= 1. ? (1. / zoom - 1.) * min(1., 2. * u) : 1. / (zoom + (1. - zoom) * t) - 1.;
  vec2 offset = clamp(n * table(0, u) * confidence + (p - size * .5) * zoomTerm, -64., 64.);
  vec3 c = sampleAt(p + offset * refraction);
  float l = dot(c, vec3(.213, .715, .072));
  c = mix(vec3(l), c, saturation);
  c = (c - .5) * contrast + .5;
  c *= brightness * transmit;
  c = mix(c, glaze.rgb, glaze.a);
  float lateral = table(1, u);
  float directional = clamp(dot(n, light) * lateral, 0., 1.);
  float falloff = min(1., directional / .15);
  float lobe = pow(directional, .65) * falloff * falloff * (3. - 2. * falloff);
  float rim = min(1., confidence * abs(lateral) * (1. - u) * (.12 + .88 * lobe + fresnel * .9 * (1. - u) * (1. - u)));
  c = mix(c, vec3(1.), rim * specular);
  o = vec4(clamp(c, 0., 1.) * coverage, coverage);
}`;

let shared;
const watchers = new Set();
// Context loss and restoration notifications (true = lost), independent of surfaces.
export function watchGpu(callback) { watchers.add(callback); return () => watchers.delete(callback); }
function context() {
  if (shared) return shared;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  shared = { canvas, gl, lost: false, surfaces: new Set(), textures: new Map(), program: null, lut: null, draws: 0 };
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    shared.lost = true;
    shared.textures.clear(); shared.program = null; shared.lut = null;
    for (const watch of watchers) watch(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    shared.lost = false;
    build(shared);
    for (const watch of watchers) watch(false);
  });
  build(shared);
  return shared;
}

function build(state) {
  const { gl } = state;
  const compile = (type, text) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const loc = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uniforms = {};
  for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const name = gl.getActiveUniform(program, i).name;
    uniforms[name.replace(/\[0\]$/, '')] = gl.getUniformLocation(program, name);
  }
  state.program = program; state.vao = vao; state.uniforms = uniforms;
  state.lut = gl.createTexture();
  state.lutKey = '';
}

// One texture per source element, uploaded at most once per source frame for all surfaces.
function sourceTexture(state, source, frameId) {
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

function uploadTable(state, material, bezel) {
  const key = [material.profile, material.relief, material.index, material.thickness, bezel].join();
  const { gl } = state;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, state.lut);
  if (state.lutKey === key) return;
  const grades = sampleTable(material, bezel);
  const data = new Float32Array(513 * 2);
  for (let i = 0; i <= 512; i++) {
    data[i] = trace(grades[i], material.index, material.thickness);
    data[513 + i] = -grades[i] / Math.hypot(1, grades[i]);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 513, 2, 0, gl.RED, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  state.lutKey = key;
}

// Map the source's displayed box (object-fit fill/cover/contain) to texture uv.
function sourceMatrix(source, rect, offsetX, offsetY) {
  const iw = source.videoWidth || source.naturalWidth || source.width;
  const ih = source.videoHeight || source.naturalHeight || source.height;
  const style = source.localName === 'canvas' ? null : getComputedStyle(source);
  const fit = style?.objectFit ?? 'fill';
  const cover = Math.max(rect.width / iw, rect.height / ih);
  const contain = Math.min(rect.width / iw, rect.height / ih);
  const scale = fit === 'cover' ? cover : fit === 'contain' ? contain : fit === 'scale-down' ? Math.min(1, contain) : 1;
  const w = fit === 'fill' ? rect.width : iw * scale;
  const h = fit === 'fill' ? rect.height : ih * scale;
  const [px, py] = (style?.objectPosition || '50% 50%').split(/\s+(?![^(]*\))/).map(offsetParts);
  const x = px.percent / 100 * (rect.width - w) + px.px;
  const y = py.percent / 100 * (rect.height - h) + py.px;
  return { matrix: new Float32Array([1 / w, 0, 0, 0, 1 / h, 0, (offsetX - x) / w, (offsetY - y) / h, 1]), scale: iw / w };
}

export function gpuAvailable() {
  return typeof WebGL2RenderingContext === 'function' && Boolean(context());
}

export function gpuStats() {
  return shared ? { surfaces: shared.surfaces.size, textures: shared.textures.size, draws: shared.draws, uploads: shared.uploads ?? 0, lost: shared.lost } : null;
}

// A surface draws into its own 2D canvas inside the glass decorator.
export function attachGpuSurface(layer, before, { ready: presented, failed } = {}) {
  const state = context();
  if (!state || state.lost) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'lg-gpu';
  const output = canvas.getContext('2d');
  if (!output) return null;
  layer.insertBefore(canvas, before);
  const surface = { invalid: true, config: null, offset: [0, 0], rect: null, frame: 0, video: 0 };
  state.surfaces.add(surface);
  let raf = 0, closed = false, hasPresented = false;
  const request = () => {
    if (!raf && !closed) raf = requestAnimationFrame(() => {
      try { draw(); }
      catch (error) { failed?.(error); }
    });
  };
  function draw() {
    raf = 0;
    const config = surface.config;
    if (!config || state.lost || !surface.rect) return;
    const { gl } = state, { width, height, dpr, shapes, material, bezel, glaze, transmit, source } = config;
    const ready = source.localName === 'video' ? source.readyState >= 2 : source.localName === 'img' ? source.complete && source.naturalWidth : true;
    if (!ready) return;
    const pw = Math.max(1, Math.round(width * dpr)), ph = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    if (state.canvas.width < pw) state.canvas.width = pw;
    if (state.canvas.height < ph) state.canvas.height = ph;
    gl.viewport(0, state.canvas.height - ph, pw, ph);
    gl.useProgram(state.program);
    gl.bindVertexArray(state.vao);
    const u = state.uniforms;
    const frameId = source.localName === 'img' ? [source.currentSrc || source.src, source.naturalWidth, source.naturalHeight].join() : surface.frame;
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
    const angle = material.lightAngle * Math.PI / 180;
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
    if (!hasPresented) { hasPresented = true; presented?.(); }
  }
  // Live sources redraw per decoded video frame, or per animation frame while asked to.
  function follow(source) {
    if (surface.video) return;
    if (source.localName === 'video' && 'requestVideoFrameCallback' in source) {
      const step = () => { surface.frame++; request(); surface.video = source.requestVideoFrameCallback(step); };
      surface.video = source.requestVideoFrameCallback(step);
      surface.stopFollow = () => source.cancelVideoFrameCallback(surface.video);
    } else if (source.localName !== 'img') {
      const step = () => { surface.frame++; request(); surface.video = requestAnimationFrame(step); };
      surface.video = requestAnimationFrame(step);
      surface.stopFollow = () => cancelAnimationFrame(surface.video);
    }
  }
  function releaseTexture(source) {
    if (!source || [...state.surfaces].some(entry => entry.config?.source === source)) return;
    const entry = state.textures.get(source);
    if (entry) state.gl.deleteTexture(entry.texture);
    state.textures.delete(source);
  }
  return {
    canvas,
    update(config) {
      const previous = surface.config?.source;
      if (previous !== config.source || config.live === false) {
        surface.stopFollow?.();
        surface.stopFollow = undefined;
        surface.video = 0;
      }
      surface.config = config;
      if (previous !== config.source) releaseTexture(previous);
      if (config.live !== false) follow(config.source);
      request();
    },
    // Rects come from the engine's batched scene sync (measure all, then write all).
    align(rect, offsetX, offsetY) { surface.rect = rect; surface.offset = [offsetX, offsetY]; request(); },
    redraw() { surface.frame++; request(); },
    detach() {
      closed = true;
      cancelAnimationFrame(raf);
      surface.stopFollow?.();
      state.surfaces.delete(surface);
      canvas.remove();
      releaseTexture(surface.config?.source);
    }
  };
}

// Testing hook: simulate context loss and restoration.
export function loseContextForTest() {
  const extension = shared?.gl.getExtension('WEBGL_lose_context');
  if (!extension) return false;
  extension.loseContext();
  setTimeout(() => extension.restoreContext(), 50);
  return true;
}
