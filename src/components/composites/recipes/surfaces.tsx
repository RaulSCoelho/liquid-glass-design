"use client";

import { Badge } from "@/components/primitives/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/primitives/card";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";

// The glass is the surface: the Card's own fill, ring and shadow step aside; overflow stays visible for the elastic stretch.
const glassCard = "gap-1 overflow-visible bg-transparent shadow-none ring-0";

export function CardDemo() {
  const ref = useGlass<HTMLDivElement>((card, glass) =>
    glass.mountGlass(card, { geometry: { type: "rounded", radius: 19 }, material: "frost", elastic: true, scene: plateOf(card) }),
  );
  return (
    <Card ref={ref} className={`${glassCard} w-[62%] rounded-[19px]`}>
      <CardHeader>
        <CardTitle className="font-semibold">Recipe</CardTitle>
        <CardDescription className="leading-snug text-current">Resizes without regenerating maps (nine-slice).</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function PanelDemo() {
  const ref = useGlass<HTMLDivElement>((panel, glass) =>
    glass.mountGlass(panel, { geometry: { type: "rounded", radius: 22 }, material: "frost", elastic: true, scene: plateOf(panel) }),
  );
  return (
    <Card ref={ref} role="region" aria-labelledby="demo-panel-title" className={`${glassCard} w-[66%] rounded-[22px] [--card-spacing:--spacing(5)]`}>
      <CardHeader>
        <CardTitle id="demo-panel-title" className="font-semibold">Frosted panel</CardTitle>
        <CardDescription className="leading-snug text-current">Denser text gets the frost material, so it reads over any backdrop.</CardDescription>
      </CardHeader>
    </Card>
  );
}

const badges = [
  { color: "success", label: "Passing" },
  { color: "warning", label: "Pending" },
  { color: "danger", label: "Failed" },
];

export function BadgeDemo() {
  const ref = useGlass<HTMLDivElement>((row, glass) => {
    const made = [...row.querySelectorAll<HTMLElement>("[data-color]")].map((badge) =>
      glass.mountGlass(badge, { geometry: "pill", color: badge.dataset.color, tint: 0.7, scene: plateOf(badge) }),
    );
    return { destroy() { for (const surface of made) surface.destroy(); } };
  });
  return (
    <div ref={ref} className="flex gap-2.5">
      {badges.map(({ color, label }) => (
        <Badge key={color} data-color={color} className="h-auto overflow-visible bg-transparent px-3 py-1.5 text-[13px] font-semibold text-inherit">
          {label}
        </Badge>
      ))}
    </div>
  );
}
