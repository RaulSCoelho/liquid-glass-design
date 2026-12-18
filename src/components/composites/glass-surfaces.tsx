"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { Badge } from "@/components/primitives/badge";
import { Card } from "@/components/primitives/card";
import { InputGroup } from "@/components/primitives/input-group";
import { useGlassSurface } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";
import { cn } from "@/lib/utils";

const frost = "bg-transparent not-has-[>.lg-layer]:bg-case";
const cardStyles = cva(`gap-1 overflow-visible shadow-none ring-0 ${frost}`, {
  variants: {
    presentation: {
      card: "rounded-[19px]",
      panel: "rounded-[22px] [--card-spacing:--spacing(5)]",
    },
  },
});
const cardShape = { card: { type: "rounded", radius: 19 }, panel: { type: "rounded", radius: 22 } } as const;

export function GlassCard({ presentation = "card", className, ref, ...props }:
  ComponentProps<typeof Card> & VariantProps<typeof cardStyles>) {
  const shape = cardShape[presentation ?? "card"];
  const surface = useGlassSurface((host: HTMLDivElement) => ({
    material: "frost", geometry: shape, elastic: true, scene: plateOf(host),
  }), ref);
  return <Card ref={surface} className={cn(cardStyles({ presentation }), className)} {...props} />;
}

export function GlassBadge({ tone, className, children, ref, ...props }:
  ComponentProps<typeof Badge> & { tone: "success" | "warning" | "danger" }) {
  const danger = tone === "danger";
  const surface = useGlassSurface((host: HTMLSpanElement) => ({
    geometry: "pill",
    color: danger ? "color-mix(in srgb, var(--lg-color-danger) 80%, var(--ink))" : tone,
    tint: 0.9,
    ink: "theme",
    scene: plateOf(host),
  }), ref);
  return (
    <Badge {...props} ref={surface} className={cn(
      "h-auto overflow-visible px-3 py-1.5 text-[13px] font-semibold text-foreground",
      danger ? "data-[lg-color]:text-paper" : "data-[lg-color]:text-ink",
      frost,
      className,
    )}>
      <span>{children}</span>
    </Badge>
  );
}

const fieldStyles = cva(`h-auto border-0 py-1.5 dark:bg-transparent dark:not-has-[>.lg-layer]:bg-case ${frost}`, {
  variants: { shape: { rounded: "rounded-[14px] px-2", pill: "rounded-full pr-1.5 pl-2.5" } },
});
const fieldShape = { type: "rounded", radius: 14 } as const;

export function GlassInputGroup({ shape = "rounded", className, ref, ...props }:
  ComponentProps<typeof InputGroup> & VariantProps<typeof fieldStyles>) {
  const surface = useGlassSurface((host: HTMLDivElement) => ({
    geometry: shape === "pill" ? "pill" : fieldShape, material: "frost", elastic: true, scene: plateOf(host),
  }), ref);
  return <InputGroup ref={surface} className={cn(fieldStyles({ shape }), className)} {...props} />;
}

/** Mount the track outside the navigation's positioned indicator host. */
export function FrostTrack({ className, ref, ...props }: ComponentProps<"div">) {
  const surface = useGlassSurface((host: HTMLDivElement) => ({
    geometry: "pill", material: "frost", scene: plateOf(host),
  }), ref);
  return <div ref={surface} className={cn("w-fit rounded-full", frost, className)} {...props} />;
}
