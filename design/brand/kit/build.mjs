// Liquid Glass Design identity kit: symbol variants and lockups, generated from one geometry.
// Run: node design/brand/kit/build.mjs   (needs wordmark.json from wordmark.py)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'svg');
mkdirSync(out, { recursive: true });

export const palette = {
  ink: '#0E1116',
  paper: '#F6F6F3',
  ray: '#FF5B24',
};

const r2 = (n) => Number(n.toFixed(2));
const poly = (pts) => `M${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z`;

function squircle(x0, y0, x1, y1, c, k = 0.22) {
  const h = c * k;
  return `M${x0 + c} ${y0}H${x1 - c}C${x1 - h} ${y0} ${x1} ${y0 + h} ${x1} ${y0 + c}V${y1 - c}C${x1} ${y1 - h} ${x1 - h} ${y1} ${x1 - c} ${y1}H${x0 + c}C${x0 + h} ${y1} ${x0} ${y1 - h} ${x0} ${y1 - c}V${y0 + c}C${x0} ${y0 + h} ${x0 + h} ${y0} ${x0 + c} ${y0}Z`;
}

// The Snell mark: a ray meets the pane at 60° from the normal, refracts to asin(sin60°/1.5) ≈ 35.26° inside,
// and leaves parallel to where it came from, laterally shifted. Inside the pane the ray is a cut (light).
// p.band = half the ray's horizontal width inside; p.ray = ray thickness outside (perpendicular).
function snell(p) {
  const out = Math.PI / 3;
  const inner = Math.asin(Math.sin(out) / 1.5);
  const exit = p.entry + (p.bottom - p.top) * Math.tan(inner);
  const sx = p.stub * Math.tan(out);
  const hs = p.ray / 2 / Math.cos(out);
  return {
    pane: squircle(p.left, p.top, p.right, p.bottom, p.corner) +
      poly([[p.entry - p.band, p.top], [p.entry + p.band, p.top], [exit + p.band, p.bottom], [exit - p.band, p.bottom]]),
    rays: poly([[p.entry - sx - hs, p.top - p.stub], [p.entry - sx + hs, p.top - p.stub], [p.entry + hs, p.top], [p.entry - hs, p.top]]) +
      poly([[exit - hs, p.bottom], [exit + hs, p.bottom], [exit + sx + hs, p.bottom + p.stub], [exit + sx - hs, p.bottom + p.stub]]),
  };
}

// Master (≥ 33 px). Grid unit 4; pane 208 × 112, corner 44.
const MASTER = { left: 20, right: 228, top: 72, bottom: 184, corner: 44, entry: 88, band: 16, ray: 24, stub: 32 };
// Reversed (light on dark): irradiation makes light shapes look heavier, so the cut opens 2 units
// and the rays thin by 1 unit.
const REVERSED = { ...MASTER, band: 17, ray: 23 };
// Small cut (≤ 32 px): taller pane, wider cut, thicker and shorter rays so the kink survives at 16 px.
const SMALL = { left: 8, right: 248, top: 60, bottom: 196, corner: 40, entry: 76, band: 22, ray: 34, stub: 24 };

const svg = (title, w, h, body, vb = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" role="img" aria-labelledby="title"><title id="title">${title}</title>${body}</svg>\n`;
const mark = (g, pane, rays = pane) =>
  `<g id="symbol"><path fill="${pane}" fill-rule="evenodd" d="${g.pane}"/><path fill="${rays}" d="${g.rays}"/></g>`;

const write = (name, content) => writeFileSync(join(out, name), content);
const master = snell(MASTER), reversed = snell(REVERSED), small = snell(SMALL);
const { ink, paper, ray } = palette;

// Symbols
write('symbol-black.svg', svg('Liquid Glass Design', 256, 256, mark(master, '#000000')));
write('symbol-ink.svg', svg('Liquid Glass Design', 256, 256, mark(master, ink)));
write('symbol-color.svg', svg('Liquid Glass Design', 256, 256, mark(master, ink, ray)));
write('symbol-white.svg', svg('Liquid Glass Design', 256, 256, mark(reversed, '#FFFFFF')));
write('symbol-color-reversed.svg', svg('Liquid Glass Design', 256, 256, mark(reversed, paper, ray)));
write('symbol-current.svg', svg('Liquid Glass Design', 256, 256, mark(master, 'currentColor')));
write('symbol-small-black.svg', svg('Liquid Glass Design', 256, 256, mark(small, '#000000')));
write('symbol-small-color.svg', svg('Liquid Glass Design', 256, 256, mark(small, ink, ray)));

// Wordmark (Geist 560, outlined). Lockup proportions: cap height = 5/7 of pane height (80 of 112 units);
// caps centred on the pane; gap symbol→type = 1 X, where X = 40 units (the ray's vertical run plus its width).
const wm = JSON.parse(readFileSync(join(here, 'wordmark.json'), 'utf8'));
const CAP = 80, X = 40;
const s = CAP / wm.capHeight;
const type = (d, x, baseline, fill) => `<path fill="${fill}" transform="translate(${r2(x)} ${r2(baseline)}) scale(${r2(s * 1e4) / 1e4})" d="${d}"/>`;
const symBox = { x0: 12, x1: 244, y0: 40, y1: 216 }; // ink bounds of the master symbol (rays included)

const wordmark = (fill) => {
  const w = wm.width * s, h = CAP;
  return svg('Liquid Glass Design', r2(w), h, type(wm.d, 0, h, fill), `0 0 ${r2(w)} ${h}`);
};
write('wordmark-ink.svg', wordmark(ink));
write('wordmark-white.svg', wordmark('#FFFFFF'));

function horizontal(pane, rays, text, g = master) {
  const tx = symBox.x1 + X;
  const width = tx + wm.width * s - symBox.x0;
  const body = `<g transform="translate(${-symBox.x0} ${-symBox.y0})">${mark(g, pane, rays)}<g id="wordmark">${type(wm.d, tx, 128 + CAP / 2, text)}</g></g>`;
  return svg('Liquid Glass Design', r2(width), symBox.y1 - symBox.y0, body);
}
write('horizontal-ink.svg', horizontal(ink, ink, ink));
write('horizontal-color.svg', horizontal(ink, ray, ink));
write('horizontal-white.svg', horizontal('#FFFFFF', '#FFFFFF', '#FFFFFF', reversed));
write('horizontal-color-reversed.svg', horizontal(paper, ray, paper, reversed));

// Stacked: symbol over the wordmark, 1 X apart, centred.
function stacked(pane, rays, text, g = master) {
  const w = wm.width * s;
  const width = Math.max(w, symBox.x1 - symBox.x0);
  const symW = symBox.x1 - symBox.x0;
  const sx = (width - symW) / 2 - symBox.x0;
  const baseline = symBox.y1 - symBox.y0 + X + CAP;
  const body = `<g transform="translate(${r2(sx)} ${-symBox.y0})">${mark(g, pane, rays)}</g><g id="wordmark">${type(wm.d, (width - w) / 2, baseline, text)}</g>`;
  return svg('Liquid Glass Design', r2(width), r2(baseline + 4), body);
}
write('stacked-ink.svg', stacked(ink, ink, ink));
write('stacked-color.svg', stacked(ink, ray, ink));

// Compact: two-line wordmark beside the symbol, for narrow headers. Lines are 1.15 × cap apart... measured
// as baseline-to-baseline = 1.4 × CAP; the two-line block is centred on the pane.
function compact(pane, rays, text, g = master) {
  const c2 = 56, s2 = c2 / wm.capHeight, lead = c2 * 1.4;
  const tx = symBox.x1 + 32;
  const top = 128 - (c2 + lead) / 2;
  const line = (l, i) => `<path fill="${text}" transform="translate(${r2(tx)} ${r2(top + c2 + i * lead)}) scale(${r2(s2 * 1e4) / 1e4})" d="${l.d}"/>`;
  const width = tx + Math.max(...wm.lines.map((l) => l.width)) * s2 - symBox.x0;
  const body = `<g transform="translate(${-symBox.x0} ${-symBox.y0})">${mark(g, pane, rays)}<g id="wordmark">${wm.lines.map(line).join('')}</g></g>`;
  return svg('Liquid Glass Design', r2(width), symBox.y1 - symBox.y0, body);
}
write('compact-ink.svg', compact(ink, ink, ink));
write('compact-color.svg', compact(ink, ray, ink));
write('compact-color-reversed.svg', compact(paper, ray, paper, reversed));

console.log('kit written to', out);
