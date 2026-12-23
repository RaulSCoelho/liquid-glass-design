// Tabs, segmented controls, radio groups and navigation with an Active Indicator and a Hover Echo.
import { cancelFrame, frame, spring } from "motion";
import { addClasses, decorator, listen, tabsEchoClasses, tabsIndicatorClasses, tabsListClasses } from "./decorators";
import type { GlassOptions } from "./environment";
import { reducedMotion, springs, type Spring } from "./motion";
import { mountGlass, type Surface } from "./mount";
import { syncScenes } from "./scenes";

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

// Sample Motion's spring directly for numeric channels. The indicator updates
// measured sizes and positions together in one render step.
function springChannel(change: (value: number) => void) {
  let value = 0, target = 0, velocity = 0, started = 0;
  let curve: ReturnType<typeof spring> | undefined;
  const stop = () => { cancelFrame(sample); curve = undefined; };
  const sample = ({ timestamp }: { timestamp: number }) => {
    if (!curve) return;
    const elapsed = Math.max(0, timestamp - started);
    const { value: next, done } = curve.next(elapsed);
    value = next;
    const interval = Math.min(elapsed, 2);
    velocity = done || !interval ? 0 : (next - curve.next(elapsed - interval).value) * 1000 / interval;
    if (done) stop();
    change(value);
  };
  return {
    get: () => value,
    stop,
    to(next: number, config: Spring, immediate?: boolean) {
      if (immediate || reducedMotion()) {
        stop();
        value = target = next;
        velocity = 0;
        change(value);
      } else if (target !== next) {
        target = next;
        started = performance.now();
        curve = spring({ keyframes: [value, target], velocity, restDelta: 0.01, ...config });
        frame.update(sample, true);
      }
    },
  };
}

// Two edges on separate springs: the leading edge is quicker than the trailing one,
// which produces a liquid stretch whose amount follows the travel speed.
function edgePair(onFrame: (left: number, right: number) => void) {
  const lead = springs.snappy, trail = { stiffness: 240, damping: 26 };
  const paint = () => { onFrame(left.get(), right.get()); frame.postRender(syncScenes); };
  const queue = () => frame.render(paint);
  const left = springChannel(queue), right = springChannel(queue);
  return {
    stop() { left.stop(); right.stop(); cancelFrame(paint); },
    to(a: number, b: number, immediate?: boolean) {
      const jump = immediate || reducedMotion();
      const forward = a + b >= left.get() + right.get();
      left.to(a, forward ? trail : lead, jump);
      right.to(b, forward ? lead : trail, jump);
      if (jump) { cancelFrame(paint); paint(); }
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
  const findItems = () => [...list.querySelectorAll<HTMLElement>(itemSelector)];
  let items = findItems();
  if (!items.length) throw new Error("glassTabs needs items");
  const removeListClasses = addClasses(list, tabsListClasses);
  const indicator = decorator(list, tabsIndicatorClasses);
  indicator.dataset.lgActiveIndicator = "";
  const echoNode = echo ? decorator(list, tabsEchoClasses) : null;
  const indicatorOptions = { geometry: "pill", elastic: true, dynamic: true, color, material } as const;
  const surface: Surface = mountGlass(indicator, { ...indicatorOptions, ...glass });
  const kind = items[0].getAttribute("role") === "radio" ? "radio" : items[0].localName === "a" ? "link" : "tab";
  const isSelected = (item: HTMLElement) => item.getAttribute("aria-selected") === "true" || item.getAttribute("aria-checked") === "true"
    || item.getAttribute("aria-pressed") === "true" || ["page", "location"].includes(item.getAttribute("aria-current") ?? "")
    || (!follow && item.matches(".is-selected"));
  const valid = (item?: HTMLElement) => Boolean(item && !item.matches(":disabled,[aria-disabled=true],[data-disabled],[hidden]"));
  const findSelected = () => items.findIndex((item) => valid(item) && isSelected(item));
  let rects: Rect[] = [], current = selected ?? findSelected(), hovered = -1;
  let abortDrag: () => void = () => undefined;
  let echoOpacity = 0, vertical = false;
  const cleanup: (() => void)[] = [];

  // Read layout on mount and layout changes, outside the animation loop.
  function measure() {
    rects = items.map((item) => ({ left: item.offsetLeft, width: item.offsetWidth, top: item.offsetTop, height: item.offsetHeight }));
    // A stacked list (or one that wraps to a column at a breakpoint) moves the indicator along y.
    vertical = rects.length > 1 && rects[1].top >= rects[0].top + rects[0].height / 2;
    list.toggleAttribute("data-lg-vertical", vertical);
  }
  const start = (r: Rect) => (vertical ? r.top : r.left), size = (r: Rect) => (vertical ? r.height : r.width);
  const place = (node: HTMLElement, from: number, to: number, rect?: Rect) => {
    if (!rect) return;
    const length = Math.max(1, to - from).toFixed(2) + "px";
    node.style.width = vertical ? rect.width + "px" : length;
    node.style.height = vertical ? length : rect.height + "px";
    const x = vertical ? rect.left + "px" : from.toFixed(2) + "px", y = vertical ? from.toFixed(2) + "px" : rect.top + "px";
    // The echo moves by translate, since moving it by layout on hover counts as layout shift. The indicator moves by
    // layout, since browsers round a translated element apart from the list at fractional scales.
    if (node === echoNode) node.style.translate = x + " " + y;
    else Object.assign(node.style, { left: x, top: y });
  };
  let indicatorRect: Rect | undefined;
  const active = edgePair((left, right) => { indicatorRect = rects[current]; place(indicator, left, right, rects[current]); });
  const shadow = echoNode ? edgePair((left, right) => place(echoNode, left, right, rects[Math.max(0, hovered)] ?? rects[current])) : null;
  const opacity = springChannel((value) => {
    echoOpacity = value;
    if (echoNode) echoNode.style.opacity = Math.max(0, value).toFixed(3);
  });
  const fadeTo = (value: number) => { if (echoNode) opacity.to(value, springs.smooth); };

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
    if (!valid(items[index])) index = follow ? -1 : items.findIndex(valid);
    const changed = index !== current;
    current = index;
    semantics();
    const r = rects[current];
    indicator.hidden = !r;
    if (r) active.to(start(r), start(r) + size(r), immediate);
    // If the echo sits on the newly selected item the indicator arrives under it while it fades.
    fadeTo(hovered >= 0 && hovered !== current ? echoStrength : 0);
    if (focus) items[current]?.focus();
    if (changed && r) onChange?.(current, items[current]);
  }
  function hover(index: number, force = false) {
    if (!echoNode || !shadow || (index === hovered && !force)) return;
    const wasHidden = echoOpacity < 0.02;
    hovered = index;
    const from = rects[current];
    if (!from) { fadeTo(0); return; }
    if (wasHidden) shadow.to(start(from), start(from) + size(from), true); // born at the indicator
    const target = rects[index >= 0 ? index : current];
    shadow.to(start(target), start(target) + size(target));
    fadeTo(index >= 0 && index !== current ? echoStrength : 0);
  }

  function updateLayout() {
    measure();
    select(current, { immediate: true });
    hover(hovered, true);
  }
  updateLayout();
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  cleanup.push(listen(motionPreference, "change", updateLayout));
  const resize = new ResizeObserver(() => { abortDrag(); updateLayout(); });
  resize.observe(list);
  for (const item of items) resize.observe(item);
  const watch = new MutationObserver((records) => {
    const directionChanged = records.some(({ attributeName }) => attributeName === "dir");
    if (directionChanged) {
      abortDrag();
      updateLayout();
    }
    if (records.some(({ type }) => type === "childList")) {
      const next = findItems();
      if (next.length !== items.length || next.some((item, index) => item !== items[index])) {
        abortDrag();
        const chosen = items[current], echoItem = items[hovered];
        for (const item of items) if (!next.includes(item)) resize.unobserve(item);
        for (const item of next) if (!items.includes(item)) resize.observe(item);
        items = next;
        current = items.indexOf(chosen);
        hovered = items.indexOf(echoItem);
        updateLayout();
      }
    }
    const index = follow ? findSelected() : valid(items[current]) ? current : items.findIndex(valid);
    if (index !== current) {
      abortDrag();
      select(index);
    }
  });
  watch.observe(list, { subtree: true, childList: true, attributes: true,
    attributeFilter: ["aria-selected", "aria-checked", "aria-pressed", "aria-current", "disabled", "aria-disabled", "data-disabled", "hidden", "dir"] });
  // Inherited direction can reorder items without resizing the list or any item.
  for (let ancestor = list.parentElement; ancestor; ancestor = ancestor.parentElement) {
    watch.observe(ancestor, { attributeFilter: ["dir"] });
  }
  cleanup.push(() => { resize.disconnect(); watch.disconnect(); });
  const indexAt = (target: EventTarget | null) => target instanceof Node ? items.findIndex((item) => item.contains(target)) : -1;
  function choose(index: number) {
    if (index === current || !valid(items[index])) return;
    if (follow || kind === "link") items[index].click();
    else select(index, { focus: true });
  }
  if (draggable) {
    type Gesture = { id: number; item: HTMLElement; origin: number; scroll: number; nearest?: number };
    let drag: Gesture | undefined, releaseClick: Gesture | undefined;
    const cursor = (event: PointerEvent) => vertical ? event.clientY : event.clientX;
    const scroll = () => vertical ? list.scrollTop : list.scrollLeft;
    function reset() {
      const rect = rects[current];
      if (rect) active.to(start(rect), start(rect) + size(rect));
    }
    abortDrag = () => {
      if (!drag) return;
      const gesture = drag;
      drag = undefined;
      if (gesture.nearest !== undefined) releaseClick = gesture;
      if (gesture.item.hasPointerCapture(gesture.id)) gesture.item.releasePointerCapture(gesture.id);
      reset();
    };
    const cancel = (event: PointerEvent) => { if (event.pointerId === drag?.id) abortDrag(); };
    cleanup.push(
      listen<PointerEvent>(list, "pointerdown", (event) => {
        releaseClick = undefined;
        const item = items[current];
        if (drag || event.button !== 0 || !valid(item) || indexAt(event.target) !== current) return;
        drag = { id: event.pointerId, item, origin: cursor(event), scroll: scroll() };
      }),
      listen<PointerEvent>(list, "pointermove", (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = cursor(event) - drag.origin + scroll() - drag.scroll;
        if (drag.nearest === undefined) {
          if (Math.abs(dx) < 4) return;
          drag.item.setPointerCapture(drag.id);
          hover(-1);
        }
        const eligible = rects.filter((_, index) => valid(items[index]));
        const min = Math.min(...eligible.map(start));
        const max = Math.max(...eligible.map((rect) => start(rect) + size(rect)));
        const r = rects[current], length = size(r);
        const from = Math.max(min, Math.min(max - length, start(r) + dx));
        const center = from + length / 2;
        let distance = Infinity, nearest = current;
        rects.forEach((rect, index) => {
          const delta = Math.abs(center - start(rect) - size(rect) / 2);
          if (delta < distance && valid(items[index])) { distance = delta; nearest = index; }
        });
        drag.nearest = nearest;
        active.to(from, from + length);
      }),
      listen<PointerEvent>(window, "pointerup", (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const gesture = drag;
        drag = undefined;
        if (gesture.nearest === undefined) return;
        releaseClick = gesture;
        reset();
        choose(gesture.nearest);
      }),
      listen(window, "pointercancel", cancel),
      listen(list, "lostpointercapture", cancel),
      listen(window, "blur", abortDrag),
      listen(list, "dragstart", (event) => { if (indexAt(event.target) >= 0) event.preventDefault(); }),
      listen<PointerEvent>(list, "click", (event) => {
        if (!releaseClick || !event.isTrusted || !event.detail || !(event.target instanceof Node) ||
            !releaseClick.item.contains(event.target) ||
            (event.pointerId !== undefined && event.pointerId !== releaseClick.id)) return;
        releaseClick = undefined;
        event.preventDefault(); event.stopPropagation();
      }, true),
    );
  }
  if (!follow) cleanup.push(listen(list, "click", (event) => {
    const index = indexAt(event.target);
    if (valid(items[index])) { abortDrag(); select(index); }
  }));
  cleanup.push(listen<PointerEvent>(list, "pointerover", (event) => { if (event.pointerType !== "touch") hover(indexAt(event.target)); }));
  cleanup.push(listen<PointerEvent>(list, "pointerleave", (event) => { if (event.pointerType !== "touch") hover(-1); }));
  if (kind !== "link" && !follow) cleanup.push(listen<KeyboardEvent>(list, "keydown", (event) => {
    const rtl = getComputedStyle(list).direction === "rtl";
    const steps: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 };
    const eligible = [...items.keys()].filter((index) => valid(items[index]));
    if (!eligible.length) return;
    const position = eligible.indexOf(current);
    const increment = steps[event.key];
    const target = event.key === "Home" ? eligible[0] : event.key === "End" ? eligible.at(-1)
      : increment ? eligible[(position + increment + eligible.length) % eligible.length] : undefined;
    if (target === undefined) return;
    event.preventDefault();
    abortDrag();
    select(target, { focus: true });
  }));
  return {
    surface,
    get selected() { return current; },
    select: (index: number) => { abortDrag(); select(index); },
    update: (changes: GlassOptions, replace = false) => surface.update(
      replace ? { ...indicatorOptions, ...changes } : changes, { replace },
    ),
    state: () => ({ selected: current, hovered, echoOpacity, indicator: indicatorRect && { ...indicatorRect } }),
    destroy() {
      for (const stop of cleanup) stop();
      abortDrag(); active.stop(); shadow?.stop(); opacity.stop();
      surface.destroy();
      indicator.remove(); echoNode?.remove();
      removeListClasses();
      list.removeAttribute("data-lg-vertical");
    },
  };
}
