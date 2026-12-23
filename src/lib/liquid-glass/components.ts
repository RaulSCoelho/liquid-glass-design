// Behaviours composed only from mountGlass and the shared motion system.
// None of these owns optics: material, color, geometry and backend all go through the primitive.
import { addClasses, decorator, groupClasses, groupMemberClasses, groupSurfaceClasses, listen } from "./decorators";
import type { GlassOptions } from "./environment";
import type { Box } from "./geometry";
import { animate, onMotionFrame, pressable, reducedMotion, springs, stretch, type SpringOption } from "./motion";
import { mountGlass, type Surface } from "./mount";
import { syncScenes } from "./scenes";

// Every component moves its host with transforms, sizes or offsets: scene backends re-align once per frame.
onMotionFrame(syncScenes);

// Button or any pressable host: glass plus press, release, pointer follow and stretch.
export function glassButton(host: HTMLElement, { press = true, ...glass }: GlassOptions & { press?: boolean } = {}) {
  const surface = mountGlass(host, { geometry: "pill", ...glass });
  const motion = press ? pressable(host, { disabled: () => (host as HTMLButtonElement).disabled || host.getAttribute("aria-disabled") === "true" }) : null;
  return { surface, update: (changes: GlassOptions) => surface.update(changes),
    destroy() { motion?.destroy(); surface.destroy(); } };
}

type DraggableOptions = GlassOptions & { bounds?: Element | (() => Element); onMove?: (x: number, y: number) => void; glass?: boolean };

// Draggable surface with inertia, rubber banding at the bounds and velocity stretch.
export function glassDraggable(host: HTMLElement, { bounds, onMove, glass = true, ...options }: DraggableOptions = {}) {
  const surface = glass ? mountGlass(host, { geometry: "pill", ...options }) : null;
  let x = 0, y = 0, vx = 0, vy = 0, pointer: number | null = null, last = 0;
  let grabX = 0, grabY = 0, clientX = 0, clientY = 0;
  let limits: ReturnType<typeof computeLimits> = null, glide: (() => void) | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let committed = { x, y };
  const rubber = (value: number, min: number, max: number) => value < min ? min - Math.sqrt(min - value) * 3 : value > max ? max + Math.sqrt(value - max) * 3 : value;
  const write = () => {
    const { sx, sy } = reducedMotion() ? { sx: 1, sy: 1 } : stretch(vx, vy);
    host.style.translate = x.toFixed(2) + "px " + y.toFixed(2) + "px";
    host.style.scale = sx.toFixed(4) + " " + sy.toFixed(4);
    onMove?.(x, y);
    syncScenes();
  };
  const settle = animate({ x: 0, y: 0 }, { spring: springs.smooth, onFrame(values, velocity) { x = values.x; y = values.y; vx = velocity.x; vy = velocity.y; write(); } });
  function computeLimits(rect?: DOMRect) {
    if (!bounds) return null;
    rect ??= host.getBoundingClientRect();
    const boundary = typeof bounds === "function" ? bounds() : bounds;
    const area = boundary.getBoundingClientRect();
    const scaleX = (boundary instanceof HTMLElement && area.width / boundary.offsetWidth) || 1;
    const scaleY = (boundary instanceof HTMLElement && area.height / boundary.offsetHeight) || 1;
    const minX = x + (area.left - (rect.left + rect.width / 2)) / scaleX + host.offsetWidth / 2;
    const minY = y + (area.top - (rect.top + rect.height / 2)) / scaleY + host.offsetHeight / 2;
    return { minX, minY, maxX: minX + Math.max(0, area.width / scaleX - host.offsetWidth),
      maxY: minY + Math.max(0, area.height / scaleY - host.offsetHeight), scaleX, scaleY };
  }
  const clampInto = () => limits ? { x: Math.min(limits.maxX, Math.max(limits.minX, x)), y: Math.min(limits.maxY, Math.max(limits.minY, y)) } : { x, y };
  function positionAtPointer() {
    const rect = host.getBoundingClientRect();
    limits = computeLimits(rect);
    const nx = x + (clientX - grabX - rect.left - rect.width / 2) / (limits?.scaleX ?? 1);
    const ny = y + (clientY - grabY - rect.top - rect.height / 2) / (limits?.scaleY ?? 1);
    if (!limits) return { x: nx, y: ny };
    const constrain = reducedMotion() ? (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)) : rubber;
    return { x: constrain(nx, limits.minX, limits.maxX), y: constrain(ny, limits.minY, limits.maxY) };
  }
  function release(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    pointer = null; clearTimeout(idle);
    limits = computeLimits();
    if (reducedMotion()) { const c = clampInto(); x = c.x; y = c.y; vx = vy = 0; write(); return; }
    // Exponential glide, then a spring back inside the bounds carrying the remaining velocity.
    let frame = 0;
    glide = () => cancelAnimationFrame(frame);
    let previous = performance.now();
    const stepGlide = (now: number) => {
      limits = computeLimits();
      if (reducedMotion()) {
        ({ x, y } = clampInto());
        vx = vy = 0; glide = null; write(); return;
      }
      const dt = Math.min(0.064, (now - previous) / 1000); previous = now;
      const decay = Math.exp(-4.5 * dt);
      vx *= decay; vy *= decay; x += vx * dt; y += vy * dt;
      const c = clampInto();
      if (c.x !== x || c.y !== y || Math.hypot(vx, vy) < 12) {
        // Not jump(): its frame callback would zero the velocity handed to the spring.
        Object.assign(settle.values, { x, y });
        settle.to(c, { velocity: { x: vx, y: vy } }); glide = null; write(); return;
      }
      write(); frame = requestAnimationFrame(stepGlide);
    };
    frame = requestAnimationFrame(stepGlide);
  }
  function cancel(event?: PointerEvent) {
    if (pointer === null || (event && event.pointerId !== pointer)) return;
    const id = pointer;
    pointer = null; clearTimeout(idle);
    if (host.hasPointerCapture(id)) host.releasePointerCapture(id);
    limits = computeLimits();
    ({ x, y } = committed);
    ({ x, y } = clampInto());
    vx = vy = 0;
    write();
  }
  const preventNativeDrag = (event: Event) => { if (pointer !== null) event.preventDefault(); };
  const cleanup = [
    listen(window, "selectstart", preventNativeDrag, true),
    listen(window, "dragstart", preventNativeDrag, true),
    listen<PointerEvent>(host, "pointerdown", (event) => {
      if (pointer !== null || event.button > 0) return;
      pointer = event.pointerId; host.setPointerCapture?.(pointer);
      settle.stop(); glide?.(); glide = null;
      committed = { x, y };
      const rect = host.getBoundingClientRect();
      clientX = event.clientX; clientY = event.clientY;
      grabX = clientX - rect.left - rect.width / 2; grabY = clientY - rect.top - rect.height / 2;
      last = event.timeStamp; vx = vy = 0;
    }),
    listen<PointerEvent>(host, "pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      const dt = Math.max(8, event.timeStamp - last) / 1000; last = event.timeStamp;
      clientX = event.clientX; clientY = event.clientY;
      const { x: nx, y: ny } = positionAtPointer();
      vx = 0.4 * vx + (0.6 * (nx - x)) / dt; vy = 0.4 * vy + (0.6 * (ny - y)) / dt;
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
    listen(window, "resize", () => {
      if (pointer === null) return;
      ({ x, y } = positionAtPointer());
      vx = vy = 0;
      write();
    }),
    listen(host, "pointerup", release), listen<PointerEvent>(host, "pointercancel", cancel),
    listen<PointerEvent>(host, "lostpointercapture", cancel), listen(window, "blur", () => cancel()),
    listen<KeyboardEvent>(host, "keydown", (event) => {
      const step = event.shiftKey ? 32 : 8;
      const move = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, number[]>)[event.key];
      if (!move) return;
      event.preventDefault(); limits = computeLimits();
      x += move[0]; y += move[1]; const c = clampInto(); settle.jump({ x, y }); settle.to(c);
    }),
  ];
  return { surface, position: () => ({ x, y }),
    destroy() { cleanup.forEach((stop) => stop());
      if (pointer !== null && host.hasPointerCapture(pointer)) host.releasePointerCapture(pointer);
      clearTimeout(idle); glide?.(); settle.stop(); surface?.destroy(); host.style.removeProperty("translate"); host.style.removeProperty("scale"); } };
}

/**
 * Glass Effect Container: members keep their own DOM, semantics and events; one shared
 * surface renders their smooth union, so near members fuse and separate with a single
 * coherent outline, normal field, reflection and refraction.
 */
export function glassGroup(container: HTMLElement, { members = ":scope > *", smoothness = 18, color, material, ...glass }:
  GlassOptions & { members?: string | Iterable<Element>; smoothness?: number } = {}) {
  const removeGroupClasses = addClasses(container, groupClasses);
  const host = decorator(container, groupSurfaceClasses);
  const list = () => typeof members === "string" ? [...container.querySelectorAll(members)].filter((node) => node !== host) : [...members];
  const memberCleanup = new Map<Element, () => void>();
  for (const member of list()) memberCleanup.set(member, addClasses(member, groupMemberClasses));
  let surface: Surface | undefined, signature = "", frame = 0;
  function shapes(): Box[] {
    const area = container.getBoundingClientRect();
    const sx = area.width / container.offsetWidth || 1, sy = area.height / container.offsetHeight || 1;
    return list().map((member) => {
      const rect = member.getBoundingClientRect();
      const width = rect.width / sx, height = rect.height / sy;
      const rawRadius = getComputedStyle(member).borderTopLeftRadius;
      const cap = Math.min(width, height) / 2;
      const [horizontal, vertical = horizontal] = rawRadius.split(" ");
      const localWidth = member instanceof HTMLElement ? member.offsetWidth || width : width;
      const localHeight = member instanceof HTMLElement ? member.offsetHeight || height : height;
      const axisRadius = (part: string, extent: number, local: number) => {
        const amount = parseFloat(part);
        return part.endsWith("%") ? amount * extent / 100 : amount * extent / (local || 1);
      };
      const radius = Math.min(axisRadius(horizontal, width, localWidth), axisRadius(vertical, height, localHeight));
      return { x: (rect.left - area.left) / sx - container.clientLeft, y: (rect.top - area.top) / sy - container.clientTop,
        width, height, radius: Number.isFinite(radius) ? Math.min(radius, cap) : cap };
    });
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    const next = shapes();
    if (!next.length) {
      surface?.destroy(); surface = undefined; signature = "";
      return;
    }
    const k = Number.isFinite(smoothness) ? Math.min(128, Math.max(0, smoothness)) : 16;
    // Each smooth union step can extend the contour by at most k/4. Keep a pixel for edge coverage.
    const padding = 1 + k * (next.length - 1) / 4;
    const left = Math.min(0, Math.floor(Math.min(...next.map((r) => r.x)) - padding));
    const top = Math.min(0, Math.floor(Math.min(...next.map((r) => r.y)) - padding));
    const right = Math.max(container.clientWidth, Math.ceil(Math.max(...next.map((r) => r.x + r.width)) + padding));
    const bottom = Math.max(container.clientHeight, Math.ceil(Math.max(...next.map((r) => r.y + r.height)) + padding));
    const key = JSON.stringify([left, top, right, bottom, k, next.map((r) =>
      [r.x, r.y, r.width, r.height, r.radius].map((v) => Math.round(v * 4)))]);
    if (key === signature) return;
    signature = key;
    Object.assign(host.style, { inset: "auto", left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    const geometry = { type: "union", shapes: next.map((r) => ({ ...r, x: r.x - left, y: r.y - top })), smoothness: k };
    if (!surface) surface = mountGlass(host, { geometry, dynamic: true, color, material, ...glass });
    else surface.update({ geometry });
  }
  const request = () => { frame ||= requestAnimationFrame(refresh); };
  refresh();
  const resize = new ResizeObserver(request);
  resize.observe(container);
  for (const member of list()) resize.observe(member);
  return { get surface() { return surface; }, refresh: request, refreshNow: refresh,
    update: (changes: GlassOptions & { smoothness?: number }) => {
      if (changes.smoothness !== undefined) { smoothness = changes.smoothness; signature = ""; }
      surface?.update(changes); request();
    },
    destroy() { resize.disconnect(); cancelAnimationFrame(frame); surface?.destroy(); host.remove();
      for (const undo of memberCleanup.values()) undo(); removeGroupClasses(); } };
}

/**
 * Morph between rounded boxes (circle, capsule, rounded rectangle, panel). Size changes
 * are exact through nine-slice optics; a radius change streams a small canonical map and
 * the displayed outline always matches the displayed optics.
 */
export function glassMorph(host: HTMLElement, { color, material, spring = springs.smooth, ...glass }: GlassOptions & { spring?: SpringOption } = {}) {
  const rect = { x: host.offsetLeft, y: host.offsetTop, width: host.offsetWidth, height: host.offsetHeight,
    radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0 };
  const surface = mountGlass(host, { geometry: { type: "rounded", radius: rect.radius }, elastic: true, dynamic: true, color, material, ...glass });
  let lastRadius = rect.radius;
  const motion = animate(rect, { spring, onFrame(values) {
    host.style.left = values.x.toFixed(2) + "px"; host.style.top = values.y.toFixed(2) + "px";
    host.style.width = values.width.toFixed(2) + "px"; host.style.height = values.height.toFixed(2) + "px";
    // Quarter-pixel radius steps keep the canonical cache effective while staying visually continuous.
    const radius = Math.round(Math.min(values.radius, values.width / 2, values.height / 2) * 4) / 4;
    if (radius !== lastRadius) { lastRadius = radius; surface.update({ geometry: { type: "rounded", radius } }); }
  } }); // scenes re-align through onMotionFrame(syncScenes)
  return { surface, to: (next: Partial<typeof rect>, options?: { velocity?: Record<string, number>; immediate?: boolean }) => motion.to(next, options),
    get values() { return { ...motion.values }; },
    destroy() { motion.stop(); surface.destroy(); } };
}
