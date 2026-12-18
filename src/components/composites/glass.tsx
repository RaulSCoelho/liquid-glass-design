"use client";

// shadcn/ui components decorated with the skill's glass. The library keeps state, ARIA, keyboard and
// focus; the engine only mounts glass on the part that shows it (a thumb, the active tab, the surface).

import type { ComponentProps, Ref } from "react";
import { Slider } from "@/components/primitives/slider";
import { Switch } from "@/components/primitives/switch";
import { TabsList, TabsTrigger } from "@/components/primitives/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/primitives/toggle-group";
import { useGlass, useGlassOptions } from "@/hooks/use-glass";
import { sliderThumbs, switchThumb } from "./glass-controls";
import { plateOf, type GlassOptions } from "@/lib/glass";
import { cn } from "@/lib/utils";

type WithGlass = { glass?: GlassOptions };

/**
 * The shared enter/exit keyframes animate opacity, scale and filter. Chromium treats an element whose keyframes
 * list opacity as a Backdrop Root (even at a constant 1 under opacity: 1 !important), so the glass child refracts
 * nothing; filter: blur(0) does the same (hence filter-none!), and a scale below 1 cuts and mirrors the backdrop. Glass popups slide in on translate only
 * (lg-popup-enter in glass.css) and leave at once.
 */
export const glassPopup = "bg-transparent shadow-none ring-0 overflow-visible text-foreground not-has-[>.lg-layer]:bg-popover filter-none! data-open:[animation-name:lg-popup-enter]! data-[state=delayed-open]:[animation-name:lg-popup-enter]! data-closed:animate-none! motion-reduce:animate-none!";

export function useFrostPopup<T extends HTMLElement>(radius: number, elastic?: boolean) {
  return useGlass<T>((popup, g) => g.mountGlass(popup, { geometry: { type: "rounded", radius }, material: "frost", elastic }));
}

/** Switch: Base UI owns the checked state; the thumb is glass with spring travel, press, stretch and drag. */
export function GlassSwitch({ glass, className, ref: outer, ...props }: ComponentProps<typeof Switch> & WithGlass) {
  const ref = useGlassOptions<HTMLElement>(switchThumb, () => glass ?? {}, outer);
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

/** Slider: Base UI places the thumbs; each thumb is a clear glass circle, centred on the track ends and larger than the track, whose rim bends the track; it grows on press and stretches with speed. */
export function GlassSlider({ glass, className, ref: outer, ...props }: ComponentProps<typeof Slider> & WithGlass) {
  const ref = useGlassOptions<HTMLDivElement>(sliderThumbs, () => glass ?? {}, outer);
  return (
    <Slider
      ref={ref}
      thumbAlignment="center"
      className={cn(
        // The centred thumb overhangs the track ends by half its size: the margin keeps it off neighbouring content.
        "[&_[data-slot=slider-range]]:bg-ray data-horizontal:mx-3.5 data-vertical:my-3.5 data-horizontal:[&_[data-slot=slider-track]]:h-2 data-vertical:[&_[data-slot=slider-track]]:w-2",
        className,
      )}
      thumbClassName="size-7 border-0 bg-background ring-0 has-[>.lg-layer]:bg-transparent [&>.lg-layer]:shadow-[0_1px_3px_rgb(0_0_0/.25)] hover:ring-0 active:ring-0 focus-visible:ring-3"
      {...props}
    />
  );
}

/** Decorate native links while the router or the enclosing demo owns aria-current. */
export function useGlassNavigation(plate = false) {
  return useGlass<HTMLElement>((nav, glass) => glass.glassTabs(nav, {
    items: ":scope > a", follow: true, color: "primary", scene: plate ? plateOf(nav) : undefined,
  }));
}

function useGlassSelection(items: string, options?: GlassOptions, ref?: Ref<HTMLDivElement>) {
  return useGlassOptions<HTMLDivElement>((host, engine, initial) => {
    const controller = engine.glassTabs(host, { follow: true, items, ...initial });
    return { destroy: controller.destroy, update: (next) => controller.update(next, true) };
  }, (host) => ({ color: "primary", scene: plateOf(host), ...options }), ref);
}

/** Tabs list: Base UI selects; glassTabs follows the selection (Active Indicator, Hover Echo, drag). */
export function GlassTabsList({ glass, className, ref: outer, ...props }: ComponentProps<typeof TabsList> & WithGlass) {
  const ref = useGlassSelection(':scope > [role="tab"]', glass, outer);
  return <TabsList ref={ref} className={cn("rounded-full p-1 group-data-horizontal/tabs:h-11", className)} {...props} />;
}

export function GlassTabsTrigger({ className, ...props }: ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        "rounded-full px-4 text-foreground dark:text-foreground data-active:bg-transparent data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

/** Segmented control and toolbars: a single-choice ToggleGroup; glassTabs follows aria-pressed. */
export function GlassToggleGroup({ glass, className, ref: outer, ...props }: ComponentProps<typeof ToggleGroup> & WithGlass) {
  const ref = useGlassSelection(':scope > [data-slot="toggle-group-item"]', glass, outer);
  return <ToggleGroup ref={ref} className={cn("rounded-full p-1", className)} {...props} />;
}

export function GlassToggleGroupItem({ className, ...props }: ComponentProps<typeof ToggleGroupItem>) {
  return <ToggleGroupItem className={cn("rounded-full px-3.5 hover:bg-transparent aria-pressed:bg-transparent data-pressed:bg-transparent", className)} {...props} />;
}
