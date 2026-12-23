import { afterEach, expect, it, vi } from "vitest";
import { glassDraggable } from "./components";

afterEach(() => vi.unstubAllGlobals());

/** Drags a 100px host right at 1000 px/s inside an area with `room` px free, releases it and runs until it rests. */
function fling(room: number) {
  let now = 0, id = 0;
  const frames = new Map<number, (now: number) => void>();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (run: (now: number) => void) => { frames.set(++id, run); return id; });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
  vi.stubGlobal("HTMLElement", class {});
  const rect = (left: number, width: number) => ({ left, top: 0, width, height: 100 });
  const area = { getBoundingClientRect: () => rect(0, 100 + room) } as Element;
  const host = Object.assign(new EventTarget(), { offsetWidth: 100, offsetHeight: 100, hasPointerCapture: () => false,
    style: { translate: "", scale: "", removeProperty() {} },
    getBoundingClientRect: () => rect(parseFloat(host.style.translate) || 0, 100) }) as unknown as HTMLElement;
  const drag = glassDraggable(host, { glass: false, bounds: area });
  const send = (type: string, clientX: number) => {
    const event = Object.assign(new Event(type), { pointerId: 1, button: 0, clientX, clientY: 50 });
    Object.defineProperty(event, "timeStamp", { value: now });
    host.dispatchEvent(event);
  };
  send("pointerdown", 50);
  for (let i = 1; i <= 6; i++) { now += 10; send("pointermove", 50 + i * 10); }
  send("pointerup", 110);
  const released = drag.position().x;
  let furthest = released;
  for (let i = 0; i < 180; i++) {
    now += 1000 / 60;
    const due = [...frames.values()];
    frames.clear();
    for (const run of due) run(now);
    furthest = Math.max(furthest, drag.position().x);
  }
  const rest = drag.position().x;
  drag.destroy();
  return { released, furthest, rest };
}

it("a released drag glides on with its velocity", () => {
  const { released, rest } = fling(1000);
  expect(released).toBe(60);
  expect(rest).toBeGreaterThan(released + 100);
});

it("a glide that meets the bounds carries its velocity past them and springs back", () => {
  const { released, furthest, rest } = fling(65);
  // The first glide frame crosses the bound; without its velocity the spring would only return from there.
  expect(furthest).toBeGreaterThan(released + 1000 / 60);
  expect(rest).toBeCloseTo(65, 1);
});
