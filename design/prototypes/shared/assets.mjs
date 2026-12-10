// Authored backdrops for the prototypes (geometry only, no pictures). Run: node design/prototypes/shared/assets.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ink = '#0E1116', paper = '#F6F6F3', ray = '#FF5B24';

// A — an optical resolution target (bar groups halving in size, ring chart, fiducial cross): the test plate a lens is
// judged against, so refraction reads instantly as bent bars and rings.
function target() {
  const W = 1200, H = 900, parts = [];
  parts.push(`<rect width="${W}" height="${H}" fill="${paper}"/>`);
  let x = 80, size = 64;
  for (let g = 0; g < 6; g++) {
    const y = 120 + (g % 2) * 0;
    // three horizontal bars, then three vertical bars, each bar = size wide, size/5 thick
    const t = size / 5;
    for (let i = 0; i < 3; i++) parts.push(`<rect x="${x}" y="${y + i * 2 * t}" width="${size}" height="${t}" fill="${ink}"/>`);
    for (let i = 0; i < 3; i++) parts.push(`<rect x="${x + size + t * 2 + i * 2 * t}" y="${y}" width="${t}" height="${size}" fill="${ink}"/>`);
    x += size * 2 + t * 6;
    size = Math.round(size * 0.72);
  }
  const cx = 820, cy = 560;
  for (let r = 300; r > 8; r -= 22) parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ink}" stroke-width="9"/>`);
  parts.push(`<path d="M${cx - 330} ${cy}H${cx + 330}M${cx} ${cy - 330}V${cy + 330}" stroke="${ray}" stroke-width="6"/>`);
  for (let i = 0; i < 9; i++) parts.push(`<rect x="${80 + i * 44}" y="${420 + i * 12}" width="22" height="${380 - i * 24}" fill="${ink}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

// B — a ray field: evenly spaced fine parallel lines on drafting paper, the figure a datasheet draws a slab into.
function rays() {
  const W = 1600, H = 900, parts = [`<rect width="${W}" height="${H}" fill="#FFFFFF"/>`];
  for (let x = -H; x < W; x += 18) parts.push(`<path d="M${x} ${H}L${x + H * 0.577} 0" stroke="${ink}" stroke-width="2.2" opacity="0.9"/>`);
  for (let y = 0; y <= H; y += 90) parts.push(`<path d="M0 ${y}H${W}" stroke="${ink}" stroke-width="1" opacity="0.18"/>`);
  parts.push(`<path d="M0 ${H * 0.62}H${W}" stroke="${ray}" stroke-width="4"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
}

// C — poster type from outlined Geist (poster.json, written by outline.py).
function poster() {
  const p = JSON.parse(readFileSync(join(here, 'poster.json'), 'utf8'));
  const cap = 300, s = cap / p.capHeight, lead = cap * 1.12, H = 1000;
  const W = Math.ceil(180 + Math.max(...p.lines.map((l) => l.width)) * s);
  const lines = p.lines.map((l, i) => `<path fill="${i === 1 ? ray : paper}" transform="translate(90 ${330 + i * lead}) scale(${s.toFixed(4)})" d="${l.d}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${lines.join('')}</svg>`;
}

writeFileSync(join(here, 'target.svg'), target());
writeFileSync(join(here, 'rays.svg'), rays());
writeFileSync(join(here, 'poster.svg'), poster());
console.log('assets written');
