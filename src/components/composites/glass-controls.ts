import type { Glass, GlassOptions } from "@/lib/glass";

/*
 * Motion for shadcn's Switch and Slider thumbs. Base UI keeps the value, ARIA and keyboard;
 * these only animate the thumb and mount its glass. The thumbs get no scene: they sit on the
 * live track (the accent fill), which a plate image behind the case would not show.
 */

const listen = <K extends keyof HTMLElementEventMap>(
  target: HTMLElement | Window,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions,
) => {
  target.addEventListener(type, handler as EventListener, options);
  return () => target.removeEventListener(type, handler as EventListener, options);
};

const thumbDefaults = { geometry: "pill", elastic: true, dynamic: true, material: "clear" } as const;
// The slider thumb is clear and sharp: the track reads unchanged through its centre and bends at its rim.
// A thin bezel with shallow depth keeps the rim from pulling the 8 px track up to the 28 px thumb's edge.
const sliderDefaults = { ...thumbDefaults, material: { preset: "clear", blur: 0, bezel: 7, thickness: 8 } } as const;

/** Switch thumb: spring travel, press widening, velocity stretch and drag (release past the middle sets the state). */
export function switchThumb(root: HTMLElement, g: Glass, options: GlassOptions = {}) {
  const thumb = root.querySelector<HTMLElement>('[data-slot="switch-thumb"]');
  if (!thumb) return;
  // Below the nine-slice (28 px): dynamic keeps the shown maps while the width changes.
  const surface = g.mountGlass(thumb, { ...thumbDefaults, ...options });
  const size = thumb.offsetHeight;
  const checked = () => root.getAttribute("aria-checked") === "true";
  const motion = g.animate(
    { p: checked() ? 1 : 0, press: 0 },
    {
      spring: g.springs.snappy,
      onFrame(values, velocity) {
        // A real width change (exact nine-slice optics), not a scale.
        const width = size + values.press * 10 + Math.min(10, Math.abs(velocity.p) * 1.2);
        const travel = Math.max(0, root.clientWidth - 2 - width);
        thumb.style.width = `${width.toFixed(2)}px`;
        // By layout: browsers round a translated thumb apart from its track at fractional scales.
        thumb.style.translate = "none";
        thumb.style.insetInlineStart = `${(1 + values.p * travel).toFixed(2)}px`;
        // The spring overshoots past 0 and 1; color-mix rejects percentages outside 0–100% (the track would blank).
        const mix = Math.min(100, Math.max(0, values.p * 100));
        root.style.backgroundColor = `color-mix(in oklab, var(--ray) ${mix.toFixed(1)}%, var(--input))`;
      },
    },
  );
  motion.jump({ p: checked() ? 1 : 0 });
  const watch = new MutationObserver(() => motion.to({ p: checked() ? 1 : 0 }));
  watch.observe(root, { attributes: true, attributeFilter: ["aria-checked"] });

  let drag: { id: number; x: number; from: number; p: number; moved: boolean } | null = null;
  let swallowedPointer: number | undefined;
  const settle = () => motion.to({ press: 0, p: checked() ? 1 : 0 });
  const cancel = (event?: PointerEvent) => {
    if (event && event.pointerId !== drag?.id) return;
    const active = drag;
    drag = null;
    if (active?.moved) swallowedPointer = active.id;
    if (active && root.hasPointerCapture(active.id)) root.releasePointerCapture(active.id);
    settle();
  };
  const cleanup = [
    listen(root, "pointerdown", (event) => {
      if (drag || root.hasAttribute("data-disabled") || event.button !== 0) return;
      swallowedPointer = undefined;
      motion.to({ press: 1 });
      const p = checked() ? 1 : 0;
      drag = { id: event.pointerId, x: event.clientX, from: p, p, moved: false };
    }),
    listen(root, "pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = (event.clientX - drag.x) * (getComputedStyle(root).direction === "rtl" ? -1 : 1);
      if (!drag.moved) {
        if (Math.abs(dx) < 4) return;
        drag.moved = true;
        root.setPointerCapture(drag.id);
      }
      drag.p = Math.max(0, Math.min(1, drag.from + dx / Math.max(1, root.clientWidth - 2 - size)));
      motion.to({ p: drag.p });
    }),
    listen(root, "click", (event) => {
      if (!event.isTrusted || !event.detail) return;
      const pointerId = "pointerId" in event ? event.pointerId : undefined;
      const fromOtherPointer = drag && pointerId !== undefined && pointerId !== drag.id;
      const fromHandledDrag = swallowedPointer !== undefined && (pointerId === undefined || pointerId === swallowedPointer);
      if (!fromOtherPointer && !fromHandledDrag) return;
      if (fromHandledDrag) swallowedPointer = undefined;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true }),
    listen(window, "pointerup", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, p, id } = drag;
      drag = null;
      if (moved) {
        swallowedPointer = id;
        if (!root.hasAttribute("data-disabled") && (p > 0.5) !== checked()) root.click();
      }
      settle();
    }),
    listen(window, "pointercancel", cancel),
    listen(root, "lostpointercapture", cancel),
    listen(window, "blur", () => cancel()),
    listen(root, "blur", () => cancel()),
    listen(root, "keydown", (event) => event.key === " " && motion.to({ press: 1 })),
    listen(root, "keyup", () => motion.to({ press: 0 })),
  ];
  return {
    update: (next: GlassOptions) => surface.update({ ...thumbDefaults, ...next }, { replace: true }),
    destroy() {
      cleanup.forEach((stop) => stop());
      cancel();
      watch.disconnect();
      motion.stop();
      surface.destroy();
      for (const name of ["width", "translate", "inset-inline-start"]) thumb.style.removeProperty(name);
      root.style.removeProperty("background-color");
    },
  };
}

/** Slider thumbs: press growth and a stretch along the travel from the thumb's own speed. */
export function sliderThumbs(root: HTMLElement, g: Glass, options: GlassOptions = {}) {
  const vertical = () => root.hasAttribute("data-vertical");
  const attach = (thumb: HTMLElement) => {
    const surface = g.mountGlass(thumb, { ...sliderDefaults, ...options });
    // Base UI measures the thumb with getBoundingClientRect (transforms included) to size the travel:
    // a scaled thumb shortens it, so the thumb stops short of the ends. Only the glass layer scales.
    const layer = thumb.querySelector<HTMLElement>(":scope > .lg-layer") ?? thumb;
    const motion = g.animate(
      { press: 0, v: 0 },
      {
        spring: { stiffness: 900, damping: 52 },
        onFrame(values) {
          const { sx, sy } = g.stretch(vertical() ? 0 : values.v, vertical() ? values.v : 0, { max: 0.22 });
          const grow = 1 + values.press * 0.35;
          layer.style.scale = `${(sx * grow).toFixed(4)} ${(sy * grow).toFixed(4)}`;
        },
      },
    );
    const position = () => vertical() ? thumb.offsetTop : thumb.offsetLeft;
    let last = { at: performance.now(), position: position(), vertical: vertical() };
    let focused = false;
    const press = () => motion.to({ press: thumb.hasAttribute("data-dragging") ? 1 : focused ? 0.4 : 0 });
    // Base UI writes the position into the thumb's style and marks a drag with data-dragging.
    const watch = new MutationObserver(() => {
      const now = performance.now();
      const point = position(), axis = vertical();
      const speed = axis === last.vertical ? (point - last.position) * 1000 / Math.max(8, now - last.at) : 0;
      last = { at: now, position: point, vertical: axis };
      if (speed) {
        motion.jump({ v: speed });
        motion.to({ v: 0 });
      }
      press();
    });
    watch.observe(thumb, { attributes: true, attributeFilter: ["style", "data-dragging"] });
    const cleanup = [
      listen(thumb, "focusin", () => {
        focused = thumb.matches(":has(:focus-visible)");
        press();
      }),
      listen(thumb, "focusout", () => {
        focused = false;
        press();
      }),
    ];
    return {
      update: (next: GlassOptions) => surface.update({ ...sliderDefaults, ...next }, { replace: true }),
      destroy() {
        cleanup.forEach((stop) => stop());
        watch.disconnect();
        motion.stop();
        surface.destroy();
        layer.style.removeProperty("scale");
      },
    };
  };
  const controllers = new Map<HTMLElement, ReturnType<typeof attach>>();
  const sync = () => {
    const present = new Set(root.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]'));
    for (const [thumb, controller] of controllers) {
      if (!present.has(thumb)) { controller.destroy(); controllers.delete(thumb); }
    }
    for (const thumb of present) {
      if (!controllers.has(thumb)) controllers.set(thumb, attach(thumb));
    }
  };
  sync();
  const watch = new MutationObserver(sync);
  const control = root.querySelector('[data-slot="slider-track"]')?.parentElement;
  if (control) watch.observe(control, { childList: true });
  return {
    update(next: GlassOptions) {
      options = next;
      controllers.forEach((controller) => controller.update(next));
    },
    destroy() { watch.disconnect(); controllers.forEach((controller) => controller.destroy()); },
  };
}
