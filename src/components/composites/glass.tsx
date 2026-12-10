"use client";

// shadcn/ui components decorated with the skill's glass. The library keeps state, ARIA, keyboard and
// focus; the engine only mounts glass on the part that shows it (a thumb, the active tab, the surface).

import { useCallback, type ComponentProps } from "react";
import { Button } from "@/components/primitives/button";
import { Slider } from "@/components/primitives/slider";
import { Switch } from "@/components/primitives/switch";
import { TabsList, TabsTrigger } from "@/components/primitives/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/primitives/toggle-group";
import { useGlass } from "@/hooks/use-glass";
import { sliderThumbs, switchThumb } from "./glass-controls";
import { plateOf, type GlassOptions } from "@/lib/glass";
import { cn } from "@/lib/utils";

type WithGlass = { glass?: GlassOptions };

/**
 * Classes for a shadcn popup whose surface is glass: no fill, ring or shadow, layers may overflow.
 * Opacity below 1 on a glass ancestor makes a Backdrop Root and the glass would vanish mid-fade,
 * so the enter/exit animation keeps its zoom and drops its fade.
 */
// The fade on close moves to the children (the glass layer and the content): opacity on the popup itself
// would make it a Backdrop Root and the glass would vanish for the whole animation.
export const glassPopup = "bg-transparent shadow-none ring-0 overflow-visible text-foreground [--tw-enter-opacity:1]! [--tw-exit-opacity:1]! *:transition-opacity *:duration-100 data-closed:*:opacity-0";

/**
 * A callback ref for a popup surface (mounted only while open): rounded frost glass.
 * Each open mounts a new surface, which starts in the blur fallback (or without glass while the engine
 * loads) and is promoted to optics a few frames later; that switch read as a flicker. The popup stays
 * hidden until the surface reports its final mode, at most 150 ms (a browser that keeps the fallback).
 */
export function useFrostPopup<T extends HTMLElement>(radius: number, elastic?: boolean) {
  const glass = useGlass<T>((popup, g) => g.mountGlass(popup, { geometry: { type: "rounded", radius }, material: "frost", ...(elastic && { elastic }) }));
  return useCallback((popup: T | null) => {
    if (!popup) return;
    const cleanup = glass(popup);
    // The zoom-in waits with it, so it plays once the popup shows.
    popup.style.visibility = "hidden";
    popup.style.animationPlayState = "paused";
    const reveal = () => { popup.style.visibility = popup.style.animationPlayState = ""; watch.disconnect(); clearTimeout(timer); };
    const watch = new MutationObserver(() => {
      const mode = popup.querySelector<HTMLElement>(":scope > .lg-layer")?.dataset.lgMode;
      if (mode && mode !== "blur") reveal();
    });
    watch.observe(popup, { subtree: true, attributes: true, attributeFilter: ["data-lg-mode"] });
    const timer = setTimeout(reveal, 150);
    return () => { reveal(); cleanup?.(); };
  }, [glass]);
}

/** Button: shadcn's ghost button as the host, with the engine's press and stretch. */
export function GlassButton({ glass, className, ref: outer, ...props }: ComponentProps<typeof Button> & WithGlass) {
  const glassRef = useGlass<HTMLButtonElement>((host, g) => g.glassButton(host, { scene: plateOf(host), ...glass }));
  // As a Base UI render target (render={<GlassButton />}) the trigger passes its own ref: keep both.
  const ref = useCallback(
    (host: HTMLButtonElement | null) => {
      const release = glassRef(host);
      if (typeof outer === "function") outer(host);
      else if (outer) outer.current = host;
      return () => {
        release?.();
        if (typeof outer === "function") outer(null);
        else if (outer) outer.current = null;
      };
    },
    [glassRef, outer],
  );
  return <Button ref={ref} variant="ghost" className={cn("rounded-full hover:bg-transparent aria-expanded:bg-transparent", className)} {...props} />;
}

/** Switch: Base UI owns the checked state; the thumb is glass with spring travel, press, stretch and drag. */
export function GlassSwitch({ glass, className, ...props }: ComponentProps<typeof Switch> & WithGlass) {
  const ref = useGlass<HTMLElement>((root, g) => switchThumb(root, g, glass));
  return (
    <Switch
      ref={ref}
      size="lg"
      // The track colour and the thumb position are driven per frame (switchThumb): no CSS transitions.
      className={cn("touch-pan-y transition-none", className)}
      thumbClassName="bg-transparent shadow-[0_1px_3px_rgb(0_0_0/.25)] transition-none dark:data-checked:bg-transparent dark:data-unchecked:bg-transparent"
      {...props}
    />
  );
}

/** Slider: Base UI places the thumbs; each thumb is glass that grows on press and stretches with speed. */
export function GlassSlider({ glass, className, ...props }: ComponentProps<typeof Slider> & WithGlass) {
  const ref = useGlass<HTMLElement>((root, g) => sliderThumbs(root, g, glass));
  return (
    <Slider
      ref={ref}
      // The clear thumb (26 px) shows what lies under it. The track is inset 7 px (both axes) so its ends hide under the
      // thumb at the minimum and maximum, and the range ends 6 px past the thumb's centre at every value:
      // thumb centre in track coordinates = 6 px + p × (track − 12 px), with p = --lg-p from sliderThumbs.
      className={cn(
        "[&_[data-slot=slider-range]]:bg-ray data-horizontal:[&_[data-slot=slider-track]]:h-1.5 data-horizontal:[&_[data-slot=slider-range]]:w-[calc(12px+var(--lg-p,0)*(100%-12px))]! data-horizontal:[&_[data-slot=slider-track]]:mx-[7px] data-vertical:[&_[data-slot=slider-track]]:w-1.5 data-vertical:[&_[data-slot=slider-track]]:my-[7px] data-vertical:[&_[data-slot=slider-range]]:h-[calc(12px+var(--lg-p,0)*(100%-12px))]!",
        className,
      )}
      thumbClassName="size-6.5 border-0 bg-transparent ring-0 [&>.lg-layer]:shadow-[0_1px_3px_rgb(0_0_0/.25)] hover:ring-0 active:ring-0 focus-visible:ring-3"
      {...props}
    />
  );
}

/** Tabs list: Base UI selects; glassTabs follows the selection (Active Indicator, Hover Echo, drag). */
export function GlassTabsList({ glass, className, ...props }: ComponentProps<typeof TabsList> & WithGlass) {
  const ref = useGlass<HTMLDivElement>((list, g) =>
    g.glassTabs(list, { follow: true, items: ':scope > [role="tab"]', color: "primary", scene: plateOf(list), ...glass }),
  );
  return <TabsList ref={ref} className={cn("rounded-full p-1 group-data-horizontal/tabs:h-11", className)} {...props} />;
}

export function GlassTabsTrigger({ className, ...props }: ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        "rounded-full px-4 data-active:bg-transparent data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

/** Segmented control and toolbars: a single-choice ToggleGroup; glassTabs follows aria-pressed. */
export function GlassToggleGroup({ glass, className, ...props }: ComponentProps<typeof ToggleGroup> & WithGlass) {
  const ref = useGlass<HTMLDivElement>((group, g) =>
    g.glassTabs(group, { follow: true, items: ':scope > [data-slot="toggle-group-item"]', color: "primary", scene: plateOf(group), ...glass }),
  );
  return <ToggleGroup ref={ref} className={cn("rounded-full p-1", className)} {...props} />;
}

export function GlassToggleGroupItem({ className, ...props }: ComponentProps<typeof ToggleGroupItem>) {
  return <ToggleGroupItem className={cn("rounded-full px-3.5 hover:bg-transparent aria-pressed:bg-transparent data-pressed:bg-transparent", className)} {...props} />;
}
