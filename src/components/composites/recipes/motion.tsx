"use client";

import { HouseIcon, SearchIcon, SettingsIcon } from "lucide-react";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";
import { GlassMorphButton } from "@/components/composites/glass-morph-button";

// A glass ball rather than a magnifier: zoom below 1 shows a wider field, and a concave dome rim pulls the
// backdrop from beyond the edge, so neighbouring bands curve into the lens.
const wideLens = { preset: "lens", zoom: 0.7, profile: "concave", bezel: 96, thickness: 48, index: 2, refraction: 1.5 } as const;

export function LensDemo() {
  const ref = useGlass<HTMLDivElement>((lens, glass) =>
    glass.glassDraggable(lens, { geometry: "circle", material: wideLens, bounds: lens.parentElement ?? undefined }),
  );
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="img"
      aria-label="Draggable lens (arrow keys move it)"
      className="absolute top-[22%] left-[34%] aspect-square w-[34%] cursor-grab touch-none rounded-full not-has-[>.lg-layer]:bg-case/75"
    />
  );
}

export function DraggableDemo() {
  const ref = useGlass<HTMLDivElement>((handle, glass) =>
    glass.glassDraggable(handle, { material: "frost", bounds: handle.parentElement ?? undefined }),
  );
  return (
    <div
      ref={ref}
      tabIndex={0}
      role="button"
      aria-label="Drag me (arrow keys move it)"
      className="absolute top-[40%] left-[38%] cursor-grab touch-none rounded-full not-has-[>.lg-layer]:bg-case/75 px-5 py-3 font-semibold"
    >
      Drag me
    </div>
  );
}

const closed = { width: 44, height: 44, borderRadius: 22 };
const opened = { width: 240, height: 130, borderRadius: 20 };

export function MorphDemo() {
  return (
    <div className="relative h-[130px] w-60 max-w-full">
      <GlassMorphButton initialSize={closed} expandedSize={opened} label="Morphing panel">
        <p className="grid h-full content-center px-5 text-[15px] leading-snug font-semibold">Expanded panel. Click to close.</p>
      </GlassMorphButton>
    </div>
  );
}

export function FusionDemo() {
  const ref = useGlass<HTMLDivElement>((row, glass) => {
    const group = glass.glassGroup(row, { members: ":scope > button", smoothness: 22, color: "primary", tint: 0.6, ink: "theme", scene: plateOf(row) });
    const drags = [...row.querySelectorAll<HTMLButtonElement>(":scope > button")].map((button) =>
      glass.glassDraggable(button, { glass: false, bounds: row, onMove: group.refreshNow }),
    );
    return { destroy() { for (const drag of drags) drag.destroy(); group.destroy(); } };
  });
  return (
    <div ref={ref} className="relative h-36 w-72 max-w-full not-has-[.lg-layer]:[&>button]:bg-case/75">
      {/* Touching at rest, so they start fused: drag one away and back to see the union stretch and snap. */}
      {["A", "B", "C"].map((name, i) => (
        <button
          key={name}
          type="button"
          aria-label={`Bubble ${name} (drag it away from the others, or use the arrow keys)`}
          style={{ left: `${29 + i * 20}%` }}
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
