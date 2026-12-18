"use client";

// shadcn/ui components decorated with the skill's glass. The library keeps state, ARIA, keyboard and
// focus; the engine only mounts glass on the part that shows it (a thumb, the active tab, the surface).

import { useEffect, useState, type ComponentProps, type CSSProperties, type Ref } from "react";
import { Slider } from "@/components/primitives/slider";
import { Switch } from "@/components/primitives/switch";
import { TabsList, TabsTrigger } from "@/components/primitives/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/primitives/toggle-group";
import { useGlass, useGlassOptions } from "@/hooks/use-glass";
import { sliderThumbs, switchThumb } from "./glass-controls";
import { loadGlass, plateOf, type Glass, type GlassOptions } from "@/lib/glass";
import { cn } from "@/lib/utils";

type WithGlass = { glass?: GlassOptions };

/**
 * The shared enter/exit keyframes animate opacity, scale and filter. Chromium treats an element whose keyframes
 * list opacity as a Backdrop Root (even at a constant 1 under opacity: 1 !important), so the glass child refracts
 * nothing; filter: blur(0) does the same (hence filter-none!), and a scale below 1 cuts and mirrors the backdrop. Glass
 * popups move on translate only (lg-popup-enter/exit) and lg-popup fades their children instead (glass.css).
 */
export const glassPopup = "lg-popup bg-transparent shadow-none ring-0 overflow-visible text-foreground not-has-[>.lg-layer]:bg-popover filter-none! data-open:[animation-name:lg-popup-enter]! data-[state=delayed-open]:[animation-name:lg-popup-enter]! data-closed:[animation-name:lg-popup-exit]! motion-reduce:animate-none!";

const frostPopup = (radius: number): GlassOptions => ({ geometry: { type: "rounded", radius }, material: "frost", elastic: true });
const warmed = new Set<number>();

/**
 * Popups mount only while open, so a first open would show the fallback until its maps exist. Elastic popups of one
 * radius share a nine-slice map at any size large enough for it: a hidden surface per radius generates and keeps it
 * from page load, so the popup opens refracting. Smaller popups (a one-line tooltip) still build their own map.
 */
function warmFrostPopup(g: Glass, radius: number) {
  if (warmed.has(radius)) return;
  warmed.add(radius);
  const host = document.createElement("span");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:0;top:0;width:96px;height:96px;border-radius:${radius}px;visibility:hidden;pointer-events:none`;
  document.body.append(host);
  g.mountGlass(host, frostPopup(radius));
}

export function useFrostPopup<T extends HTMLElement>(radius: number) {
  useEffect(() => {
    loadGlass().then((g) => warmFrostPopup(g, radius), () => {});
  }, [radius]);
  return useGlass<T>((popup, g) => g.mountGlass(popup, frostPopup(radius)));
}

/** Switch: Base UI owns the checked state; the thumb is glass with spring travel, press, stretch and drag. */
export function GlassSwitch({ glass, className, ref: outer, ...props }: ComponentProps<typeof Switch> & WithGlass) {
  const ref = useGlassOptions<HTMLElement>(switchThumb, () => glass ?? {}, outer);
  return (
    <Switch
      ref={ref}
      size="lg"
      // The track colour and the thumb position are driven per frame (switchThumb): no CSS transitions. Until the engine
      // mounts, the checked track shows the same ray colour instead of shadcn's ink primary.
      className={cn("touch-pan-y transition-none data-checked:bg-ray", className)}
      thumbClassName="bg-transparent shadow-[0_1px_3px_rgb(0_0_0/.25)] transition-none dark:data-checked:bg-transparent dark:data-unchecked:bg-transparent"
      {...props}
    />
  );
}

/**
 * Slider: Base UI places the thumbs; each thumb is a clear glass circle larger than the track, whose rim bends the track;
 * it grows on press and stretches with speed. Edge-aligned thumbs stay inside the control, as thick as the thumb, and the track is inset 9px
 * (about a third of the thumb), so the thumb passes its ends by that much. The fill is linear along the track and reaches
 * its end at the maximum; Base UI's edge-aligned indicator stops at the thumb centre, so its extent comes from the value.
 */
export function GlassSlider({ glass, className, style, ref: outer, onValueChange, ...props }: ComponentProps<typeof Slider> & WithGlass) {
  const ref = useGlassOptions<HTMLDivElement>(sliderThumbs, () => glass ?? {}, outer);
  const min = props.min ?? 0, max = props.max ?? 100;
  const [own, setOwn] = useState(props.defaultValue ?? min);
  const values = [props.value ?? own].flat();
  const percent = (value: number) => `${(100 * (value - min)) / (max - min || 1)}%`;
  const fill = { "--lg-fill-start": values.length > 1 ? percent(values[0]) : "0%", "--lg-fill-end": percent(values[values.length - 1]) };
  return (
    <Slider
      ref={ref}
      style={{ ...style, ...fill } as CSSProperties}
      onValueChange={(value, details) => { setOwn(value); onValueChange?.(value, details); }}
      className={cn(
        // The control is as thick as the thumb, so the thumb never leaves the component's box.
        "[&_[data-slot=slider-range]]:bg-ray [&_[data-slot=slider-range]]:visible! data-horizontal:*:h-7 data-vertical:*:w-7",
        "data-horizontal:[&_[data-slot=slider-track]]:mx-[9px] data-horizontal:[&_[data-slot=slider-track]]:h-2 data-vertical:[&_[data-slot=slider-track]]:my-[9px] data-vertical:[&_[data-slot=slider-track]]:w-2",
        "data-horizontal:[&_[data-slot=slider-range]]:[inset-inline-start:var(--lg-fill-start)]! data-horizontal:[&_[data-slot=slider-range]]:w-[calc(var(--lg-fill-end)_-_var(--lg-fill-start))]!",
        "data-vertical:[&_[data-slot=slider-range]]:bottom-(--lg-fill-start)! data-vertical:[&_[data-slot=slider-range]]:h-[calc(var(--lg-fill-end)_-_var(--lg-fill-start))]!",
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
