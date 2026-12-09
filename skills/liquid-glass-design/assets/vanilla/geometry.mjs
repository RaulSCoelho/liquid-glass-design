import { clamp } from './optics.mjs';

const ellipsePath = 'M .5 0 A .5 .5 0 1 1 .5 1 A .5 .5 0 1 1 .5 0 Z';
const squirclePath = 'M .5 0 C .95 0 1 .05 1 .5 S .95 1 .5 1 S 0 .95 0 .5 S .05 0 .5 0 Z';
const rectangle = 'M 0 0 H 1 V 1 H 0 Z';

function cornerRadii(width, height, input) {
  const values = Array.isArray(input) ? input : [input, input, input, input];
  const cap = Math.max(width, height);
  const r = Array.from({ length: 4 }, (_, i) =>
    clamp(Number.isFinite(values[i]) ? values[i] : 0, 0, cap));
  const [a, b, c, d] = r;
  const factor = Math.min(1, width / (a + b), width / (c + d), height / (a + d), height / (b + c));
  return r.map(value => value * factor);
}

function roundedPath(width, height, [tl, tr, br, bl]) {
  const arc = (radius, x, y) => radius
    ? ['A', radius / width, radius / height, 0, 0, 1, x, y].join(' ')
    : ['L', x, y].join(' ');
  return ['M', tl / width, 0, 'H', 1 - tr / width, arc(tr, 1, tr / height),
    'V', 1 - br / height, arc(br, 1 - br / width, 1), 'H', bl / width,
    arc(bl, 0, 1 - bl / height), 'V', tl / height, arc(tl, tl / width, 0), 'Z'].join(' ');
}

export function resolveGeometry(geometry = {}, width, height) {
  const type = typeof geometry === 'string' ? geometry : geometry?.type;
  const fillRule = geometry?.fillRule === 'evenodd' ? 'evenodd' : 'nonzero';
  let path = rectangle;
  let analytic;
  let radiusCss;
  if (type === 'ellipse') {
    path = ellipsePath;
    radiusCss = '50%';
  }
  if (type === 'circle') {
    const r = Math.min(width, height) / 2;
    const x = r / width;
    const y = r / height;
    path = ['M', 0.5, 0.5-y, 'A', x, y, 0, 1, 1, 0.5, 0.5+y,
      'A', x, y, 0, 1, 1, 0.5, 0.5-y, 'Z'].join(' ');
    analytic = { circle: r };
    if (width === height) radiusCss = '50%';
  }
  if (type === 'squircle') path = squirclePath;
  if (!type || ['pill', 'rect', 'rounded'].includes(type)) {
    const radius = type === 'pill' ? Math.min(width, height) / 2
      : type === 'rect' ? 0 : geometry?.radius ?? 22;
    const radii = cornerRadii(width, height, radius);
    path = roundedPath(width, height, radii);
    analytic = { radii };
    radiusCss = radii.map(value => value + 'px').join(' ');
  }
  if (type === 'path') {
    if (typeof geometry.d !== 'string' || geometry.d.length > 12000 ||
        !/^[\s,0-9.eE+\-MmZzLlHhVvCcSsQqTtAa]+$/.test(geometry.d) ||
        !/^\s*[Mm]/.test(geometry.d)) throw new TypeError('Expected SVG path data');
    path = geometry.d;
  }
  let mask = false;
  if (type === 'union') {
    // Smoothly fused rounded boxes in host CSS px. The outline has no closed form,
    // so the clip comes from the engine's coverage map instead of a vector path.
    const shapes = Array.isArray(geometry.shapes) ? geometry.shapes.slice(0, 32).map(item => {
      const w = Math.max(0, finiteOr(item?.width, 0)), h = Math.max(0, finiteOr(item?.height, 0));
      return { x: finiteOr(item?.x, 0), y: finiteOr(item?.y, 0), width: w, height: h,
        radius: clamp(finiteOr(item?.radius, Math.min(w, h) / 2), 0, Math.min(w, h) / 2) };
    }).filter(item => item.width > 0 && item.height > 0) : [];
    if (!shapes.length) throw new TypeError('Union geometry needs at least one shape');
    analytic = { union: shapes, smoothness: clamp(finiteOr(geometry.smoothness, 16), 0, 128) };
    path = rectangle;
    mask = true;
  }
  if (type && !['rect', 'ellipse', 'circle', 'squircle', 'pill', 'rounded', 'path', 'union'].includes(type)) {
    throw new TypeError('Unknown Liquid Glass geometry');
  }
  return { path, fillRule, analytic, radiusCss, mask };
}

const finiteOr = (value, fallback) => Number.isFinite(value) ? value : fallback;

// Nine-slice plan for rounded boxes. Beyond max(radius, bezel) plus the normal-blend seam,
// every optical sample is invariant along the straight edge, so a small canonical map can be
// stretched to any larger size exactly. Returns null when an axis cannot be sliced exactly.
export function elasticPlan(shape, width, height, bezel) {
  const radii = shape.analytic?.radii;
  if (!radii) return null;
  const capX = Math.ceil(Math.max(radii[0], radii[1], radii[2], radii[3], bezel) + 2);
  const capY = capX;
  const span = 4; // invariant band kept in the canonical map, tiled when stretched
  const sliceX = width >= 2 * capX + span, sliceY = height >= 2 * capY + span;
  if (!sliceX && !sliceY) return null;
  return { capX, capY, sliceX, sliceY, span,
    width: sliceX ? 2 * capX + span : width, height: sliceY ? 2 * capY + span : height };
}

// Signed distance (positive inside) and inward unit gradient of a rounded box.
function roundedBox(shape, x, y, out, seam) {
  const hx = shape.width / 2, hy = shape.height / 2, r = shape.radius;
  const px = x - shape.x - hx, py = y - shape.y - hy;
  const qx = Math.abs(px) - hx + r, qy = Math.abs(py) - hy + r;
  const sx = px < 0 ? -1 : 1, sy = py < 0 ? -1 : 1;
  if (qx > 0 && qy > 0) {
    const length = Math.hypot(qx, qy);
    out[0] = r - length;
    out[1] = -sx * qx / length; out[2] = -sy * qy / length;
    return;
  }
  out[0] = r - Math.max(qx, qy);
  if (qx > 0 || qy > 0) {
    out[1] = qx > 0 ? -sx : 0; out[2] = qy > 0 ? -sy : 0;
    return;
  }
  // Inside the flat core: blend the two edge normals across the diagonal seam.
  const blend = clamp(0.5 + (qx - qy) / seam, 0, 1);
  out[1] = -sx * blend; out[2] = -sy * (1 - blend);
}

// Polynomial smooth maximum of interior distances; exact union beyond the blend band.
export function unionField(shapes, smoothness, seam = 0.8) {
  const scratch = new Float64Array(3);
  return (x, y, out) => {
    roundedBox(shapes[0], x, y, out, seam);
    for (let i = 1; i < shapes.length; i++) {
      roundedBox(shapes[i], x, y, scratch, seam);
      const a = out[0], b = scratch[0];
      const h = smoothness > 0 ? Math.max(smoothness - Math.abs(a - b), 0) / smoothness : 0;
      const [wa, wb] = a >= b ? [1 - h / 2, h / 2] : [h / 2, 1 - h / 2];
      out[0] = Math.max(a, b) + h * h * smoothness / 4;
      out[1] = wa * out[1] + wb * scratch[1];
      out[2] = wa * out[2] + wb * scratch[2];
    }
  };
}

// Sample an exact signed distance and inward gradient in CSS-pixel coordinates.
// A short blend regularizes the gradient where competing closest features meet.
export function analyticField(shape, width, height) {
  if (!shape.analytic) return null;
  const { circle, radii, union, smoothness } = shape.analytic;
  const seam = 0.8;
  if (union) return unionField(union, smoothness, seam);
  if (circle !== undefined) return (x, y, out) => {
    const dx = width / 2 - x, dy = height / 2 - y;
    const distance = Math.hypot(dx, dy);
    const denominator = Math.max(distance, seam);
    out[0] = circle - distance;
    out[1] = dx / denominator;
    out[2] = dy / denominator;
  };
  const radius = radii[0];
  if (radii.every(value => value === radius)) {
    const halfX = width/2-radius, halfY = height/2-radius;
    return (x, y, out) => {
      const dx = x-width/2, dy = y-height/2;
      const qx = Math.abs(dx)-halfX, qy = Math.abs(dy)-halfY;
      const ox = Math.max(0,qx), oy = Math.max(0,qy);
      const signX = -Math.sign(dx), signY = -Math.sign(dy);
      if (ox && oy) {
        const length = Math.sqrt(ox*ox+oy*oy);
        out[0] = radius-length;
        const denominator = radius ? Math.max(seam,length) : length;
        out[1] = signX*ox/denominator;
        out[2] = signY*oy/denominator;
      } else {
        out[0] = radius-Math.max(qx,qy);
        const blend = clamp(0.5 + (qx-qy)/seam, 0, 1);
        out[1] = blend * clamp(-dx/seam,-1,1);
        out[2] = (1-blend) * clamp(-dy/seam,-1,1);
      }
    };
  }
  const [tl, tr, br, bl] = radii;
  const corners = [[tl, tl, tl, -1, -1], [width-tr, tr, tr, 1, -1],
    [width-br, height-br, br, 1, 1], [bl, height-bl, bl, -1, 1]];
  const xPoints = new Float64Array(8), yPoints = new Float64Array(8);
  const squared = new Float64Array(8);
  return (x, y, out) => {
    xPoints[0] = clamp(x, tl, width-tr); yPoints[0] = 0;
    xPoints[1] = width; yPoints[1] = clamp(y, tr, height-br);
    xPoints[2] = clamp(x, bl, width-br); yPoints[2] = height;
    xPoints[3] = 0; yPoints[3] = clamp(y, tl, height-bl);
    let inside = x >= 0 && x <= width && y >= 0 && y <= height;
    for (let k = 0; k < 4; k++) {
      const [cx, cy, radius, signX, signY] = corners[k];
      const dx = x-cx, dy = y-cy;
      if (dx*signX >= 0 && dy*signY >= 0 && radius) {
        const length = Math.hypot(dx, dy);
        const ratio = length ? radius / length : 0;
        xPoints[k+4] = length ? cx + dx * ratio : cx + radius * signX;
        yPoints[k+4] = cy + dy * ratio;
        inside &&= length <= radius;
      } else {
        // When the radial projection is off the quarter circle, a segment
        // endpoint has already supplied its closest admissible point.
        xPoints[k+4] = Infinity;
        yPoints[k+4] = Infinity;
      }
    }
    let best = 0;
    for (let k = 0; k < 8; k++) {
      squared[k] = (x-xPoints[k])**2 + (y-yPoints[k])**2;
      if (squared[k] < squared[best]) best = k;
    }
    const distance = Math.sqrt(squared[best]);
    const sign = inside ? 1 : -1;
    out[0] = distance * sign;
    if (distance < 1e-8) {
      // A contour point has no nonzero closest-point vector. Evaluate its
      // analytic inward normal directly.
      if (best < 4) {
        out[1] = Number(best === 3) - Number(best === 1);
        out[2] = Number(best === 0) - Number(best === 2);
      } else {
        const [cx, cy, radius] = corners[best-4];
        out[1] = (cx-x)/radius;
        out[2] = (cy-y)/radius;
      }
      return;
    }
    const nx = (x-xPoints[best])/distance, ny = (y-yPoints[best])/distance;
    let gx = nx, gy = ny, total = 1;
    const limit = (distance + seam)**2;
    for (let k = 0; k < 8; k++) {
      if (k === best || squared[k] >= limit || squared[k] === 0) continue;
      const length = Math.sqrt(squared[k]);
      const tx = (x-xPoints[k])/length, ty = (y-yPoints[k])/length;
      const distinct = clamp((0.96 - nx*tx - ny*ty)/0.16, 0, 1);
      const weight = distinct * (1 - (length-distance)/seam)**2;
      gx += weight * tx;
      gy += weight * ty;
      total += weight;
    }
    out[1] = sign * gx/total;
    out[2] = sign * gy/total;
  };
}

// Lower envelope of squared distances to finite sites. Step is CSS px per sample.
function lineTransform(source, target, size, step, sites, cuts) {
  let top = -1;
  const weight = step * step;
  for (let q = 0; q < size; q++) {
    if (!Number.isFinite(source[q])) continue;
    let cross = -Infinity;
    while (top >= 0) {
      const p = sites[top];
      cross = ((source[q] - source[p]) / weight + q*q - p*p) / (2 * (q-p));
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
    while (active < top && cuts[active+1] < q) active++;
    target[q] = source[sites[active]] + weight * (q - sites[active]) ** 2;
  }
}

export function distanceTransform(mask, width, height, stepX, stepY, site) {
  const steps = distanceTransformSteps(mask, width, height, stepX, stepY, site);
  let state;
  do state = steps.next(); while (!state.done);
  return state.value;
}

export function* distanceTransformSteps(mask, width, height, stepX, stepY, site) {
  const field = new Float32Array(mask.length);
  const n = Math.max(width, height);
  const source = new Float64Array(n), target = new Float64Array(n);
  const sites = new Int32Array(n), cuts = new Float64Array(n);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) source[x] = mask[y*width+x] === site ? 0 : Infinity;
    lineTransform(source, target, width, stepX, sites, cuts);
    field.set(target.subarray(0, width), y*width);
    if (y % 16 === 15) yield;
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) source[y] = field[y*width+x];
    lineTransform(source, target, height, stepY, sites, cuts);
    for (let y = 0; y < height; y++) field[y*width+x] = target[y];
    if (x % 16 === 15) yield;
  }
  return field;
}

