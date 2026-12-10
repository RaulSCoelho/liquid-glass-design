"use client";

import { useRef, useState } from "react";
import { HouseIcon, SearchIcon, SettingsIcon } from "lucide-react";
import { useGlass } from "@/hooks/use-glass";
import { plateOf, type Glass } from "@/lib/glass";

export function LensDemo() {
  const ref = useGlass<HTMLDivElement>((lens, glass) =>
    glass.glassDraggable(lens, { geometry: "circle", material: "lens", bounds: lens.parentElement, scene: plateOf(lens) }),
  );
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label="Draggable lens (arrow keys move it)"
      className="absolute top-[22%] left-[34%] aspect-square w-[34%] cursor-grab touch-none rounded-full"
    />
  );
}

export function DraggableDemo() {
  const ref = useGlass<HTMLDivElement>((handle, glass) =>
    glass.glassDraggable(handle, { material: "frost", bounds: handle.parentElement, scene: plateOf(handle) }),
  );
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="button"
      aria-label="Drag me (arrow keys move it)"
      className="absolute top-[40%] left-[38%] cursor-grab touch-none rounded-full px-5 py-3 font-semibold"
    >
      Drag me
    </div>
  );
}

const closed = { width: 44, height: 44, radius: 22 };
const opened = { width: 240, height: 130, radius: 20 };

export function MorphDemo() {
  const [open, setOpen] = useState(false);
  const morph = useRef<ReturnType<Glass["glassMorph"]>>(null);
  const ref = useGlass<HTMLButtonElement>((button, glass) => {
    morph.current = glass.glassMorph(button, { color: "primary", tint: 0.85, ink: "theme", scene: plateOf(button) });
    return morph.current;
  });
  const toggle = () => {
    morph.current?.to(open ? closed : opened);
    setOpen(!open);
  };
  return (
    <div className="relative h-[130px] w-60">
      <button
        ref={ref}
        type="button"
        aria-expanded={open}
        aria-label={open ? undefined : "Expand panel"}
        onClick={toggle}
        className="absolute top-0 left-0 size-11 cursor-pointer overflow-hidden rounded-[22px] p-0 text-lg font-semibold"
      >
        {/* Always an element: a lone text child makes React reset textContent, removing the engine's layers. */}
        {open ? <span className="block px-5 text-left text-[15px] leading-snug">Expanded panel. Click to close.</span> : <span className="absolute top-0 left-0 grid size-11 place-items-center">+</span>}
      </button>
    </div>
  );
}

export function FusionDemo() {
  const ref = useGlass<HTMLDivElement>((row, glass) => {
    const group = glass.glassGroup(row, { members: ":scope > button", smoothness: 22, color: "primary", tint: 0.6, ink: "theme", scene: plateOf(row) });
    const drags = [...row.querySelectorAll(":scope > button")].map((button) =>
      glass.glassDraggable(button, { glass: false, bounds: row, onMove: group.refresh }),
    );
    return { destroy() { for (const drag of drags) drag.destroy(); group.destroy(); } };
  });
  return (
    <div ref={ref} className="relative h-36 w-72">
      {/* Touching at rest, so they start fused: drag one away and back to see the union stretch and snap. */}
      {["A", "B", "C"].map((name, i) => (
        <button
          key={name}
          type="button"
          aria-label={`Bubble ${name} (drag it away from the others, or use the arrow keys)`}
          style={{ left: `${5.2 + i * 3.6}rem` }}
          className="absolute top-11 size-[3.4rem] cursor-grab touch-none rounded-full font-semibold"
        >
          {name}
        </button>
      ))}
      <p className="absolute inset-x-0 bottom-0 text-center font-mono text-xs text-muted-foreground">Drag a bubble apart</p>
    </div>
  );
}

const dock = [
  { label: "Home", Icon: HouseIcon },
  { label: "Search", Icon: SearchIcon },
  { label: "Settings", Icon: SettingsIcon },
];

export function DockDemo() {
  const ref = useGlass<HTMLElement>((nav, glass) =>
    glass.glassGroup(nav, { members: ":scope > button", smoothness: 14, scene: plateOf(nav) }),
  );
  return (
    <nav ref={ref} aria-label="Dock" className="flex gap-2.5 p-2.5">
      {dock.map(({ label, Icon }) => (
        <button key={label} type="button" aria-label={label} className="grid size-13 cursor-pointer place-items-center rounded-2xl text-ink">
          <Icon aria-hidden="true" className="size-5.5" strokeWidth={1.8} />
        </button>
      ))}
    </nav>
  );
}

// The skill's own custom shape: an irregular outline with an evenodd hole.
const d =
  "M .04 .15 Q .05 0 .48 .08 L .9 .02 Q 1 0 .97 .42 L .78 .57 L .94 .84 Q .91 1 .55 .97 L .15 .93 Q 0 .89 .08 .58 Z M .36 .42 A .12 .15 0 1 0 .6 .42 A .12 .15 0 1 0 .36 .42 Z";

export function CustomShapeDemo() {
  const ref = useGlass<HTMLDivElement>((el, glass) =>
    glass.mountGlass(el, { geometry: { type: "path", fillRule: "evenodd", d }, scene: plateOf(el) }),
  );
  return <div ref={ref} role="img" aria-label="Glass in an irregular shape with a hole" className="aspect-[3/2] w-[46%]" />;
}
