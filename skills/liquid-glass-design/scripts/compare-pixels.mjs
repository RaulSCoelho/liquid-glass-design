// Pixel comparison of two directories of PNG captures, without dependencies.
// Usage: node scripts/compare-pixels.mjs before-dir after-dir [--max-changed-percent 0] [--tolerance 0]
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

export function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw new Error('Not a PNG');
  let offset = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  const chunks = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset), name = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (name === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
    if (name === 'IDAT') chunks.push(data);
    offset += 12 + length;
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (depth !== 8 || !channels || interlace) throw new Error(`Unsupported PNG (depth ${depth}, type ${type}, interlace ${interlace})`);
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * channels;
  const out = new Uint8Array(width * height * 4), line = new Uint8Array(stride), prior = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0, b = prior[i], c = i >= channels ? prior[i - channels] : 0;
      let value = row[i];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      line[i] = value & 255;
    }
    for (let x = 0; x < width; x++) {
      const s = x * channels, d = (y * width + x) * 4;
      if (channels >= 3) { out[d] = line[s]; out[d + 1] = line[s + 1]; out[d + 2] = line[s + 2]; out[d + 3] = channels === 4 ? line[s + 3] : 255; }
      else { out[d] = out[d + 1] = out[d + 2] = line[s]; out[d + 3] = channels === 2 ? line[s + 1] : 255; }
    }
    prior.set(line);
  }
  return { width, height, data: out };
}

export function compare(a, b, tolerance = 0) {
  if (a.width !== b.width || a.height !== b.height) return { sizeMismatch: true, changed: a.width * a.height, total: a.width * a.height, maxDelta: 255 };
  let changed = 0, maxDelta = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    if (delta > tolerance) changed++;
    if (delta > maxDelta) maxDelta = delta;
  }
  return { changed, total: a.width * a.height, maxDelta };
}

if (process.argv[1]?.endsWith('compare-pixels.mjs')) {
  const [before, after] = process.argv.slice(2);
  const option = name => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : 0; };
  const limit = option('--max-changed-percent'), tolerance = option('--tolerance');
  let changed = 0, total = 0, failed = false;
  const names = readdirSync(before).filter(file => file.endsWith('.png')).sort();
  if (!names.length) { console.error('No PNG to compare in ' + before); failed = true; }
  for (const name of names) {
    const result = compare(decodePng(readFileSync(join(before, name))), decodePng(readFileSync(join(after, name))), tolerance);
    changed += result.changed; total += result.total;
    const percent = 100 * result.changed / result.total;
    if (percent > limit) failed = true;
    console.log(`${name}: ${result.changed}/${result.total} changed (${percent.toFixed(4)}%), max delta ${result.maxDelta}`);
  }
  console.log(`TOTAL ${changed}/${total} changed pixels`);
  process.exitCode = failed ? 1 : 0;
}
