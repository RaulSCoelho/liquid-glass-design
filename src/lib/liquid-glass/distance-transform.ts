// Exact squared Euclidean distance transform (lower envelope of parabolas), separable in x then y.

// Lower envelope of squared distances to finite sites. Step is CSS px per sample.
function lineTransform(source: Float64Array, target: Float64Array, size: number, step: number, sites: Int32Array, cuts: Float64Array) {
  let top = -1;
  const weight = step * step;
  for (let q = 0; q < size; q++) {
    if (!Number.isFinite(source[q])) continue;
    let cross = -Infinity;
    while (top >= 0) {
      const p = sites[top];
      cross = ((source[q] - source[p]) / weight + q * q - p * p) / (2 * (q - p));
      if (cross > cuts[top]) break;
      top--;
    }
    if (top < 0) cross = -Infinity;
    sites[++top] = q;
    cuts[top] = cross;
  }
  if (top < 0) {
    target.fill(Infinity, 0, size);
    return;
  }
  let active = 0;
  for (let q = 0; q < size; q++) {
    while (active < top && cuts[active + 1] < q) active++;
    target[q] = source[sites[active]] + weight * (q - sites[active]) ** 2;
  }
}

export function distanceTransform(mask: Uint8Array, width: number, height: number, stepX: number, stepY: number, site: number) {
  const steps = distanceTransformSteps(mask, width, height, stepX, stepY, site);
  let state = steps.next();
  while (!state.done) state = steps.next();
  return state.value;
}

/** The same transform, yielding every 16 lines so the main thread can stay responsive. */
export function* distanceTransformSteps(
  mask: Uint8Array, width: number, height: number, stepX: number, stepY: number, site: number,
): Generator<void, Float32Array, void> {
  const field = new Float32Array(mask.length);
  const n = Math.max(width, height);
  const source = new Float64Array(n), target = new Float64Array(n);
  const sites = new Int32Array(n), cuts = new Float64Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) source[x] = mask[y * width + x] === site ? 0 : Infinity;
    lineTransform(source, target, width, stepX, sites, cuts);
    field.set(target.subarray(0, width), y * width);
    if (y % 16 === 15) yield;
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) source[y] = field[y * width + x];
    lineTransform(source, target, height, stepY, sites, cuts);
    for (let y = 0; y < height; y++) field[y * width + x] = target[y];
    if (x % 16 === 15) yield;
  }
  return field;
}
