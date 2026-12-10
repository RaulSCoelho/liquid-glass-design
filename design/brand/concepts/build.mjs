// Generates the three logo concept SVGs (symbol + exploration lockup) with exact geometry.
// Run: node design/brand/concepts/build.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = dirname(fileURLToPath(import.meta.url));
const f = (n) => Number(n.toFixed(2));
const svg = (title, body, w = 256) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 256" width="${w}" height="256" role="img" aria-labelledby="t"><title id="t">${title}</title>${body}</svg>\n`;

// Squircle-like rounded square: straight sides eased into corners with long cubic handles.
function squircle(x0, y0, x1, y1, c, k = 0.2) {
  const h = c * k;
  return [
    `M${x0 + c} ${y0}H${x1 - c}`,
    `C${x1 - h} ${y0} ${x1} ${y0 + h} ${x1} ${y0 + c}`,
    `V${y1 - c}`,
    `C${x1} ${y1 - h} ${x1 - h} ${y1} ${x1 - c} ${y1}`,
    `H${x0 + c}`,
    `C${x0 + h} ${y1} ${x0} ${y1 - h} ${x0} ${y1 - c}`,
    `V${y0 + c}`,
    `C${x0} ${y0 + h} ${x0 + h} ${y0} ${x0 + c} ${y0}Z`,
  ].join('');
}
const rect = (x0, y0, x1, y1) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
const rectCCW = (x0, y0, x1, y1) => `M${x0} ${y0}V${y1}H${x1}V${y0}Z`;

// A — Snell: a ray meets a glass pane at 60°, bends to ~35° inside (n = 1.5) and leaves parallel but shifted.
// Outside the pane the ray is ink; inside it is the light cutting the pane in two.
const snell = () => {
  const top = 72, bottom = 184, entry = 88, hw = 16, out = Math.PI / 3; // hw: half the ray's horizontal width
  const inner = Math.asin(Math.sin(out) / 1.5);
  const exit = entry + (bottom - top) * Math.tan(inner);
  const stub = 30, sx = stub * Math.tan(out), hs = 12 / Math.cos(out); // ray 24 units thick outside
  const q = (pts) => `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
  const pane = squircle(20, top, 228, bottom, 44, 0.22);
  const band = q([[entry - hw, top], [entry + hw, top], [exit + hw, bottom], [exit - hw, bottom]]);
  const inRay = q([[entry - sx - hs, top - stub], [entry - sx + hs, top - stub], [entry + hs, top], [entry - hs, top]]);
  const outRay = q([[exit - hs, bottom], [exit + hs, bottom], [exit + sx + hs, bottom + stub], [exit + sx - hs, bottom + stub]]);
  return `<path fill="#111" fill-rule="evenodd" d="${pane}${band}"/><path fill="#111" d="${inRay}${outRay}"/>`;
};

// A (v2, retired) — Offset: a straight bar crosses a glass tile; inside the glass it is displaced and seen in negative.
const offset = () => {
  const body = squircle(48, 48, 208, 208, 64, 0.22);
  const stubTop = rect(72, 16, 104, 72);
  const stubBottom = rect(72, 184, 104, 240);
  const slot = rectCCW(120, 84, 152, 172); // counter-wound hole
  return `<path fill="#111" d="${body}${stubTop}${stubBottom}${slot}"/>`;
};

// Counter-wound squircle (hole under nonzero fill).
function squircleCCW(x0, y0, x1, y1, c, k = 0.2) {
  const h = c * k;
  return [
    `M${x0 + c} ${y0}`,
    `C${x0 + h} ${y0} ${x0} ${y0 + h} ${x0} ${y0 + c}`,
    `V${y1 - c}`,
    `C${x0} ${y1 - h} ${x0 + h} ${y1} ${x0 + c} ${y1}`,
    `H${x1 - c}`,
    `C${x1 - h} ${y1} ${x1} ${y1 - h} ${x1} ${y1 - c}`,
    `V${y0 + c}`,
    `C${x1} ${y0 + h} ${x1 - h} ${y0} ${x1 - c} ${y0}Z`,
  ].join('');
}

// B — Fusion: a glass disc and a smaller one caught mid-merge; tangent fillets form the smooth-union neck.
// The smaller disc is hollowed so the mark reads as two surfaces becoming one, not as a drop.
const fusion = () => {
  const c1 = [100, 140], r1 = 72, c2 = [188, 89], r2 = 44, rf = 22, hole = 20;
  const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
  const ux = (c2[0] - c1[0]) / d, uy = (c2[1] - c1[1]) / d;
  const a = r1 + rf, b = r2 + rf;
  const along = (a * a - b * b + d * d) / (2 * d);
  const perp = Math.sqrt(a * a - along * along);
  const fillet = (s) => [c1[0] + ux * along - uy * perp * s, c1[1] + uy * along + ux * perp * s];
  const touch = (c, r, p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [c[0] + ((p[0] - c[0]) / l) * r, c[1] + ((p[1] - c[1]) / l) * r]; };
  const fA = fillet(1), fB = fillet(-1);
  const t1A = touch(c1, r1, fA), t2A = touch(c2, r2, fA), t1B = touch(c1, r1, fB), t2B = touch(c2, r2, fB);
  const P = (p) => `${f(p[0])} ${f(p[1])}`;
  const outer = `M${P(t1A)}A${r1} ${r1} 0 1 1 ${P(t1B)}A${rf} ${rf} 0 0 0 ${P(t2B)}A${r2} ${r2} 0 1 1 ${P(t2A)}A${rf} ${rf} 0 0 0 ${P(t1A)}Z`;
  const inner = `M${c2[0] + hole} ${c2[1]}A${hole} ${hole} 0 1 1 ${c2[0] - hole} ${c2[1]}A${hole} ${hole} 0 1 1 ${c2[0] + hole} ${c2[1]}Z`;
  return `<path fill="#111" fill-rule="evenodd" d="${outer}${inner}"/>`;
};

// B — Fused L: two capsules, the engine's primitive, joined by a smooth-union fillet into the L of Liquid.
const fusedL = () =>
  '<path fill="#111" transform="translate(-12 0)" d="M88 32A32 32 0 0 1 120 64V124A36 36 0 0 0 156 160H192A32 32 0 0 1 192 224H88A32 32 0 0 1 56 192V64A32 32 0 0 1 88 32Z"/>' +
  '<circle cx="184" cy="92" r="28" fill="#111"/>';

// C — Bend: two parallel strokes bow apart where an unseen lens magnifies them.
const bend = () => {
  const line = (x, dx) =>
    `M${x} 24V64C${x} 104 ${x + dx} 96 ${x + dx} 128C${x + dx} 160 ${x} 152 ${x} 192V232`;
  return `<path fill="none" stroke="#111" stroke-width="28" stroke-linecap="round" d="${line(98, -30)}${line(158, 30)}"/>`;
};

const concepts = { snell, fusedL, bend };
const names = { snell: 'Snell', offset: 'Offset', fusion: 'Fusion', fusedL: 'Fused L', bend: 'Bend' };
for (const [key, draw] of Object.entries(concepts)) {
  const mark = draw();
  writeFileSync(join(out, `${key}-symbol.svg`), svg(`Liquid Glass Design — ${names[key]} concept`, mark));
  // Exploration lockup: live <text> (Segoe UI) is a placeholder; outline before any final delivery.
  const lockup = `<g transform="translate(8 40) scale(0.69)">${mark}</g><text x="216" y="148" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="58" font-weight="600" letter-spacing="-1" fill="#111">Liquid Glass Design</text>`;
  writeFileSync(join(out, `${key}-lockup.svg`), svg(`Liquid Glass Design — ${names[key]} lockup`, lockup, 800));
}
console.log('written', Object.keys(concepts).join(', '));
