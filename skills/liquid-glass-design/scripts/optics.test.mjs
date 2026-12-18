import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeOffset, resolveMaterial, slope, trace, sampleTable, interpolate } from '../assets/vanilla/optics.mjs';
import { analyticField, distanceTransform, resolveGeometry } from '../assets/vanilla/geometry.mjs';
import { createMaps, mapResolution, zoomFactor } from '../assets/vanilla/maps.mjs';
import { retainMaps, resourceStats } from '../assets/vanilla/resources.mjs';

test('Snell produces signed, finite offsets and neutral transmission', () => {
  assert.equal(trace(0.8, 1, 10), 0);
  assert.equal(trace(0, 1.5, 10), 0);
  assert.equal(trace(Infinity, 1.5, 10), 0);
  assert.equal(trace(2, 1.5, 0), 0);
  const incidence = Math.atan(1);
  const transmitted = incidence - Math.atan(trace(1, 1.5, 20) / 20);
  assert.ok(Math.abs(Math.sin(incidence) - 1.5 * Math.sin(transmitted)) < 1e-12);
  assert.ok(trace(1, 1.5, 20) > 0);
  assert.equal(trace(-1, 1.5, 20), -trace(1, 1.5, 20));
});

test('analytic slopes match finite differences, including both signs of the lip', () => {
  const f = (profile, t) => {
    const p = profile === 'circle' ? 2 : 4;
    const height = (1 - (1-t)**p)**(1/p);
    if (profile === 'concave') return 1-height;
    if (profile === 'lip') return height + (1-2*height)*t**3*(t*(6*t-15)+10);
    return height;
  };
  for (const profile of ['circle', 'squircle', 'concave', 'lip']) {
    for (const u of [.04,.15,.4,.7,.9]) {
      const delta = 1e-5;
      const expected = (f(profile,u+delta) - f(profile,u-delta))/(2*delta);
      assert.ok(Math.abs(slope(profile,u)-expected) < 1e-5);
    }
    assert.ok(Number.isFinite(slope(profile,0)));
    assert.equal(slope(profile,1), 0);
  }
  assert.ok(slope('lip',.08)>0 && slope('lip',.65)<0);
  assert.equal(interpolate(sampleTable(resolveMaterial(), 14), 1), 0);
});

test('quantized channels obey SVG source offsets and bounded error', () => {
  assert.deepEqual([-20,0,20].map(value => encodeOffset(value, 40)), [0,128,255]);
  assert.equal(encodeOffset(0, 0), 128);
  for (let offset = -20; offset <= 20; offset += 0.02) {
    const decoded = 40 * (encodeOffset(offset, 40)/255 - 0.5);
    assert.ok(Math.abs(offset-decoded) <= 40/510 + 1e-9);
  }
});

test('anisotropic distance transform matches brute force for both seed classes', () => {
  const w = 11, h = 7, sx = .9, sy = 1.3;
  const mask = Uint8Array.from({length:w*h}, (_, i) => Number((i*13 % 19)<7));
  for (const seed of [0,1]) {
    const result = distanceTransform(mask,w,h,sx,sy,seed);
    for (let i=0; i<mask.length; i++) {
      let min = Infinity;
      for (let j=0; j<mask.length; j++) {
        if (mask[j] !== seed) continue;
        min = Math.min(min, ((i%w-j%w)*sx)**2 + ((Math.floor(i/w)-Math.floor(j/w))*sy)**2);
      }
      assert.ok(Math.abs(result[i]-min) < 1e-4);
    }
  }
});

test('geometry and materials validate and keep independent dimensions', () => {
  assert.ok(resolveGeometry('circle',200,50).path.includes('A 0.125 0.5'));
  assert.equal(resolveGeometry({type:'path',d:'M0 0 H1 V1 Z',fillRule:'evenodd'},100,80).fillRule,'evenodd');
  assert.throws(() => resolveGeometry({type:'path',d:'<svg>'},100,80));
  assert.ok(!resolveGeometry({type:'rounded',radius:[100,20,60,13]},10,6).path.includes('NaN'));
  assert.equal(resolveMaterial({preset:'lip', thickness:-2, index:NaN}).thickness,0);
  // Zoom below 1 is a wide field (a glass ball); the range stops at half and one and a half.
  assert.equal(resolveMaterial({preset:'lens', zoom:0.7}).zoom,0.7);
  assert.equal(resolveMaterial({preset:'lens', zoom:0.1}).zoom,0.5);
  assert.equal(resolveMaterial({preset:'unknown', index:100}).index,2.5);
});

test('zoom below 1 widens the field without sampling beyond the shape', () => {
  // A circle of radius 50: the sample radius d (1 + factor) grows with d, is d / Z at the centre and reaches the edge.
  const R = 50, Z = 0.5, sampled = d => d * (1 + zoomFactor(Z, 1, d, R - d));
  assert.equal(zoomFactor(Z, 1, 0, R), 1/Z - 1);
  let last = 0;
  for (let d = 1; d <= R; d++) {
    assert.ok(sampled(d) <= R + 1e-9 && sampled(d) > last, `d=${d}`);
    last = sampled(d);
  }
  assert.ok(Math.abs(sampled(R) - R) < 1e-9);
  assert.equal(zoomFactor(1.2, 0.25, 10, 5), (1/1.2 - 1) * 0.5);
});

test('analytic circle and mixed rounded corners have correct distances and normals', () => {
  const at = (shape, w, h) => (x, y) => {
    const output = [];
    analyticField(resolveGeometry(shape, w, h), w, h)(x, y, output);
    return output;
  };
  const circle = at('circle', 32, 24);
  assert.deepEqual(circle(16, 12), [12, 0, 0]);
  assert.deepEqual(circle(3, 12), [-1, 1, 0]);
  assert.deepEqual(circle(6, 12), [2, 1, 0]);
  const card = at({ type:'rounded', radius:[20, 6, 14, 4] }, 100, 64);
  const r = 16 / Math.sqrt(2);
  const [distance, dx, dy] = card(20-r, 20-r);
  assert.ok(Math.abs(distance-4) < 1e-10);
  assert.ok(Math.abs(dx-1/Math.sqrt(2)) < 1e-10 && Math.abs(dx-dy) < 1e-10);
  // The quarter arc and its tangent straight edge agree on both sides of the join.
  const left = card(19.99, 2), right = card(20.01, 2);
  assert.ok(Math.hypot(left[1]-right[1], left[2]-right[2]) < 0.002);
  const pill = at('pill', 80, 24)(40, 2);
  assert.ok(pill[0] === 2 && pill[1] === 0 && pill[2] === 1);
});

test('small surfaces supersample by default, react to DPR and fit central budgets', () => {
  assert.deepEqual(mapResolution(24,24,'standard',1), {cols:60,rows:60});
  assert.deepEqual(mapResolution(24,24,'standard',3), {cols:72,rows:72});
  const large = mapResolution(1400,800,'standard',3);
  assert.ok(large.cols * large.rows <= 160000);
  assert.ok(mapResolution(8000,8,'high',3).cols <= 1600);
  assert.equal(mapResolution(64,64,'standard',1,{bezel:3}).cols,170);
  assert.equal(mapResolution(64,64,'standard',1,{radii:[1,0,20,18]}).cols,192);
});


test('distance transform has no finite distance when the mask has no matching seed', () => {
  assert.deepEqual([...distanceTransform(new Uint8Array(6), 3, 2, 1, 2, 1)], Array(6).fill(Infinity));
});

test('map leases deduplicate the same key and discard unused jobs independently', async () => {
  const before = resourceStats();
  const first = retainMaps({ displacement: 'test-displacement-a' }, {}, 0);
  const shared = retainMaps({ displacement: 'test-displacement-a' }, {}, 0);
  const distinct = retainMaps({ displacement: 'test-displacement-b' }, {}, 0);
  const queued = resourceStats();
  assert.equal(queued.misses - before.misses, 2);
  assert.equal(queued.deduplicated - before.deduplicated, 1);
  assert.equal(queued.queued - before.queued, 2);
  for (const lease of [first, shared, distinct]) lease.release();
  const results = await Promise.allSettled([first.ready, shared.ready, distinct.ready]);
  for (const result of results) {
    assert.equal(result.status, 'rejected');
    assert.equal(result.reason.name, 'AbortError');
  }
  assert.equal(results[0].reason, results[1].reason);
  assert.notEqual(results[0].reason, results[2].reason);
  assert.equal(resourceStats().queued, before.queued);
});

test('analytic circle mask keeps a transparent exterior and partial edge coverage', async () => {
  let pixels;
  const canvas = {
    getContext: () => ({
      createImageData: (width, height) => ({ data: new Uint8ClampedArray(4 * width * height) }),
      putImageData: image => { pixels = image.data; }
    }),
    convertToBlob: () => new Blob([pixels])
  };
  const args = { width: 9, height: 9, cols: 9, rows: 9, shape: resolveGeometry('circle', 9, 9),
    material: resolveMaterial(), mask: true };
  const { maskBlob } = await createMaps(args, canvas);
  const rgba = new Uint8Array(await maskBlob.arrayBuffer());
  const alpha = (x, y) => rgba[(y * args.cols + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0);
  assert.equal(alpha(4, 4), 255);
  assert.ok(alpha(1, 1) > 0 && alpha(1, 1) < 255);
  assert.equal(alpha(1, 1), alpha(7, 7));
  await assert.rejects(createMaps(args, { getContext: () => null }), /Canvas 2D unavailable/);
});

test('zoom keeps magnifying on the medial axis of a wide rounded box, where the normal vanishes', async () => {
  let pixels;
  const canvas = {
    getContext: () => ({
      createImageData: (width, height) => ({ data: new Uint8ClampedArray(4 * width * height) }),
      putImageData: image => { pixels = image.data; }
    }),
    convertToBlob: () => new Blob([pixels])
  };
  // Odd row count puts a sample row exactly on the horizontal centre line (dy = 0).
  const args = { width: 47, height: 25, cols: 47, rows: 25, shape: resolveGeometry({ type: 'rounded', radius: 10 }, 47, 25),
    material: resolveMaterial({ zoom: 1.2, bezel: 6 }), displacement: true };
  const { displacementBlob } = await createMaps(args, canvas);
  const rgba = new Uint8Array(await displacementBlob.arrayBuffer());
  const red = (x, y) => rgba[(y * args.cols + x) * 4];
  for (const x of [8, 15, 31, 38]) {
    assert.notEqual(red(x, 12), 128, `centre row x=${x} lost its zoom`);
    assert.ok(Math.abs(red(x, 12) - red(x, 11)) <= 1, `centre row x=${x} breaks from its neighbour`);
  }
});
