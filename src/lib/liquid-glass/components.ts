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
  let x = 0, y = 0, vx = 0, vy = 0, pointer: number | null = null, startX = 0, startY = 0, last = 0;
  let limits: { minX: number; maxX: number; minY: number; maxY: number } | null = null, glide: (() => void) | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const rubber = (value: number, min: number, max: number) => value < min ? min - Math.sqrt(min - value) * 3 : value > max ? max + Math.sqrt(value - max) * 3 : value;
  const write = () => {
    const { sx, sy } = stretch(vx, vy);
    host.style.translate = x.toFixed(2) + "px " + y.toFixed(2) + "px";
    host.style.scale = sx.toFixed(4) + " " + sy.toFixed(4);
    onMove?.(x, y);
    syncScenes();
  };
  const settle = animate({ x: 0, y: 0 }, { spring: springs.smooth, onFrame(values, velocity) { x = values.x; y = values.y; vx = velocity.x; vy = velocity.y; write(); } });
  function computeLimits() {
    if (!bounds) return null;
    const area = (typeof bounds === "function" ? bounds() : bounds).getBoundingClientRect();
    const rect = host.getBoundingClientRect();
    return { minX: x + area.left - rect.left, maxX: x + area.right - rect.right, minY: y + area.top - rect.top, maxY: y + area.bottom - rect.bottom };
  }
  const clampInto = () => limits ? { x: Math.min(limits.maxX, Math.max(limits.minX, x)), y: Math.min(limits.maxY, Math.max(limits.minY, y)) } : { x, y };
  function release(event: PointerEvent) {
    if (event.pointerId !== pointer) return;
    pointer = null; clearTimeout(idle);
    if (reducedMotion()) { const c = clampInto(); x = c.x; y = c.y; vx = vy = 0; write(); return; }
    // Exponential glide, then a spring back inside the bounds carrying the remaining velocity.
    settle.jump({ x, y });
    let stopped = false;
    glide = () => { stopped = true; };
    let previous = performance.now();
    const stepGlide = (now: number) => {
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
  const cleanup = [
    listen<PointerEvent>(host, "pointerdown", (event) => {
      if (pointer !== null || event.button > 0) return;
      pointer = event.pointerId; host.setPointerCapture?.(pointer);
      settle.stop(); glide?.(); glide = null;
      limits = computeLimits();
      startX = event.clientX - x; startY = event.clientY - y; last = event.timeStamp; vx = vy = 0;
    }),
    listen<PointerEvent>(host, "pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      const dt = Math.max(8, event.timeStamp - last) / 1000; last = event.timeStamp;
      let nx = event.clientX - startX, ny = event.clientY - startY;
      if (limits) { nx = rubber(nx, limits.minX, limits.maxX); ny = rubber(ny, limits.minY, limits.maxY); }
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
    listen(host, "pointerup", release), listen(host, "pointercancel", release),
    listen<KeyboardEvent>(host, "keydown", (event) => {
      const step = event.shiftKey ? 32 : 8;
      const move = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, number[]>)[event.key];
      if (!move) return;
      event.preventDefault(); limits = computeLimits();
      x += move[0]; y += move[1]; const c = clampInto(); settle.jump({ x, y }); settle.to(c);
    }),
  ];
  return { surface, position: () => ({ x, y }),
    destroy() { cleanup.forEach((stop) => stop()); clearTimeout(idle); glide?.(); settle.stop(); surface?.destroy(); host.style.removeProperty("translate"); host.style.removeProperty("scale"); } };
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
    return list().map((member) => {
      const rect = member.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(member).borderTopLeftRadius) || Math.min(rect.width, rect.height) / 2;
      const scale = rect.width / ((member as HTMLElement).offsetWidth || rect.width || 1);
      return { x: rect.left - area.left, y: rect.top - area.top, width: rect.width, height: rect.height,
        radius: Math.min(radius * scale, Math.min(rect.width, rect.height) / 2) };
    });
  }
  function refresh() {
    frame = 0;
    const next = shapes();
    const key = JSON.stringify(next.map((s) => [s.x, s.y, s.width, s.height, s.radius].map((v) => Math.round(v * 4) / 4)));
    if (key === signature) return;
    signature = key;
    const geometry = { type: "union", shapes: next, smoothness };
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
      if ("smoothness" in changes) { smoothness = changes.smoothness as number; signature = ""; }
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
