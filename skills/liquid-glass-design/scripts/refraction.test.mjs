import test from 'node:test';
import assert from 'node:assert/strict';
import { materials, maxRefraction, offsetTable, resolveMaterial, sampleTable, trace } from '../assets/vanilla/optics.mjs';
import { resolveGeometry } from '../assets/vanilla/geometry.mjs';
import { createMaps } from '../assets/vanilla/maps.mjs';

// Distance from the rim (CSS px) that the glass shows at distance e: e + gain * offset(e).
// It must never decrease toward the rim, or the outermost band mirrors content from further in.
const sampled = (offsets, bezel, gain) => Array.from(offsets, (offset, i) => i / (offsets.length - 1) * bezel + gain * offset);
// A non-finite position counts as a fold, so a broken input cannot pass vacuously.
const folds = (positions, tolerance = 1e-9) => positions.slice(1).filter((inner, i) => !(positions[i] <= inner + tolerance)).length;

test('refraction sampling never folds toward the rim for any profile, preset, bezel or gain', () => {
  for (const preset of Object.keys(materials)) {
    for (const profile of ['circle', 'squircle', 'concave', 'lip']) {
      const material = resolveMaterial({ preset, profile });
      for (const bezel of [4, 18, 40, 96]) {
        const offsets = offsetTable(sampleTable(material, bezel), material.index, material.thickness, bezel);
        for (const gain of [0.5, 1, maxRefraction]) {
          // At exactly the maximum gain the position is flat at the rim; allow Float32 rounding only.
          assert.equal(folds(sampled(offsets, bezel, gain), 1e-5), 0, `${preset}/${profile}/${bezel}/${gain}`);
        }
      }
    }
  }
});

test('refraction keeps Snell offsets where they already compress without folding', () => {
  const material = resolveMaterial('clear');
  const grades = sampleTable(material, 18);
  const offsets = offsetTable(grades, material.index, material.thickness, 18);
  for (const i of [512, 400, 300]) assert.ok(Math.abs(offsets[i] - trace(grades[i], material.index, material.thickness)) < 1e-6);
  // The rim still refracts more strongly than the bevel inside it: compressed, not flattened.
  assert.ok(offsets[0] > offsets[64] && offsets[64] > offsets[128]);
});

test('generated maps sample monotonically across the bottom rim at maximum gain', async () => {
  const captured = [];
  const canvas = {
    getContext: () => ({
      createImageData: (width, height) => ({ data: new Uint8ClampedArray(4 * width * height) }),
      putImageData: image => { captured.push(image.data.slice()); }
    }),
    convertToBlob: async () => new Blob([])
  };
  const width = 160, height = 100;
  const { scale } = await createMaps({ width, height, cols: width, rows: height, fieldKey: 'test-fold',
    shape: resolveGeometry({ type: 'rounded', radius: 20 }, width, height), material: resolveMaterial('clear'), displacement: true }, canvas);
  const pixels = captured[0], x = width / 2, positions = [];
  for (let y = height - 1; y >= height - 30; y--) {
    const dy = scale * (pixels[4 * (y * width + x) + 1] / 255 - 0.5);
    positions.push(height - (y + 0.5) - maxRefraction * dy);
  }
  // Positions run outer to inner; one channel step of quantization is the only allowed regression.
  assert.ok(positions.every(Number.isFinite));
  assert.equal(folds(positions, maxRefraction * scale / 255), 0);
});
