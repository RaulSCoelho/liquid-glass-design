import type { Destroyable, Glass, GlassOptions } from "@/lib/glass";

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

/** Switch thumb: spring travel, press widening, velocity stretch and drag (release past the middle sets the state). */
export function switchThumb(root: HTMLElement, g: Glass, options: GlassOptions = {}): Destroyable | undefined {
  const thumb = root.querySelector<HTMLElement>('[data-slot="switch-thumb"]');
  if (!thumb) return;
  // Below the nine-slice (28 px): dynamic keeps the shown maps while the width changes.
  const surface = g.mountGlass(thumb, { geometry: "pill", elastic: true, dynamic: true, material: "clear", ...options });
  const size = thumb.offsetHeight;
  const checked = () => root.getAttribute("aria-checked") === "true";
  const motion = g.animate(
    { p: checked() ? 1 : 0, press: 0 },
    {
      spring: g.springs.snappy,
      onFrame(values, velocity) {
        // A real width change (exact nine-slice optics), not a scale.
        const width = size + values.press * 10 + Math.min(10, Math.abs(velocity.p) * 1.2);
        const x = 1 + values.p * (root.clientWidth - 2 - width);
        thumb.style.width = `${width.toFixed(2)}px`;
        thumb.style.translate = `${x.toFixed(2)}px 0`;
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
  let swallow = false;
  const cleanup = [
    listen(root, "pointerdown", (event) => {
      swallow = false;
      if (root.hasAttribute("data-disabled") || event.button > 0) return;
      motion.to({ press: 1 });
      const p = checked() ? 1 : 0;
      drag = { id: event.pointerId, x: event.clientX, from: p, p, moved: false };
    }),
    listen(root, "pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 4) return;
        drag.moved = true;
        root.setPointerCapture(drag.id);
      }
      drag.p = Math.max(0, Math.min(1, drag.from + dx / Math.max(1, root.clientWidth - 2 - size)));
      motion.to({ p: drag.p });
    }),
    // The release click would toggle again: swallow it and apply the dragged state once.
    listen(root, "click", (event) => {
      if (swallow && event.isTrusted) {
        swallow = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true }),
    listen(window, "pointerup", () => {
      motion.to({ press: 0 });
      if (!drag) return;
      const { moved, p } = drag;
      drag = null;
      if (!moved) return;
      swallow = true;
      // The browser's click can arrive a task or more after pointerup: keep the swallow until it comes,
      // the next press, or 400 ms.
      setTimeout(() => (swallow = false), 400);
      if (p > 0.5 !== checked()) root.click();
      else motion.to({ p: checked() ? 1 : 0 });
    }),
    listen(root, "keydown", (event) => event.key === " " && motion.to({ press: 1 })),
    listen(root, "keyup", () => motion.to({ press: 0 })),
  ];
  return {
    destroy() {
      cleanup.forEach((stop) => stop());
      watch.disconnect();
      motion.stop();
      surface.destroy();
      for (const name of ["width", "translate"]) thumb.style.removeProperty(name);
      root.style.removeProperty("background-color");
    },
  };
}

/** Slider thumbs: press growth and a stretch along the travel from the thumb's own speed. */
export function sliderThumbs(root: HTMLElement, g: Glass, options: GlassOptions = {}): Destroyable {
  const vertical = root.getAttribute("data-orientation") === "vertical";
  const single = root.querySelectorAll("[data-slot=\"slider-thumb\"]").length === 1;
  const thumbs = [...root.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]')].map((thumb) => {
    const surface = g.mountGlass(thumb, { geometry: "pill", elastic: true, dynamic: true, material: "clear", ...options });
    // Base UI measures the thumb with getBoundingClientRect (transforms included) to size the travel:
    // a scaled thumb shortens it, so the thumb stops short of the ends. Only the glass layer scales.
    const layer = thumb.querySelector<HTMLElement>(":scope > .lg-layer") ?? thumb;
    const motion = g.animate(
      { press: 0, v: 0 },
      {
        spring: { stiffness: 900, damping: 52 },
        onFrame(values) {
          const { sx, sy } = g.stretch(vertical ? 0 : values.v, vertical ? values.v : 0, { max: 0.22 });
          const grow = 1 + values.press * 0.35;
          layer.style.scale = `${(sx * grow).toFixed(4)} ${(sy * grow).toFixed(4)}`;
        },
      },
    );
    let last = { at: performance.now(), position: vertical ? thumb.offsetTop : thumb.offsetLeft };
    // The clear thumb shows the track under it: --lg-p (the value share, 0–1) lets the range end a little
    // past the thumb's centre at every value (see GlassSlider). shortcut: single thumb only; a range
    // slider would need the same per thumb.
    const input = thumb.querySelector("input");
    const fill = () => {
      if (!input || !single) return;
      const min = Number(input.min), max = Number(input.max);
      root.style.setProperty("--lg-p", String((Number(input.value) - min) / (max - min || 1)));
    };
    fill();
    let focused = false;
    const press = () => motion.to({ press: thumb.hasAttribute("data-dragging") ? 1 : focused ? 0.4 : 0 });
    // Base UI writes the position into the thumb's style and marks a drag with data-dragging.
    const watch = new MutationObserver(() => {
      const now = performance.now();
      const position = vertical ? thumb.offsetTop : thumb.offsetLeft;
      const speed = ((position - last.position) / Math.max(8, now - last.at)) * 1000;
      last = { at: now, position };
      fill();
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
    return () => {
      cleanup.forEach((stop) => stop());
      watch.disconnect();
      motion.stop();
      surface.destroy();
      layer.style.removeProperty("scale");
      root.style.removeProperty("--lg-p");
    };
  });
  return { destroy: () => thumbs.forEach((destroy) => destroy()) };
}
