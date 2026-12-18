// Shared physical motion for Liquid Glass components.
// One requestAnimationFrame loop serves every animation and stops when all settle.
// Springs are integrated in closed form, so results are exact for any frame interval.

const tasks = new Set(), afterFrame = new Set();
let frame = 0, last = 0;
const reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => Boolean(reducedQuery?.matches);

function loop(now) {
  // A hidden tab pauses rAF; cap the gap so a resumed animation stays continuous.
  const dt = Math.min(0.064, Math.max(0, (now - last) / 1000));
  last = now;
  for (const task of tasks) if (task(dt, now) === false) tasks.delete(task);
  for (const callback of afterFrame) callback();
  frame = tasks.size ? requestAnimationFrame(loop) : 0;
}

// Runs after every frame in which an animation wrote styles (also its last frame), e.g. to re-align scenes.
export function onMotionFrame(callback) {
  afterFrame.add(callback);
  return () => afterFrame.delete(callback);
}

export function tick(task) {
  tasks.add(task);
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
  return () => tasks.delete(task);
}

export function motionStats() { return { tasks: tasks.size, running: Boolean(frame) }; }

// Exact damped harmonic oscillator step. x is displacement from the target.
export function springStep(x, v, dt, stiffness, damping, mass = 1) {
  if (!(dt > 0)) return [x, v];
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (Math.abs(zeta - 1) < 1e-4) {
    const e = Math.exp(-omega * dt), b = v + omega * x;
    return [(x + b * dt) * e, (v - omega * b * dt) * e];
  }
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta), e = Math.exp(-zeta * omega * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    return [e * (x * c + (v + zeta * omega * x) / wd * s),
      e * (v * c - (zeta * omega * v + omega * omega * x) / wd * s)];
  }
  const root = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega * (zeta - root), r2 = -omega * (zeta + root);
  const c1 = (v - r2 * x) / (r1 - r2), c2 = x - c1;
  const e1 = Math.exp(r1 * dt), e2 = Math.exp(r2 * dt);
  return [c1 * e1 + c2 * e2, c1 * r1 * e1 + c2 * r2 * e2];
}

export const springs = Object.freeze({
  // Damping ratios 0.7-0.85: a short, controlled overshoot that reads as liquid.
  snappy: Object.freeze({ stiffness: 520, damping: 38 }),
  smooth: Object.freeze({ stiffness: 380, damping: 32 }),
  bouncy: Object.freeze({ stiffness: 360, damping: 22 }),
  gentle: Object.freeze({ stiffness: 220, damping: 26 })
});

// A set of named channels animated by one spring configuration and one ticker task.
// onFrame(values, velocities) runs after each integration; write styles there, never read layout.
export function animate(initial, { spring = springs.smooth, precision = 0.01, onFrame, onRest } = {}) {
  const pick = value => typeof value === 'string' ? springs[value] ?? springs.smooth : value;
  let config = pick(spring);
  const values = { ...initial }, velocities = {}, targets = { ...initial };
  for (const key in values) velocities[key] = 0;
  let stop = null;

  const settle = () => {
    for (const key in values) { values[key] = targets[key]; velocities[key] = 0; }
    onFrame?.(values, velocities);
    stop?.(); stop = null;
    onRest?.(values);
  };
  const step = dt => {
    if (reducedMotion()) { settle(); return false; }
    let moving = false;
    for (const key in values) {
      const [x, v] = springStep(values[key] - targets[key], velocities[key], dt,
        config.stiffness, config.damping, config.mass);
      values[key] = targets[key] + x;
      velocities[key] = v;
      if (Math.abs(x) > precision || Math.abs(v) > precision * 10) moving = true;
    }
    if (!moving) { stop = null; settle(); return false; }
    onFrame?.(values, velocities);
    return true;
  };

  return {
    values, velocities, targets,
    get running() { return Boolean(stop); },
    // Retarget while preserving velocity; optional velocity overrides inject momentum (e.g. a fling).
    to(next, { velocity, immediate } = {}) {
      Object.assign(targets, next);
      for (const key in next) if (!(key in values)) { values[key] = next[key]; velocities[key] = 0; }
      if (velocity) Object.assign(velocities, velocity);
      if (immediate || reducedMotion()) { settle(); return this; }
      stop ??= tick(step);
      return this;
    },
    // Change stiffness/damping mid-flight; position and velocity carry over continuously.
    setSpring(next) { config = pick(next); return this; },
    jump(next) { Object.assign(targets, next); Object.assign(values, next); for (const key in next) velocities[key] = 0;
      onFrame?.(values, velocities); return this; },
    stop() { stop?.(); stop = null; }
  };
}

// Area-preserving stretch along the motion direction from a velocity in CSS px/s.
export function stretch(vx, vy = 0, { gain = 0.00028, max = 0.18 } = {}) {
  const speed = Math.hypot(vx, vy);
  const amount = max * Math.tanh(speed * gain / max);
  if (amount < 1e-4) return { sx: 1, sy: 1 };
  const along = 1 + amount, across = 1 / along;
  // Axis-aligned approximation of the stretch along the motion: exponent cos²θ − sin²θ keeps
  // sx · sy = 1 at every angle, matches the exact stretch on the axes and is neutral at 45°.
  const k = (vx * vx - vy * vy) / (speed * speed);
  return { sx: along ** k, sy: along ** -k };
}

// Press, release, pointer follow and velocity stretch on any element, applied via
// the individual translate/scale properties so author transforms stay untouched.
export function pressable(element, { grow = 4, follow = 6, spring = springs.snappy, disabled = () => false, visual = element } = {}) {
  let size = 0, originX = 0, originY = 0, pointer = null;
  const motion = animate({ press: 0, x: 0, y: 0 }, { spring, onFrame(values, velocity) {
    const base = 1 + values.press * grow * 2 / Math.max(28, size);
    const { sx, sy } = stretch(velocity.x * 6, velocity.y * 6, { max: 0.08 });
    visual.style.scale = (base * sx).toFixed(4) + ' ' + (base * sy).toFixed(4);
    visual.style.translate = values.x.toFixed(2) + 'px ' + values.y.toFixed(2) + 'px';
  }, onRest(values) {
    if (!values.press && !values.x && !values.y) { visual.style.removeProperty('scale'); visual.style.removeProperty('translate'); }
  }});
  const soft = (offset, limit) => limit > 0 ? limit * Math.tanh(offset / (limit * 4)) : 0;
  const down = event => {
    if (disabled() || event.button > 0 || pointer !== null) return;
    const rect = element.getBoundingClientRect();
    size = Math.min(rect.width, rect.height);
    originX = rect.left + rect.width / 2; originY = rect.top + rect.height / 2;
    pointer = event.pointerId;
    motion.to({ press: 1 });
  };
  const move = event => {
    if (event.pointerId !== pointer) return;
    const limit = Math.min(follow, size * 0.14);
    motion.to({ x: soft(event.clientX - originX, limit), y: soft(event.clientY - originY, limit) });
  };
  const reset = () => { pointer = null; motion.to({ press: 0, x: 0, y: 0 }); };
  const up = event => { if (event.pointerId === pointer) reset(); };
  const key = event => {
    if (disabled() || (event.key !== ' ' && event.key !== 'Enter') || event.repeat) return;
    size ||= Math.min(element.offsetWidth, element.offsetHeight);
    motion.to({ press: event.type === 'keydown' ? 1 : 0 });
  };
  element.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  element.addEventListener('keydown', key);
  element.addEventListener('keyup', key);
  element.addEventListener('lostpointercapture', up);
  element.addEventListener('blur', reset);
  window.addEventListener('blur', reset);
  return {
    motion,
    destroy() {
      motion.stop();
      element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      element.removeEventListener('keydown', key);
      element.removeEventListener('keyup', key);
      element.removeEventListener('lostpointercapture', up);
      element.removeEventListener('blur', reset);
      window.removeEventListener('blur', reset);
      visual.style.removeProperty('scale'); visual.style.removeProperty('translate');
    }
  };
}
