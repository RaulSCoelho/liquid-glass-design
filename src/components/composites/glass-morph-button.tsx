"use client";

import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { frame, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useGlass } from "@/hooks/use-glass";
import { plateOf, syncMountedGlassScenes, type Surface } from "@/lib/glass";
import { cn } from "@/lib/utils";

type Size = { width: number; height: number; borderRadius: number };

export function GlassMorphButton({ initialSize, expandedSize, label, children }: {
  initialSize: Size;
  expandedSize: Size;
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>();
  const readOpen = useCallback((details: HTMLDetailsElement | null) => {
    if (details) setOpen(details.open);
  }, []);
  const reduced = useReducedMotion();
  const current = useRef<{ surface: Surface; radius: number }>(null);
  const ref = useGlass<HTMLElement>((host, engine) => {
    const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || initialSize.borderRadius;
    const surface = engine.mountGlass(host, {
      geometry: { type: "rounded", radius }, dynamic: true, elastic: true,
      color: "primary", tint: 0.85, ink: "theme", scene: plateOf(host),
    });
    current.current = { surface, radius };
    return { destroy() { current.current = null; surface.destroy(); } };
  });

  const align = useCallback((latest: { borderRadius?: unknown }) => {
    const radius = Math.round(parseFloat(String(latest.borderRadius)) * 4) / 4;
    frame.postRender(() => {
      const active = current.current;
      if (active && Number.isFinite(radius) && active.radius !== radius) {
        active.radius = radius;
        active.surface.update({ geometry: { type: "rounded", radius } });
      }
      syncMountedGlassScenes();
    });
  }, []);

  const dimensions = {
    "--morph-closed-width": `${initialSize.width}px`,
    "--morph-closed-height": `${initialSize.height}px`,
    "--morph-closed-radius": `${initialSize.borderRadius}px`,
    "--morph-open-width": `${expandedSize.width}px`,
    "--morph-open-height": `${expandedSize.height}px`,
    "--morph-open-radius": `${expandedSize.borderRadius}px`,
  } as CSSProperties;
  const target = open ? expandedSize : initialSize;

  return (
    // The user can change the native open attribute before React hydrates.
    <details
      suppressHydrationWarning
      ref={readOpen}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group/morph relative w-fit max-w-full"
      style={dimensions}
    >
      <m.summary
        ref={ref}
        aria-label={label}
        initial={false}
        animate={open === undefined ? undefined : { ...target, borderRadius: `${target.borderRadius}px` }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 285, damping: 29 }}
        onUpdate={align}
        className={cn(
          "relative block max-w-full cursor-pointer list-none overflow-hidden [&::-webkit-details-marker]:hidden",
          "w-(--morph-closed-width) h-(--morph-closed-height) rounded-(--morph-closed-radius)",
          "group-open/morph:w-(--morph-open-width) group-open/morph:h-(--morph-open-height) group-open/morph:rounded-(--morph-open-radius)",
          "not-has-[>.lg-layer]:bg-ray/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        )}
      >
        <span aria-hidden className="absolute inset-0 grid place-items-center text-lg font-semibold group-open/morph:hidden">+</span>
      </m.summary>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">{children}</div>
    </details>
  );
}
