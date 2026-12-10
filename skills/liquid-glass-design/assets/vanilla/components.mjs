// Reference behaviours composed only from mountGlass and the shared motion system.
// None of these owns optics: material, color, geometry and backend all go through the primitive.
import { mountGlass, syncScenes } from './liquid-glass.mjs';
import { animate, onMotionFrame, pressable, reducedMotion, springs, stretch } from './motion.mjs';

// Every component moves its host with transforms, sizes or offsets: scene backends re-align once per frame.
onMotionFrame(syncScenes);

const listen = (target, type, handler, options) => {
  target.addEventListener(type, handler, options);
  return () => target.removeEventListener(type, handler, options);
};
const decorator = (parent, className) => {
  const node = document.createElement('span');
  node.className = className;
  node.setAttribute('aria-hidden', 'true');
  parent.prepend(node);
  return node;
};

// Button or any pressable host: glass plus press, release, pointer follow and stretch.
export function glassButton(host, { press = true, ...glass } = {}) {
  const surface = mountGlass(host, { geometry: 'pill', ...glass });
  const motion = press ? pressable(host, { disabled: () => host.disabled || host.getAttribute('aria-disabled') === 'true' }) : null;
  return { surface, update: changes => surface.update(changes),
    destroy() { motion?.destroy(); surface.destroy(); } };
}

// Two edges on separate springs: the leading edge is quicker than the trailing one,
// which produces a liquid stretch whose amount follows the travel speed.
function edgePair(onFrame) {
  const lead = springs.snappy, trail = { stiffness: 240, damping: 26 };
  let left = 0, right = 0;
  const state = { left: 0, right: 0, running: () => a.running || b.running };
  const a = animate({ v: 0 }, { spring: lead, onFrame: values => { left = values.v; state.left = left; onFrame(left, right); } });
  const b = animate({ v: 0 }, { spring: lead, onFrame: values => { right = values.v; state.right = right; onFrame(left, right); } });
  state.to = (nextLeft, nextRight, immediate) => {
    if (immediate || reducedMotion()) { a.jump({ v: nextLeft }); b.jump({ v: nextRight }); return; }
    const forward = nextLeft + nextRight >= left + right;
    a.setSpring(forward ? trail : lead).to({ v: nextLeft });
    b.setSpring(forward ? lead : trail).to({ v: nextRight });
  };
  return state;
}

/**
 * Tabs, segmented controls, radio groups and navigation with two visual states:
 * - Active Indicator: refractive glass that only moves when the selection really changes.
 * - Hover Echo: a light, non-refractive projection born at the indicator that follows the
 *   pointer and returns to it; it never changes value, aria-selected or content.
 * The indicator can be dragged: it follows the pointer and, on release, the nearest item is chosen.
 * follow: true when a component library (Base UI, Radix, React Aria…) owns selection, semantics and keys:
 * the glass then only reads the selection from the items' attributes, and choosing an item clicks it.
 */
export function glassTabs(list, { items: itemSelector = ':scope > [role="tab"], :scope > [role="radio"], :scope > button, :scope > a',
  selected, onChange, echo = true, echoStrength = 0.42, follow = false, draggable = true, color, material, ...glass } = {}) {
  const items = [...list.querySelectorAll(itemSelector)];
  if (!items.length) throw new Error('glassTabs needs items');
  list.classList.add('lg-tabs');
  const indicator = decorator(list, 'lg-tabs-indicator');
  const echoNode = echo ? decorator(list, 'lg-tabs-echo') : null;
  const surface = mountGlass(indicator, { geometry: 'pill', elastic: true, dynamic: true, color, material, ...glass });
  const kind = items[0].getAttribute('role') === 'radio' ? 'radio' : items[0].localName === 'a' ? 'link' : 'tab';
  let rects = [], current = Math.max(0, typeof selected === 'number' ? selected : items.findIndex(isSelected)), hovered = -1;
  let echoOpacity = 0;
  const cleanup = [];

  function isSelected(item) {
    return item.getAttribute('aria-selected') === 'true' || item.getAttribute('aria-checked') === 'true'
      || item.getAttribute('aria-pressed') === 'true' || item.getAttribute('aria-current') === 'page'
      || (!follow && item.matches('.is-selected'));
  }
  // Layout is read only here: on mount, resize and selection, never per frame.
  function measure() {
    rects = items.map(item => ({ left: item.offsetLeft, width: item.offsetWidth, top: item.offsetTop, height: item.offsetHeight }));
    // A stacked list (or one that wraps to a column at a breakpoint) moves the indicator along y.
    vertical = rects.length > 1 && rects[1].top >= rects[0].top + rects[0].height / 2;
    list.classList.toggle('lg-tabs-vertical', vertical);
  }
  let vertical = false;
  const start = r => vertical ? r.top : r.left, size = r => vertical ? r.height : r.width;
  const place = (node, from, to, rect) => {
    const length = Math.max(1, to - from).toFixed(2) + 'px';
    node.style.width = vertical ? rect.width + 'px' : length;
    node.style.height = vertical ? length : rect.height + 'px';
    node.style.translate = vertical ? rect.left + 'px ' + from.toFixed(2) + 'px' : from.toFixed(2) + 'px ' + rect.top + 'px';
  };
  let indicatorRect;
  const active = edgePair((left, right) => { indicatorRect = rects[current]; place(indicator, left, right, rects[current]); });
  const shadow = echoNode ? edgePair((left, right) => place(echoNode, left, right, rects[Math.max(0, hovered)] ?? rects[current])) : null;
  const fade = echoNode ? animate({ o: 0 }, { spring: springs.smooth, onFrame: values => {
    echoOpacity = values.o; echoNode.style.opacity = Math.max(0, values.o).toFixed(3);
  } }) : null;

  function semantics() {
    items.forEach((item, i) => {
      const on = i === current;
      if (follow) { item.classList.toggle('is-selected', on); return; }
      if (kind === 'tab') { item.setAttribute('aria-selected', String(on)); item.tabIndex = on ? 0 : -1; }
      else if (kind === 'radio') { item.setAttribute('aria-checked', String(on)); item.tabIndex = on ? 0 : -1; }
      else if (on) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
      item.classList.toggle('is-selected', on);
    });
  }
  function select(index, { focus = false, immediate = false } = {}) {
    index = Math.max(0, Math.min(items.length - 1, index));
    const changed = index !== current;
    current = index;
    semantics();
    const r = rects[current];
    active.to(start(r), start(r) + size(r), immediate);
    if (fade) {
      // If the echo sits on the newly selected item the indicator arrives under it while it fades.
      fade.to({ o: hovered >= 0 && hovered !== current ? echoStrength : 0 });
    }
    if (focus) items[current].focus();
    if (changed) onChange?.(current, items[current]);
  }
  function hover(index) {
    if (!echoNode || index === hovered) return;
    const wasHidden = echoOpacity < 0.02;
    hovered = index;
    const from = rects[current];
    if (wasHidden) shadow.to(start(from), start(from) + size(from), true); // born at the indicator
    const target = rects[index >= 0 ? index : current];
    shadow.to(start(target), start(target) + size(target));
    fade.to({ o: index >= 0 && index !== current ? echoStrength : 0 });
  }

  measure();
  semantics();
  select(current, { immediate: true });
  const resize = new ResizeObserver(() => { measure(); select(current, { immediate: true }); });
  resize.observe(list);
  for (const item of items) resize.observe(item);
  cleanup.push(() => resize.disconnect());
  if (follow) {
    // The library writes the selection; the indicator follows it.
    const watch = new MutationObserver(() => { const index = items.findIndex(isSelected); if (index >= 0 && index !== current) select(index); });
    for (const item of items) watch.observe(item, { attributes: true, attributeFilter: ['aria-selected', 'aria-checked', 'aria-pressed', 'aria-current'] });
    cleanup.push(() => watch.disconnect());
  }
  // Choosing an item: a library (or a link) acts on a real click; managed tabs select directly.
  const choose = index => { if (follow || kind === 'link') { if (index !== current) items[index].click(); } else select(index, { focus: true }); };
  if (draggable) {
    let drag = null, swallow = false;
    const swallowClick = event => { if (swallow && event.isTrusted) { swallow = false; event.preventDefault(); event.stopPropagation(); } };
    cleanup.push(listen(list, 'click', swallowClick, true));
    // Links and images start a native drag-and-drop that cancels the pointer stream: the indicator drags instead.
    cleanup.push(listen(list, 'dragstart', event => { if (items.some(item => item.contains(event.target))) event.preventDefault(); }));
    cleanup.push(listen(list, 'pointerdown', event => {
      swallow = false;
      const index = items.findIndex(item => item.contains(event.target));
      if (index !== current || event.button > 0) return;
      drag = { id: event.pointerId, item: items[index], x: vertical ? event.clientY : event.clientX, moved: false, offset: 0 };
    }));
    cleanup.push(listen(list, 'pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = (vertical ? event.clientY : event.clientX) - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 4) return;
        drag.moved = true; drag.item.setPointerCapture?.(drag.id); hover(-1);
      }
      const r = rects[current], first = rects[0], last = rects[rects.length - 1];
      const from = Math.max(start(first), Math.min(start(last) + size(last) - size(r), start(r) + dx));
      drag.offset = from - start(r);
      active.to(from, from + size(r));
    }));
    const release = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = drag.moved, r = rects[current], center = start(r) + drag.offset + size(r) / 2;
      drag = null;
      if (!moved) return;
      let nearest = current, distance = Infinity;
      rects.forEach((rect, i) => { const d = Math.abs(start(rect) + size(rect) / 2 - center); if (d < distance) { distance = d; nearest = i; } });
      choose(nearest);
      if (nearest === current) active.to(start(r), start(r) + size(r));
      // The pointer was captured by the item it started on: its click must not re-select it.
      // The browser's own click can arrive a task or more after pointerup: a zero timeout let it through.
      // It is swallowed until it comes, the next press, or 400 ms.
      swallow = true; setTimeout(() => { swallow = false; }, 400);
    };
    cleanup.push(listen(list, 'pointerup', release), listen(list, 'pointercancel', release));
  }
  items.forEach((item, i) => {
    if (!follow) cleanup.push(listen(item, 'click', () => select(i)));
    // Touch has no hover: never simulate it.
    cleanup.push(listen(item, 'pointerenter', event => { if (event.pointerType !== 'touch') hover(i); }));
  });
  cleanup.push(listen(list, 'pointerleave', event => { if (event.pointerType !== 'touch') hover(-1); }));
  if (kind !== 'link' && !follow) cleanup.push(listen(list, 'keydown', event => {
    const rtl = getComputedStyle(list).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) { event.preventDefault(); select((current + step + items.length) % items.length, { focus: true }); }
    else if (event.key === 'Home') { event.preventDefault(); select(0, { focus: true }); }
    else if (event.key === 'End') { event.preventDefault(); select(items.length - 1, { focus: true }); }
  }));
  return {
    surface,
    get selected() { return current; },
    select: index => select(index),
    update: changes => surface.update(changes),
    state: () => ({ selected: current, hovered, echoOpacity, indicator: indicatorRect && { ...indicatorRect } }),
    destroy() {
      for (const stop of cleanup) stop();
      surface.destroy();
      indicator.remove(); echoNode?.remove();
      list.classList.remove('lg-tabs');
    }
  };
}

// Switch: native checkbox (role=switch) keeps state and semantics; the thumb is glass.
export function glassSwitch(input, { color, material, ...glass } = {}) {
  const label = input.closest('label') ?? input.parentElement;
  label.classList.add('lg-switch');
  const track = decorator(label, 'lg-switch-track');
  const thumb = document.createElement('span');
  thumb.className = 'lg-switch-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  track.append(thumb);
  if (!input.hasAttribute('role')) input.setAttribute('role', 'switch');
  // The thumb is too small for the nine-slice (width < 2 caps + span): dynamic keeps the shown maps while new widths render, never a blur flash.
  const surface = mountGlass(thumb, { geometry: 'pill', elastic: true, dynamic: true, color, material: material ?? 'clear', ...glass });
  const motion = animate({ p: input.checked ? 1 : 0, press: 0 }, { spring: springs.snappy, onFrame(values, velocity) {
    // Stretch the thumb along its travel (real width change: exact nine-slice optics).
    const s = Math.min(10, Math.abs(velocity.p) * 1.2);
    label.style.setProperty('--lg-switch-p', values.p.toFixed(4));
    label.style.setProperty('--lg-switch-press', values.press.toFixed(4));
    label.style.setProperty('--lg-switch-stretch', s.toFixed(2) + 'px');
  } });
  motion.jump({ p: input.checked ? 1 : 0 });
  // Drag: the thumb follows the pointer along the track; release past the middle sets the state.
  let drag = null, swallow = false;
  const travel = () => Math.max(1, track.offsetWidth - thumb.offsetWidth - 4);
  const cleanup = [
    listen(input, 'change', () => motion.to({ p: input.checked ? 1 : 0 })),
    listen(label, 'pointerdown', event => {
      swallow = false;
      if (input.disabled || event.button > 0) return;
      motion.to({ press: 1 });
      drag = { id: event.pointerId, x: event.clientX, from: input.checked ? 1 : 0, p: input.checked ? 1 : 0, moved: false };
    }),
    listen(label, 'pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = (getComputedStyle(label).direction === 'rtl' ? -1 : 1) * (event.clientX - drag.x);
      if (!drag.moved) { if (Math.abs(dx) < 4) return; drag.moved = true; label.setPointerCapture?.(drag.id); }
      drag.p = Math.max(0, Math.min(1, drag.from + dx / travel()));
      motion.to({ p: drag.p });
    }),
    listen(label, 'click', event => { if (swallow && event.isTrusted) { swallow = false; event.preventDefault(); } }, true),
    listen(window, 'pointerup', () => {
      motion.to({ press: 0 });
      if (!drag) return;
      const { moved, p } = drag;
      drag = null;
      if (!moved) return;
      // The release click would toggle again: swallow it and apply the dragged state once.
      // The browser's own click can arrive a task or more after pointerup: a zero timeout let it through.
      // It is swallowed until it comes, the next press, or 400 ms.
      swallow = true; setTimeout(() => { swallow = false; }, 400);
      if ((p > 0.5) !== input.checked) input.click(); else motion.to({ p: input.checked ? 1 : 0 });
    }),
    listen(input, 'keydown', event => { if (event.key === ' ') motion.to({ press: 1 }); }),
    listen(input, 'keyup', () => motion.to({ press: 0 }))
  ];
  return { surface, update: changes => surface.update(changes),
    destroy() { cleanup.forEach(stop => stop()); motion.stop(); surface.destroy(); track.remove(); label.classList.remove('lg-switch'); } };
}

// Slider: native range input stays the control; the glass thumb follows its value.
export function glassSlider(input, { color, material, vertical = input.getAttribute('aria-orientation') === 'vertical', ...glass } = {}) {
  const wrap = input.parentElement;
  wrap.classList.add('lg-slider');
  if (vertical) wrap.classList.add('lg-slider-vertical');
  const thumb = decorator(wrap, 'lg-slider-thumb');
  const surface = mountGlass(thumb, { geometry: 'pill', elastic: true, color, material: material ?? 'clear', ...glass });
  const ratio = () => (Number(input.value) - Number(input.min || 0)) / ((Number(input.max || 100) - Number(input.min || 0)) || 1);
  const motion = animate({ p: ratio(), press: 0 }, { spring: { stiffness: 900, damping: 52 }, onFrame(values, velocity) {
    const { sx, sy } = stretch(velocity.p * 900, 0, { max: 0.22 });
    wrap.style.setProperty('--progress', values.p.toFixed(4));
    wrap.style.setProperty('--lg-slider-press', values.press.toFixed(4));
    thumb.style.scale = vertical ? (sy * (1 + values.press * 0.35)).toFixed(4) + ' ' + (sx * (1 + values.press * 0.35)).toFixed(4)
      : (sx * (1 + values.press * 0.35)).toFixed(4) + ' ' + (sy * (1 + values.press * 0.35)).toFixed(4);
  } });
  motion.jump({ p: ratio() });
  const cleanup = [
    listen(input, 'input', () => motion.to({ p: ratio() })),
    listen(input, 'pointerdown', () => motion.to({ press: 1 })),
    listen(window, 'pointerup', () => motion.to({ press: 0 })),
    listen(input, 'focus', () => motion.to({ press: 0.4 })),
    listen(input, 'blur', () => motion.to({ press: 0 }))
  ];
  return { surface, update: changes => surface.update(changes),
    destroy() { cleanup.forEach(stop => stop()); motion.stop(); surface.destroy(); thumb.remove(); wrap.classList.remove('lg-slider', 'lg-slider-vertical'); } };
}

// Draggable surface with inertia, rubber banding at the bounds and velocity stretch.
export function glassDraggable(host, { bounds, onMove, glass = true, ...options } = {}) {
  const surface = glass ? mountGlass(host, { geometry: 'pill', ...options }) : null;
  let x = 0, y = 0, vx = 0, vy = 0, pointer = null, startX = 0, startY = 0, last = 0, limits = null, glide = null, idle = 0;
  const rubber = (value, min, max) => value < min ? min - Math.sqrt(min - value) * 3 : value > max ? max + Math.sqrt(value - max) * 3 : value;
  const write = () => {
    const { sx, sy } = stretch(vx, vy);
    host.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
    host.style.scale = sx.toFixed(4) + ' ' + sy.toFixed(4);
    onMove?.(x, y);
    syncScenes();
  };
  const settle = animate({ x: 0, y: 0 }, { spring: springs.smooth, onFrame(values, velocity) { x = values.x; y = values.y; vx = velocity.x; vy = velocity.y; write(); } });
  function computeLimits() {
    if (!bounds) return null;
    const area = (typeof bounds === 'function' ? bounds() : bounds).getBoundingClientRect();
    const rect = host.getBoundingClientRect();
    return { minX: x + area.left - rect.left, maxX: x + area.right - rect.right, minY: y + area.top - rect.top, maxY: y + area.bottom - rect.bottom };
  }
  const clampInto = () => limits ? { x: Math.min(limits.maxX, Math.max(limits.minX, x)), y: Math.min(limits.maxY, Math.max(limits.minY, y)) } : { x, y };
  const cleanup = [
    listen(host, 'pointerdown', event => {
      if (pointer !== null || event.button > 0) return;
      pointer = event.pointerId; host.setPointerCapture?.(pointer);
      settle.stop(); glide?.(); glide = null;
      limits = computeLimits();
      startX = event.clientX - x; startY = event.clientY - y; last = event.timeStamp; vx = vy = 0;
    }),
    listen(host, 'pointermove', event => {
      if (event.pointerId !== pointer) return;
      const dt = Math.max(8, event.timeStamp - last) / 1000; last = event.timeStamp;
      let nx = event.clientX - startX, ny = event.clientY - startY;
      if (limits) { nx = rubber(nx, limits.minX, limits.maxX); ny = rubber(ny, limits.minY, limits.maxY); }
      vx = 0.4 * vx + 0.6 * (nx - x) / dt; vy = 0.4 * vy + 0.6 * (ny - y) / dt;
      x = nx; y = ny; write();
      // A held, motionless pointer sends no events: let the stretch relax instead of freezing.
      clearTimeout(idle);
      idle = setTimeout(function relax() {
        if (pointer === null) return;
        vx *= 0.7; vy *= 0.7;
        if (Math.hypot(vx, vy) < 12) vx = vy = 0; else idle = setTimeout(relax, 16);
        write();
      }, 60);
    }),
    listen(host, 'pointerup', release), listen(host, 'pointercancel', release),
    listen(host, 'keydown', event => {
      const step = event.shiftKey ? 32 : 8;
      const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!move) return;
      event.preventDefault(); limits = computeLimits();
      x += move[0]; y += move[1]; const c = clampInto(); settle.jump({ x, y }); settle.to(c);
    })
  ];
  function release(event) {
    if (event.pointerId !== pointer) return;
    pointer = null; clearTimeout(idle);
    if (reducedMotion()) { const c = clampInto(); x = c.x; y = c.y; vx = vy = 0; write(); return; }
    // Exponential glide, then a spring back inside the bounds carrying the remaining velocity.
    settle.jump({ x, y });
    let stopped = false;
    glide = () => { stopped = true; };
    let previous = performance.now();
    const stepGlide = now => {
      if (stopped) return;
      const dt = Math.min(0.064, (now - previous) / 1000); previous = now;
      const decay = Math.exp(-4.5 * dt);
      vx *= decay; vy *= decay; x += vx * dt; y += vy * dt;
      const c = clampInto();
      if (c.x !== x || c.y !== y || Math.hypot(vx, vy) < 12) {
        settle.jump({ x, y }); settle.to(c, { velocity: { x: vx, y: vy } }); glide = null; return;
      }
      write(); requestAnimationFrame(stepGlide);
    };
    requestAnimationFrame(stepGlide);
  }
  return { surface, position: () => ({ x, y }),
    destroy() { cleanup.forEach(stop => stop()); clearTimeout(idle); glide?.(); settle.stop(); surface?.destroy(); host.style.removeProperty('translate'); host.style.removeProperty('scale'); } };
}

/**
 * Glass Effect Container: members keep their own DOM, semantics and events; one shared
 * surface renders their smooth union, so near members fuse and separate with a single
 * coherent outline, normal field, reflection and refraction.
 */
export function glassGroup(container, { members = ':scope > *', smoothness = 18, color, material, ...glass } = {}) {
  container.classList.add('lg-group');
  const host = decorator(container, 'lg-group-surface');
  const list = () => typeof members === 'string' ? [...container.querySelectorAll(members)].filter(node => node !== host) : [...members];
  for (const member of list()) member.classList.add('lg-group-member');
  let surface, signature = '', frame = 0;
  function shapes() {
    const area = container.getBoundingClientRect();
    return list().map(member => {
      const rect = member.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(member).borderTopLeftRadius) || Math.min(rect.width, rect.height) / 2;
      const scale = rect.width / (member.offsetWidth || rect.width || 1);
      return { x: rect.left - area.left, y: rect.top - area.top, width: rect.width, height: rect.height,
        radius: Math.min(radius * scale, Math.min(rect.width, rect.height) / 2) };
    });
  }
  function refresh() {
    frame = 0;
    const next = shapes();
    const key = JSON.stringify(next.map(s => [s.x, s.y, s.width, s.height, s.radius].map(v => Math.round(v * 4) / 4)));
    if (key === signature) return;
    signature = key;
    const geometry = { type: 'union', shapes: next, smoothness };
    if (!surface) surface = mountGlass(host, { geometry, dynamic: true, color, material, ...glass });
    else surface.update({ geometry });
  }
  const request = () => { frame ||= requestAnimationFrame(refresh); };
  refresh();
  const resize = new ResizeObserver(request);
  resize.observe(container);
  for (const member of list()) resize.observe(member);
  return { get surface() { return surface; }, refresh: request, refreshNow: refresh,
    update: changes => { if ('smoothness' in changes) { smoothness = changes.smoothness; signature = ''; } surface?.update(changes); request(); },
    destroy() { resize.disconnect(); cancelAnimationFrame(frame); surface?.destroy(); host.remove();
      for (const member of list()) member.classList.remove('lg-group-member'); container.classList.remove('lg-group'); } };
}

/**
 * Morph between rounded boxes (circle, capsule, rounded rectangle, panel). Size changes
 * are exact through nine-slice optics; a radius change streams a small canonical map and
 * the displayed outline always matches the displayed optics.
 */
export function glassMorph(host, { color, material, spring = springs.smooth, ...glass } = {}) {
  const rect = { x: host.offsetLeft, y: host.offsetTop, width: host.offsetWidth, height: host.offsetHeight,
    radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0 };
  const surface = mountGlass(host, { geometry: { type: 'rounded', radius: rect.radius }, elastic: true, dynamic: true, color, material, ...glass });
  let lastRadius = rect.radius;
  const motion = animate(rect, { spring, onFrame(values) {
    host.style.left = values.x.toFixed(2) + 'px'; host.style.top = values.y.toFixed(2) + 'px';
    host.style.width = values.width.toFixed(2) + 'px'; host.style.height = values.height.toFixed(2) + 'px';
    // Quarter-pixel radius steps keep the canonical cache effective while staying visually continuous.
    const radius = Math.round(Math.min(values.radius, values.width / 2, values.height / 2) * 4) / 4;
    if (radius !== lastRadius) { lastRadius = radius; surface.update({ geometry: { type: 'rounded', radius } }); }
  } }); // scenes re-align through onMotionFrame(syncScenes)
  return { surface, to: (next, options) => motion.to(next, options), get values() { return { ...motion.values }; },
    destroy() { motion.stop(); surface.destroy(); } };
}
