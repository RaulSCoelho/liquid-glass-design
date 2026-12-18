"use client";

import { GlassCard, GlassBadge } from "@/components/composites/glass-surfaces";
import { CardDescription, CardHeader, CardTitle } from "@/components/primitives/card";

export function CardDemo() {
  return (
    <GlassCard className="w-[62%]">
      <CardHeader>
        <CardTitle className="font-semibold">Recipe</CardTitle>
        <CardDescription className="leading-snug text-current">Resizes without regenerating maps (nine-slice).</CardDescription>
      </CardHeader>
    </GlassCard>
  );
}

export function PanelDemo() {
  return (
    <GlassCard presentation="panel" role="region" aria-labelledby="demo-panel-title" className="w-[66%]">
      <CardHeader>
        <CardTitle id="demo-panel-title" className="font-semibold">Frosted panel</CardTitle>
        <CardDescription className="leading-snug text-current">The frost material softens this plate behind the text.</CardDescription>
      </CardHeader>
    </GlassCard>
  );
}

const badges = [
  { color: "success", label: "Passing" },
  { color: "warning", label: "Pending" },
  { color: "danger", label: "Failed" },
] as const;

export function BadgeDemo() {
  return (
    <div className="flex gap-2.5">
      {badges.map(({ color, label }) => (
        <GlassBadge key={color} tone={color}>
          {label}
        </GlassBadge>
      ))}
    </div>
  );
}
