// Playground and editor: a development tool built only on the public engine API.
// It owns no optics; every surface here is a plain mountGlass / component instance, so what
// it shows is what applications get. Nothing in this folder is imported by the runtime.
import { mountGlass, materials, glassStats, gpuStats, configureGlass, syncScenes } from '../assets/vanilla/liquid-glass.mjs';
import { glassTabs, glassGroup, glassMorph, glassSwitch } from '../assets/vanilla/components.mjs';
import { motionStats, reducedMotion, springs } from '../assets/vanilla/motion.mjs';

const $ = id => document.getElementById(id);
const form = $('controls');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const MATERIAL_KEYS = ['profile', 'refraction', 'index', 'thickness', 'relief', 'bezel', 'zoom', 'specular', 'lightAngle',
  'saturation', 'blur', 'tintOpacity', 'dispersion', 'fresnel', 'brightness', 'contrast'];
const CUSTOM_PATH = { type: 'path', fillRule: 'evenodd', d: 'M .04 .15 Q .05 0 .48 .08 L .9 .02 Q 1 0 .97 .42 L .78 .57 L .94 .84 Q .91 1 .55 .97 L .15 .93 Q 0 .89 .08 .58 Z M .36 .42 A .12 .15 0 1 0 .6 .42 A .12 .15 0 1 0 .36 .42 Z' };
// Plates darker than mid-grey get the dark theme scope: ink and tint must contrast with what is under the glass.
const DARK_PLATES = new Set(['photo', 'illustration', 'canvas', 'video']);
const value = name => { const field = form.elements[name]; return field.type === 'checkbox' ? field.checked : field.type === 'range' ? Number(field.value) : field.value; };

// Read the form into the structured config that is also the export format.
function readConfig() {
  const preset = value('preset'), base = materials[preset];
  const material = { preset };
  for (const key of MATERIAL_KEYS) {
    const v = value(key);
    if (v === '' || v === undefined) continue;
    const baseValue = key === 'lightAngle' ? ((base[key] + 540) % 360) - 180 : base[key];
    if (v !== baseValue) material[key] = v;
  }
  const color = value('color') === 'custom' ? value('custom') : value('color') || undefined;
  const shape = value('shape');
  const geometry = shape === 'rounded' ? { type: 'rounded', radius: value('radius') } : shape === 'path' ? CUSTOM_PATH : shape;
  return {
    format: 'liquid-glass/config', version: 1,
    surface: { geometry, material, ...(color && { color, tint: value('tint'), transmit: value('transmit'), ink: value('ink') }),
      elastic: value('elastic') || undefined, dynamic: value('dynamic') || undefined, size: { width: value('width'), height: value('height') } },
    components: { tabs: { echoStrength: value('echo'), draggable: value('draggable'), follow: value('follow') }, group: { smoothness: value('smoothness') }, motion: { spring: value('spring') } },
    scene: { background: value('bg'), backend: value('backend'), verified: value('verified') },
    view: { compare: value('compare') || undefined, theme: value('theme'), count: value('count'), animate: value('animate'), demos: value('demos'), stretch: value('stretch') }
  };
}

// Validate into an inert form before changing the live controls or rebuilding the stage.
function writeConfig(config) {
  function object(value, name) {
    if (value === undefined) return {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(`Objeto inválido: ${name}`);
    return value;
  }
  object(config, 'config');
  if (config?.format !== 'liquid-glass/config' || config.version !== 1) {
    throw Error('Esperado liquid-glass/config versão 1.');
  }
  const draft = form.cloneNode(true);
  draft.reset();
  const set = (name, v) => {
    if (v === undefined) return;
    const field = draft.elements[name];
    if (field.type === 'checkbox' && typeof v === 'boolean') { field.checked = v; return; }
    if (field.type === 'range' && typeof v === 'number' && Number.isFinite(v)) {
      field.valueAsNumber = v;
      if (Math.abs(field.valueAsNumber - v) < 1e-9) return;
    }
    if (field instanceof HTMLSelectElement && typeof v === 'string') {
      field.value = v;
      if (field.selectedIndex >= 0) return;
    }
    throw Error(`Valor inválido: ${name}`);
  };
  const s = object(config.surface, 'surface');
  const material = typeof s.material === 'string' ? { preset: s.material } : object(s.material, 'material');
  set('preset', material.preset ?? 'clear');
  writePreset(draft.elements);
  for (const key of MATERIAL_KEYS) set(key, material[key]);
  const named = ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'accent'];
  if (typeof s.color === 'string' && /^#[a-f\d]{6}$/i.test(s.color)) {
    set('color', 'custom');
    draft.elements.custom.value = s.color;
  } else if (s.color === undefined || named.includes(s.color)) set('color', s.color ?? '');
  else throw Error('Valor inválido: color');
  for (const key of ['tint', 'transmit', 'ink', 'elastic', 'dynamic']) set(key, s[key]);

  const g = s.geometry;
  if (typeof g === 'string' && g !== 'path') set('shape', g);
  else if (g?.type === 'rounded') { set('shape', 'rounded'); set('radius', g.radius); }
  else if (g?.type === 'path' && g.d === CUSTOM_PATH.d && g.fillRule === CUSTOM_PATH.fillRule) set('shape', 'path');
  else if (g !== undefined) throw Error('Forma fora das opções do playground.');
  const size = object(s.size, 'size');
  set('width', size.width); set('height', size.height);

  const c = object(config.components, 'components');
  const tabs = object(c.tabs, 'tabs');
  set('echo', tabs.echoStrength); set('draggable', tabs.draggable); set('follow', tabs.follow);
  set('smoothness', object(c.group, 'group').smoothness); set('spring', object(c.motion, 'motion').spring);
  const scene = object(config.scene, 'scene');
  set('bg', scene.background); set('backend', scene.backend); set('verified', scene.verified);
  const view = object(config.view, 'view');
  for (const key of ['compare', 'theme', 'count', 'animate', 'demos', 'stretch']) set(key, view[key]);
  // The format omits false elastic/dynamic flags. Restore their exported meaning for full configs.
  if (config.view !== undefined) set('elastic', s.elastic ?? false);
  for (const field of draft.elements) {
    if (!field.name) continue;
    const target = form.elements[field.name];
    if (field.type === 'checkbox') target.checked = field.checked;
    else target.value = field.value;
  }
}

function writePreset(fields) {
  const base = materials[fields.preset.value];
  for (const key of MATERIAL_KEYS) {
    fields[key].value = key === 'profile' ? '' : key === 'lightAngle' ? ((base[key] + 540) % 360) - 180 : base[key];
  }
}

function fillPreset(apply = true) {
  writePreset(form.elements);
  if (apply) update();
}

// mountGlass options for one pane; 'variant' implements the comparisons.
function optionsFor(config, source, variant) {
  const { geometry, material, color, tint, transmit, ink, elastic, dynamic } = config.surface;
  // Live stretch resizes every frame, also below the nine-slice minimum: dynamic keeps optics shown meanwhile.
  const options = { geometry, material: { ...material }, color, tint, transmit, ink, elastic, dynamic: dynamic || config.view.stretch || undefined };
  const backend = variant?.backend ?? config.scene.backend;
  options.scene = backend === 'auto' ? undefined : source;
  options.backend = backend === 'auto' ? undefined : backend;
  if (variant?.refraction === 0) options.material.refraction = 0;
  return options;
}

// ---------- Stage ----------
let panes = [], demos = [];
function makeSource(kind) {
  if (kind === 'photo') { const img = new Image(); img.src = '../scripts/photo.jpg'; img.alt = ''; img.className = 'source'; return img; }
  if (kind === 'canvas' || kind === 'video') {
    const canvas = document.createElement('canvas'); canvas.width = 960; canvas.height = 640; canvas.className = 'source';
    const g = canvas.getContext('2d');
    if (!g) return canvas;
    let t = 0, frame;
    function paint() {
      frame = 0; t++;
      for (let x = -40; x < 1000; x += 20) { g.fillStyle = `hsl(${(x + t * 2) % 360} 70% ${Math.floor((x + t) / 20) % 2 ? 62 : 32}%)`; g.fillRect(x + (t % 20), 0, 20, 640); }
      g.fillStyle = '#fff'; g.font = 'bold 64px system-ui'; g.fillText('Canvas ' + t, 40 + (t * 2) % 600, 320);
      if (!reducedMotion()) frame = requestAnimationFrame(paint);
    }
    const resume = () => { if (!frame && !reducedMotion()) frame = requestAnimationFrame(paint); };
    frame = requestAnimationFrame(paint);
    motionPreference.addEventListener('change', resume);
    canvas.stop = () => { cancelAnimationFrame(frame); motionPreference.removeEventListener('change', resume); };
    if (kind === 'canvas' || !('captureStream' in canvas)) return canvas;
    const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.autoplay = true; video.className = 'source';
    let stream;
    try { stream = canvas.captureStream(30); } catch { return canvas; }
    video.srcObject = stream;
    video.stop = () => {
      canvas.stop();
      video.pause();
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
    };
    return video;
  }
  const div = document.createElement('div'); div.className = 'source'; div.dataset.bg = kind;
  if (kind === 'dom') div.innerHTML = '<h2>Interface real</h2><div class="ui"><div>Vendas</div><div>Clientes</div><div>Pedidos</div><div>Estoque</div><div>Relatórios</div><div>Ajustes</div></div><p><button>Botão real</button> <input placeholder="Campo real"></p>';
  if (kind === 'text') div.innerHTML = '<p>' + 'A refração desloca cada pixel ao longo da normal da borda, enquanto o centro permanece plano e legível. '.repeat(14) + '</p>';
  return div;
}

function clearStage() {
  for (const fn of demos.splice(0)) fn();
  for (const pane of panes) { pane.surfaces.forEach(s => s.destroy()); pane.source.stop?.(); }
  panes = []; $('stage').replaceChildren();
}

function buildStage(config) {
  clearStage();
  const stage = $('stage');
  const compare = config.view.compare;
  stage.toggleAttribute('data-compare', Boolean(compare));
  const variants = !compare ? [null]
    : compare === 'backend' ? [{ backend: 'auto', label: 'SVG backdrop' }, { backend: 'webgl', label: 'WebGL2' }]
    : compare === 'scene' ? [{ backend: 'auto', label: 'SVG backdrop' }, { backend: 'svg', label: 'SVG Scene' }]
    : [{ label: 'refração ligada' }, { refraction: 0, label: 'refração desligada' }];
  for (const variant of variants) {
    const pane = document.createElement('div'); pane.className = 'pane';
    const source = makeSource(config.scene.background);
    const layer = document.createElement('div'); layer.className = 'surfaces';
    pane.append(source, layer);
    if (variant) { const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = variant.label; pane.append(tag); }
    stage.append(pane);
    panes.push({ pane, source, layer, variant, surfaces: [] });
  }
  syncSurfaces(config);
  if (config.view.demos) buildDemos(config);
}

// Surfaces: count, size and options follow the form without rebuilding the stage.
function syncSurfaces(config) {
  const { width, height } = config.surface.size;
  for (const pane of panes) {
    while (pane.surfaces.length > config.view.count) { const s = pane.surfaces.pop(); s.destroy(); s.host.remove(); }
    const options = optionsFor(config, pane.source, pane.variant);
    pane.surfaces.forEach(s => s.update(options));
    while (pane.surfaces.length < config.view.count) {
      const i = pane.surfaces.length, host = document.createElement('div');
      // Text lives in its own element: rewriting a host's only text node would delete the engine's layers.
      host.className = 'g'; host.append(document.createElement('span'));
      pane.layer.append(host);
      const surface = mountGlass(host, options); surface.host = host; pane.surfaces.push(surface);
    }
    const single = config.view.count === 1;
    pane.surfaces.forEach((s, i) => {
      s.host.lastChild.textContent = single ? 'Liquid Glass' : String(i + 1);
      const w = single ? width : Math.max(30, width / 3), h = single ? height : Math.max(30, height / 2);
      s.host.style.width = w + 'px'; s.host.style.height = h + 'px';
      s.host.style.left = single ? '2rem' : 16 + (i % 10) * (w + 10) + 'px';
      s.host.style.top = single ? '2rem' : 16 + Math.floor(i / 10) * (h + 10) + 'px';
      s.base = { w, left: parseFloat(s.host.style.left) };
    });
  }
}

function buildDemos(config) {
  const box = document.createElement('div'); box.className = 'demo';
  box.innerHTML = '<div class="tabs" role="tablist" aria-label="Demo"><button role="tab" aria-selected="true">Um</button><button role="tab" aria-selected="false" tabindex="-1">Dois</button><button role="tab" aria-selected="false" tabindex="-1">Três</button></div>'
    + '<div class="fusion"><i style="left:0"></i><i style="left:5rem"></i></div>'
    + '<label>Switch <input type="checkbox" role="switch"></label>'
    + '<div class="morph"><button type="button" aria-expanded="false" aria-label="Morph"><span aria-hidden="true">＋</span></button></div>';
  panes[0].pane.append(box);
  const { color, material } = config.surface;
  const tabList = box.querySelector('.tabs'), tabOptions = config.components.tabs;
  if (tabOptions.follow) {
    // Stand-in for a component library: it owns aria-selected, focus and keys; the glass only follows.
    const items = [...tabList.children];
    const pick = item => items.forEach(t => { t.setAttribute('aria-selected', String(t === item)); t.tabIndex = t === item ? 0 : -1; });
    tabList.addEventListener('click', event => { const item = event.target.closest('[role=tab]'); if (item) pick(item); });
    tabList.addEventListener('keydown', event => { const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (!step) return;
      const next = items[(items.indexOf(document.activeElement) + step + items.length) % items.length]; pick(next); next.focus(); });
  }
  const tabs = glassTabs(tabList, { echoStrength: tabOptions.echoStrength, draggable: tabOptions.draggable, follow: tabOptions.follow, color, material });
  const toggle = glassSwitch(box.querySelector('[role=switch]'), { color, material });
  const fusionBox = box.querySelector('.fusion');
  const group = glassGroup(fusionBox, { members: ':scope > i', smoothness: config.components.group.smoothness, color, material });
  const t0 = performance.now();
  let frame = 0;
  function move(now) {
    frame = 0;
    if (reducedMotion()) return;
    fusionBox.lastChild.style.left = (4.2 + 2.4 * Math.sin((now - t0) / 700)) + 'rem';
    group.refresh();
    frame = requestAnimationFrame(move);
  }
  const start = () => { if (!frame && !reducedMotion()) frame = requestAnimationFrame(move); };
  motionPreference.addEventListener('change', start);
  start();
  const button = box.querySelector('.morph > button');
  const morph = glassMorph(button, { color, material, spring: springs[config.components.motion.spring] });
  button.onclick = () => { const open = button.getAttribute('aria-expanded') !== 'true'; button.setAttribute('aria-expanded', open);
    morph.to(open ? { width: 240, height: 110, radius: 18, y: button.offsetTop - 66 } : { width: 44, height: 44, radius: 22, y: button.offsetTop + 66 }); };
  demos.push(() => { motionPreference.removeEventListener('change', start); cancelAnimationFrame(frame); tabs.destroy(); toggle.destroy(); group.destroy(); morph.destroy(); box.remove(); });
}

// ---------- Update loop ----------
let structure = '', verified;
function update() {
  for (const out of form.querySelectorAll('output')) out.value = out.previousElementSibling.value;
  const config = readConfig();
  const theme = config.view.theme;
  // Auto leaves the page unscoped: each pane is the nearest (and only) theme scope above its glass.
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  // The app's statement that this engine renders backdrop url() filters (Blink); WebKit/Gecko: off.
  if (verified !== config.scene.verified) { verified = config.scene.verified; configureGlass({ backdropVerified: verified }); }
  // Background, comparison mode and demo settings rebuild; everything else is a live option change.
  const key = JSON.stringify([config.scene.background, config.view.compare, config.view.demos, config.components]);
  if (key !== structure) { structure = key; buildStage(config); } else syncSurfaces(config);
  for (const { pane } of panes) pane.dataset.theme = theme !== 'auto' ? theme : DARK_PLATES.has(config.scene.background) ? 'dark' : 'light';
}
form.addEventListener('input', update);
$('defaults').onclick = () => fillPreset();
form.elements.preset.addEventListener('change', () => fillPreset());

// ---------- Animation (stress test and live stretch) ----------
const frames = [];
let previous = performance.now();
let animation = requestAnimationFrame(function loop(now) {
  frames.push(now - previous); previous = now; if (frames.length > 240) frames.shift();
  const animateOn = !reducedMotion() && value('animate'), stretchOn = !reducedMotion() && value('stretch');
  if (animateOn || stretchOn) for (const pane of panes) pane.surfaces.forEach((s, i) => {
    const phase = now / 600 + i * 0.4;
    if (animateOn) s.host.style.left = s.base.left + 24 * Math.sin(phase) + 'px';
    if (stretchOn) s.host.style.width = s.base.w * (1 + 0.25 * Math.sin(phase * 1.7)) + 'px';
  });
  // JS-driven motion: scene backends (SVG Scene, WebGL2) re-align in the same frame.
  if (animateOn || stretchOn) syncScenes();
  animation = requestAnimationFrame(loop);
});

// ---------- Diagnostics ----------
const caps = {
  backdropUrl: CSS.supports('backdrop-filter', 'url(#x)'),
  backdropBlur: CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'),
  colorMix: CSS.supports('color', 'color-mix(in oklab, red, blue)'),
  relativeColor: CSS.supports('color', 'oklch(from red l c h)'),
  webgl2: Boolean(document.createElement('canvas').getContext('webgl2')),
  webgpu: 'gpu' in navigator,
  dpr: devicePixelRatio,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  reducedTransparency: matchMedia('(prefers-reduced-transparency: reduce)').matches
};
$('caps').textContent = Object.entries(caps).map(([k, v]) => k + ': ' + v).join('\n');
const diagnostics = setInterval(() => {
  const sorted = [...frames].sort((a, b) => a - b), at = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
  const p95 = at(0.95);
  $('frames').innerHTML = `<span>p50</span><span>${at(0.5).toFixed(1)} ms</span><span>p95</span><span class="${p95 > 20 ? 'bad' : 'ok'}">${p95.toFixed(1)} ms</span><span>max</span><span>${at(1).toFixed(1)} ms</span>`;
  const stats = glassStats();
  $('stats').textContent = JSON.stringify({ mounted: stats.mounted, mapsGenerated: stats.generated, hits: stats.hits, misses: stats.misses,
    deduplicated: stats.deduplicated, maskBuilds: stats.maskBuilds, evictions: stats.evictions, filters: stats.filters, scenes: stats.scenes,
    gpu: gpuStats(), motion: motionStats() }, null, 1);
  const main = panes[0]?.surfaces[0]?.inspect();
  $('inspect').textContent = main ? JSON.stringify({ mode: main.mode, backend: main.backend, size: [main.width, main.height], dpr: main.dpr,
    color: main.color && { name: main.color.name, rgb: main.color.rgb?.map(c => +c.toFixed(3)) }, elastic: main.elastic,
    maps: main.maps && { cols: main.maps.cols, rows: main.maps.rows, generationMs: main.maps.generationMs, encodeMs: main.maps.encodeMs, thread: main.maps.thread } }, null, 1) : '';
}, 500);

// ---------- Export / import ----------
const snippet = config => {
  const { size, ...options } = config.surface;
  return `mountGlass(element, ${JSON.stringify(options)});`;
};
$('export').onclick = () => { const config = readConfig(); $('json').value = JSON.stringify({ ...config, usage: snippet(config) }, null, 2); };
$('copy').onclick = () => navigator.clipboard?.writeText($('json').value);
$('import').onclick = () => {
  try {
    $('json').setCustomValidity('');
    writeConfig(JSON.parse($('json').value)); update();
  } catch (error) { $('json').setCustomValidity(error.message); $('json').reportValidity(); }
};
$('json').addEventListener('input', () => $('json').setCustomValidity(''));
window.playground = { readConfig, writeConfig, update, panes: () => panes };
fillPreset(false);
update();

// Release media and work when the document is being discarded.
window.addEventListener('pagehide', event => {
  clearStage();
  structure = '';
  if (!event.persisted) {
    cancelAnimationFrame(animation);
    clearInterval(diagnostics);
  }
});
window.addEventListener('pageshow', event => { if (event.persisted) update(); });
