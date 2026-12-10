// Tabs, segmented controls, radio groups and navigation with an Active Indicator and a Hover Echo.
import { addClasses, decorator, listen, tabsEchoClasses, tabsIndicatorClasses, tabsListClasses } from "./decorators";
import type { GlassOptions } from "./environment";
import { animate, reducedMotion, springs } from "./motion";
import { mountGlass, type Surface } from "./mount";

export type TabsOptions = GlassOptions & {
  items?: string;
  selected?: number;
  onChange?: (index: number, item: HTMLElement) => void;
  echo?: boolean;
  echoStrength?: number;
  follow?: boolean;
  draggable?: boolean;
};
type Rect = { left: number; width: number; top: number; height: number };

// Two edges on separate springs: the leading edge is quicker than the trailing one,
// which produces a liquid stretch whose amount follows the travel speed.
function edgePair(onFrame: (left: number, right: number) => void) {
  const lead = springs.snappy, trail = { stiffness: 240, damping: 26 };
  let left = 0, right = 0;
  const a = animate({ v: 0 }, { spring: lead, onFrame: (values) => { left = values.v; onFrame(left, right); } });
  const b = animate({ v: 0 }, { spring: lead, onFrame: (values) => { right = values.v; onFrame(left, right); } });
  return {
    to(nextLeft: number, nextRight: number, immediate?: boolean) {
      if (immediate || reducedMotion()) { a.jump({ v: nextLeft }); b.jump({ v: nextRight }); return; }
      const forward = nextLeft + nextRight >= left + right;
      a.setSpring(forward ? trail : lead).to({ v: nextLeft });
      b.setSpring(forward ? lead : trail).to({ v: nextRight });
    },
  };
}

/**
 * - Active Indicator: refractive glass that only moves when the selection really changes.
 * - Hover Echo: a light, non-refractive projection born at the indicator that follows the
 *   pointer and returns to it; it never changes value, aria-selected or content.
 * The indicator can be dragged: it follows the pointer and, on release, the nearest item is chosen.
 * follow: true when a component library (Base UI, Radix, React Aria…) owns selection, semantics and keys:
 * the glass then only reads the selection from the items' attributes, and choosing an item clicks it.
 */
export function glassTabs(list: HTMLElement, { items: itemSelector = ':scope > [role="tab"], :scope > [role="radio"], :scope > button, :scope > a',
  selected, onChange, echo = true, echoStrength = 0.42, follow = false, draggable = true, color, material, ...glass }: TabsOptions = {}) {
  const items = [...list.querySelectorAll<HTMLElement>(itemSelector)];
  if (!items.length) throw new Error("glassTabs needs items");
  const removeListClasses = addClasses(list, tabsListClasses);
  const indicator = decorator(list, tabsIndicatorClasses);
  const echoNode = echo ? decorator(list, tabsEchoClasses) : null;
  const surface: Surface = mountGlass(indicator, { geometry: "pill", elastic: true, dynamic: true, color, material, ...glass });
  const kind = items[0].getAttribute("role") === "radio" ? "radio" : items[0].localName === "a" ? "link" : "tab";
  const isSelected = (item: HTMLElement) => item.getAttribute("aria-selected") === "true" || item.getAttribute("aria-checked") === "true"
    || item.getAttribute("aria-pressed") === "true" || item.getAttribute("aria-current") === "page"
    || (!follow && item.matches(".is-selected"));
  let rects: Rect[] = [], current = Math.max(0, typeof selected === "number" ? selected : items.findIndex(isSelected)), hovered = -1;
  let echoOpacity = 0, vertical = false;
  const cleanup: (() => void)[] = [];

  // Layout is read only here: on mount, resize and selection, never per frame.
  function measure() {
    rects = items.map((item) => ({ left: item.offsetLeft, width: item.offsetWidth, top: item.offsetTop, height: item.offsetHeight }));
    // A stacked list (or one that wraps to a column at a breakpoint) moves the indicator along y.
    vertical = rects.length > 1 && rects[1].top >= rects[0].top + rects[0].height / 2;
    list.toggleAttribute("data-lg-vertical", vertical);
  }
  const start = (r: Rect) => (vertical ? r.top : r.left), size = (r: Rect) => (vertical ? r.height : r.width);
  const place = (node: HTMLElement, from: number, to: number, rect: Rect) => {
    const length = Math.max(1, to - from).toFixed(2) + "px";
    node.style.width = vertical ? rect.width + "px" : length;
    node.style.height = vertical ? length : rect.height + "px";
    node.style.translate = vertical ? rect.left + "px " + from.toFixed(2) + "px" : from.toFixed(2) + "px " + rect.top + "px";
  };
  let indicatorRect: Rect | undefined;
  const active = edgePair((left, right) => { indicatorRect = rects[current]; place(indicator, left, right, rects[current]); });
  const shadow = echoNode ? edgePair((left, right) => place(echoNode, left, right, rects[Math.max(0, hovered)] ?? rects[current])) : null;
  const fade = echoNode ? animate({ o: 0 }, { spring: springs.smooth, onFrame: (values) => {
    echoOpacity = values.o; echoNode.style.opacity = Math.max(0, values.o).toFixed(3);
  } }) : null;

  function semantics() {
    items.forEach((item, i) => {
      const on = i === current;
      if (follow) { item.classList.toggle("is-selected", on); return; }
      if (kind === "tab") { item.setAttribute("aria-selected", String(on)); item.tabIndex = on ? 0 : -1; }
      else if (kind === "radio") { item.setAttribute("aria-checked", String(on)); item.tabIndex = on ? 0 : -1; }
      else if (on) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
      item.classList.toggle("is-selected", on);
    });
  }
  function select(index: number, { focus = false, immediate = false } = {}) {
    index = Math.max(0, Math.min(items.length - 1, index));
    const changed = index !== current;
    current = index;
    semantics();
    const r = rects[current];
    active.to(start(r), start(r) + size(r), immediate);
    // If the echo sits on the newly selected item the indicator arrives under it while it fades.
    fade?.to({ o: hovered >= 0 && hovered !== current ? echoStrength : 0 });
    if (focus) items[current].focus();
    if (changed) onChange?.(current, items[current]);
  }
  function hover(index: number) {
    if (!echoNode || !shadow || !fade || index === hovered) return;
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
    for (const item of items) watch.observe(item, { attributes: true, attributeFilter: ["aria-selected", "aria-checked", "aria-pressed", "aria-current"] });
    cleanup.push(() => watch.disconnect());
  }
  // Choosing an item: a library (or a link) acts on a real click; managed tabs select directly.
  const choose = (index: number) => { if (follow || kind === "link") { if (index !== current) items[index].click(); } else select(index, { focus: true }); };
  if (draggable) {
    let drag: { id: number; item: HTMLElement; x: number; moved: boolean; offset: number } | null = null, swallow = false;
    const swallowClick = (event: MouseEvent) => { if (swallow && event.isTrusted) { swallow = false; event.preventDefault(); event.stopPropagation(); } };
    cleanup.push(listen(list, "click", swallowClick, true));
    // Links and images start a native drag-and-drop that cancels the pointer stream: the indicator drags instead.
    cleanup.push(listen(list, "dragstart", (event) => { if (items.some((item) => item.contains(event.target as Node))) event.preventDefault(); }));
    cleanup.push(listen<PointerEvent>(list, "pointerdown", (event) => {
      swallow = false;
      const index = items.findIndex((item) => item.contains(event.target as Node));
      if (index !== current || event.button > 0) return;
      drag = { id: event.pointerId, item: items[index], x: vertical ? event.clientY : event.clientX, moved: false, offset: 0 };
    }));
    cleanup.push(listen<PointerEvent>(list, "pointermove", (event) => {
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
    const release = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = drag.moved, r = rects[current], center = start(r) + drag.offset + size(r) / 2;
      drag = null;
      if (!moved) return;
      let nearest = current, distance = Infinity;
      rects.forEach((rect, i) => { const d = Math.abs(start(rect) + size(rect) / 2 - center); if (d < distance) { distance = d; nearest = i; } });
      choose(nearest);
      if (nearest === current) active.to(start(r), start(r) + size(r));
      // The pointer was captured by the item it started on: its click must not re-select it.
      // The browser's own click can arrive a task or more after pointerup: a zero timeout let it through and
      // re-selected the item the drag started on. It is swallowed until it comes, the next press, or 400 ms.
      swallow = true; setTimeout(() => { swallow = false; }, 400);
    };
    cleanup.push(listen(list, "pointerup", release), listen(list, "pointercancel", release));
  }
  items.forEach((item, i) => {
    if (!follow) cleanup.push(listen(item, "click", () => select(i)));
    // Touch has no hover: never simulate it.
    cleanup.push(listen<PointerEvent>(item, "pointerenter", (event) => { if (event.pointerType !== "touch") hover(i); }));
  });
  cleanup.push(listen<PointerEvent>(list, "pointerleave", (event) => { if (event.pointerType !== "touch") hover(-1); }));
  if (kind !== "link" && !follow) cleanup.push(listen<KeyboardEvent>(list, "keydown", (event) => {
    const rtl = getComputedStyle(list).direction === "rtl";
    const step = ({ ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (step) { event.preventDefault(); select((current + step + items.length) % items.length, { focus: true }); }
    else if (event.key === "Home") { event.preventDefault(); select(0, { focus: true }); }
    else if (event.key === "End") { event.preventDefault(); select(items.length - 1, { focus: true }); }
  }));
  return {
    surface,
    get selected() { return current; },
    select: (index: number) => select(index),
    update: (changes: GlassOptions) => surface.update(changes),
    state: () => ({ selected: current, hovered, echoOpacity, indicator: indicatorRect && { ...indicatorRect } }),
    destroy() {
      for (const stop of cleanup) stop();
      surface.destroy();
      indicator.remove(); echoNode?.remove();
      removeListClasses();
      list.removeAttribute("data-lg-vertical");
    },
  };
}
