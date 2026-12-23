// Unit tests for the evolution modules: springs, stretch, union field, elastic plan, colour
// resolution and the dependency-free PNG decoder. Run: node --test scripts/
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { springStep, stretch } from '../assets/vanilla/motion.mjs';
import { unionField, elasticPlan, resolveGeometry } from '../assets/vanilla/geometry.mjs';
import { decodePng, compare } from './compare-pixels.mjs';

// Reference integrator for x'' = -(k x + c v) / m.
function rk4(x, v, dt, k, c, m = 1, steps = 20000) {
  const h = dt / steps, a = (x, v) => -(k * x + c * v) / m;
  for (let i = 0; i < steps; i++) {
    const k1x = v, k1v = a(x, v);
    const k2x = v + h / 2 * k1v, k2v = a(x + h / 2 * k1x, v + h / 2 * k1v);
    const k3x = v + h / 2 * k2v, k3v = a(x + h / 2 * k2x, v + h / 2 * k2v);
    const k4x = v + h * k3v, k4v = a(x + h * k3x, v + h * k3v);
    x += h / 6 * (k1x + 2 * k2x + 2 * k3x + k4x); v += h / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return [x, v];
}

test('closed-form spring matches numerical integration in every damping regime', () => {
  for (const [k, c] of [[360, 22], [400, 40], [220, 60]]) { // under, critical, over
    const [x, v] = springStep(1, -3, 0.137, k, c);
    const [rx, rv] = rk4(1, -3, 0.137, k, c);
    assert.ok(Math.abs(x - rx) < 1e-9 && Math.abs(v - rv) < 1e-7, `k=${k} c=${c}: ${x} vs ${rx}`);
  }
});

test('spring is frame-rate independent: 30, 60, 120 and 144 Hz reach the same state', () => {
  const run = hz => { let s = [1, 0]; for (let i = 0; i < hz / 2; i++) s = springStep(s[0], s[1], 1 / hz, 520, 38); return s; };
  const reference = run(60);
  for (const hz of [30, 120, 144]) {
    const [x, v] = run(hz);
    assert.ok(Math.abs(x - reference[0]) < 1e-9 && Math.abs(v - reference[1]) < 1e-7, hz + ' Hz');
  }
  assert.deepEqual(springStep(0.5, 2, 0, 520, 38), [0.5, 2]);
});

// Chromium cuts and mirrors the backdrop of any backdrop-filter scaled below 1, so the stretch only grows.
test('velocity stretch only grows along the motion, saturates, and is neutral at rest', () => {
  assert.deepEqual(stretch(0, 0), { sx: 1, sy: 1 });
  let previous = 1;
  for (const v of [200, 800, 2000, 8000, 1e6]) {
    const { sx, sy } = stretch(v, 0);
    assert.equal(sy, 1, 'across axis untouched');
    assert.ok(sx > previous && sx <= 1.18 + 1e-12, 'monotonic and bounded');
    previous = sx;
  }
  for (const [x, y] of [[3000, 1500], [-900, 2400], [700, -700], [-1, 0], [0, 1]]) {
    const { sx, sy } = stretch(x, y);
    assert.ok(sx >= 1 && sy >= 1 && sx <= 1.18 && sy <= 1.18, 'never below 1 at any angle');
    assert.ok(Math.abs(x) >= Math.abs(y) ? sx >= sy : sy >= sx, 'longer along the motion');
  }
  const vertical = stretch(0, -3000);
  assert.ok(vertical.sy > 1 && vertical.sx === 1);
});

test('union field: gradient matches finite differences and fusion bridges the gap', () => {
  const shapes = [{ x: 0, y: 0, width: 40, height: 40, radius: 20 }, { x: 48, y: 0, width: 40, height: 40, radius: 20 }];
  const field = unionField(shapes, 16, 0);
  const at = (x, y) => { const out = new Float64Array(3); field(x, y, out); return out; };
  // Points on the rim and inside the blend band (not on the medial seam).
  for (const [x, y] of [[44, 4], [44, 36], [30, 3], [58, 37], [2, 20], [86, 18], [20, 1]]) {
    const d = 1e-4, [, gx, gy] = at(x, y);
    const fx = (at(x + d, y)[0] - at(x - d, y)[0]) / (2 * d), fy = (at(x, y + d)[0] - at(x, y - d)[0]) / (2 * d);
    assert.ok(Math.abs(gx - fx) < 1e-3 && Math.abs(gy - fy) < 1e-3, `(${x},${y}) ${gx},${gy} vs ${fx},${fy}`);
  }
  // Gap midpoint: each disc gives -4, the smooth max adds smoothness/4 (0 at 16, +2 at 24).
  const out = new Float64Array(3);
  assert.ok(Math.abs(at(44, 20)[0]) < 1e-12);
  unionField(shapes, 24, 0)(44, 20, out); assert.ok(Math.abs(out[0] - 2) < 1e-12);
  const hard = unionField(shapes, 0, 0);
  hard(44, 20, out); assert.ok(out[0] < 0);
  // Far from the junction the union equals the nearest shape exactly.
  assert.ok(Math.abs(at(20, 20)[0] - 20) < 1e-12);
});

test('elastic plan: canonical map is size-invariant and declines tiny surfaces', () => {
  const plan = (w, h, geometry = { type: 'rounded', radius: 12 }) => elasticPlan(resolveGeometry(geometry, w, h), w, h, 18);
  const a = plan(200, 60), b = plan(437, 61);
  assert.equal(a.capX, 20);
  assert.equal(a.width, 2 * 20 + 4);
  assert.deepEqual([a.width, a.capX, a.span], [b.width, b.capX, b.span]);
  assert.equal(plan(30, 30), null);
  assert.equal(plan(200, 60, { type: 'path', d: 'M0 0 H1 V1 Z' }), null);
  const tall = plan(30, 200);
  assert.ok(!tall.sliceX && tall.sliceY && tall.width === 30);
});

test('glass colour resolution: semantic tokens, custom properties and CSS colours', async () => {
  globalThis.CSS ??= { supports: (property, value) => property === 'color' && /^(#|rgb|hsl|oklch|red$|blue$)/.test(value) };
  const { resolveGlassColor } = await import('../assets/vanilla/liquid-glass.mjs');
  assert.deepEqual(resolveGlassColor('primary'), { name: 'primary', css: 'var(--lg-color-primary)' });
  assert.deepEqual(resolveGlassColor('brand-mint'), { name: 'brand-mint', css: 'var(--lg-color-brand-mint)' });
  assert.deepEqual(resolveGlassColor('--my-glass'), { name: 'my-glass', css: 'var(--my-glass)' });
  assert.deepEqual(resolveGlassColor('#ff0066'), { name: 'custom', css: '#ff0066' });
  assert.deepEqual(resolveGlassColor('red'), { name: 'custom', css: 'red' });
  for (const none of [undefined, '', 'none', 'default', '  ', 42, 'not a colour!']) assert.equal(resolveGlassColor(none), null);
});

// Minimal RGBA PNG encoder (filter 0, one IDAT) to exercise the decoder.
function png(width, height, pixel) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1');
    data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
  const header = Buffer.alloc(13); header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set(pixel(x, y), y * (1 + width * 4) + 1 + x * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('PNG decoder round-trips pixels and compare counts differences above tolerance', () => {
  const a = decodePng(png(5, 3, (x, y) => [x * 50, y * 80, 7, 255]));
  assert.equal(a.width, 5); assert.equal(a.height, 3);
  const pixel = (image, x, y) => [...image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4)];
  assert.deepEqual(pixel(a, 4, 2), [200, 160, 7, 255]);
  const b = decodePng(png(5, 3, (x, y) => x === 2 && y === 1 ? [255, 0, 0, 255] : [x * 50, y * 80, 7 + (x === 0 ? 3 : 0), 255]));
  const result = compare(a, b, 4);
  assert.equal(result.changed, 1); assert.equal(result.total, 15);
  assert.equal(compare(a, b, 0).changed, 4);
});

test('development server refuses an encoded absolute path and still serves the skill', async () => {
  const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const [line] = await once(server.stdout, 'data');
    const status = async path => (await fetch(new URL(path, String(line).trim()))).status;
    assert.equal(await status('/%2F' + fileURLToPath(import.meta.url).replace(/^\//, '')), 400);
    assert.equal(await status('/scripts/features.html'), 200);
  } finally { server.kill(); }
});

test('pixel comparison fails when there is nothing to compare', () => {
  const empty = mkdtempSync(join(tmpdir(), 'lg-compare-'));
  try {
    const run = spawnSync(process.execPath, [fileURLToPath(new URL('./compare-pixels.mjs', import.meta.url)), empty, empty]);
    assert.equal(run.status, 1);
  } finally { rmSync(empty, { recursive: true }); }
});
