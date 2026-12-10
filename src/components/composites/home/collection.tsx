"use client";

import Link from "next/link";
import { useState } from "react";
import { ShareIcon } from "lucide-react";
import { Label } from "@/components/primitives/label";
import { Tabs, TabsContent } from "@/components/primitives/tabs";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";
import { Case, Stage } from "../case";
import { GlassButton, GlassSwitch, GlassTabsList, GlassTabsTrigger } from "../glass";

// The brand pane (symbol body), normalised to the unit square for geometry type 'path'.
const pane = "M.21 0H.79C.94 0 1 .06 1 .3V.7C1 .94 .94 1 .79 1H.21C.06 1 0 .94 0 .7V.3C0 .06 .06 0 .21 0Z";

const drawers = [
  { id: "actions", label: "Actions", api: "glassButton", note: "pill geometry, press and stretch on a spring" },
  { id: "navigation", label: "Navigation", api: "glassTabs", note: "Active Indicator on the selection, Hover Echo on the target" },
  { id: "inputs", label: "Inputs", api: "Switch + mountGlass", note: "shadcn owns the state and the transition; the thumb is glass" },
  { id: "shape", label: "Shape", api: "Custom path", note: "any SVG path, sampled through its own distance field" },
] as const;

function Actions() {
  return (
    <div className="flex items-center gap-3.5">
      <GlassButton glass={{ color: "primary", tint: 0.85, ink: "theme" }} className="h-12 px-6 text-[15px] font-semibold">Continue</GlassButton>
      <GlassButton glass={{ geometry: "circle", material: "frost" }} aria-label="Share" className="size-13 [&_svg:not([class*='size-'])]:size-5.5">
        <ShareIcon strokeWidth={1.8} />
      </GlassButton>
    </div>
  );
}

function Navigation() {
  const [current, setCurrent] = useState(0);
  // A frosted track on a wrapper keeps unselected labels legible; the tabs keep their own host.
  const track = useGlass<HTMLDivElement>((host, g) => g.mountGlass(host, { geometry: "pill", material: "frost", scene: plateOf(host) }));
  const tabs = useGlass<HTMLElement>((host, g) =>
    g.glassTabs(host, { items: ":scope > a", color: "primary", scene: plateOf(host), onChange: setCurrent }),
  );
  return (
    <div ref={track} className="rounded-full">
      <nav ref={tabs} aria-label="Demo navigation" className="flex p-1.25 [&>a]:rounded-full [&>a]:px-4.5 [&>a]:py-2.5 [&>a]:text-[15px] [&>a]:font-medium [&>a]:text-ink [&>a]:no-underline">
        {["Library", "Radio", "Search"].map((label, i) => (
          // Demo links: the selection is the demonstration, so they do not navigate.
          <a key={label} href={`#${label.toLowerCase()}`} aria-current={i === current ? "page" : undefined} onClick={(e) => e.preventDefault()}>
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}

function Inputs() {
  return (
    <div className="flex items-center gap-3 rounded-full bg-case py-2.5 pr-5 pl-3">
      <GlassSwitch id="demo-refraction" defaultChecked />
      <Label htmlFor="demo-refraction" className="text-base font-medium">Refraction</Label>
    </div>
  );
}

function Shape() {
  const shape = useGlass<HTMLDivElement>((host, g) => g.mountGlass(host, { scene: plateOf(host), geometry: { type: "path", d: pane } }));
  return <div ref={shape} role="img" aria-label="Glass in the shape of the Liquid Glass Design pane" className="h-40.5 w-75 max-nav:h-30 max-nav:w-55" />;
}

const demos = [Actions, Navigation, Inputs, Shape];

/** Drawer tabs (shadcn Tabs) with one live case each. Base UI mounts only the open panel. */
export function Collection() {
  const [open, setOpen] = useState<string>(drawers[0].id);
  const drawer = drawers.find((d) => d.id === open) ?? drawers[0];
  return (
    <Tabs value={open} onValueChange={(value) => setOpen(String(value))} orientation="vertical" className="grid grid-cols-[220px_minmax(0,1fr)] gap-10 max-nav:grid-cols-1">
      <GlassTabsList
        aria-label="Component families"
        className="w-full self-start rounded-[22px] bg-muted p-1.5 max-nav:flex-row max-nav:overflow-x-auto max-nav:rounded-full max-nav:[scrollbar-width:none]"
      >
        {drawers.map((d) => (
          <GlassTabsTrigger key={d.id} value={d.id} className="h-11 justify-start px-4 text-[15px]">
            {d.label}
          </GlassTabsTrigger>
        ))}
      </GlassTabsList>
      {drawers.map((d, i) => {
        const Demo = demos[i];
        return (
          <TabsContent key={d.id} value={d.id}>
            <Case plate="target" className="aspect-video max-nav:aspect-4/3">
              <Stage>
                <Demo />
              </Stage>
            </Case>
          </TabsContent>
        );
      })}
      <p className="col-start-2 -mt-7 flex justify-between gap-6 text-sm text-muted-foreground max-nav:col-start-1">
        <span>
          <b className="font-semibold text-foreground">{drawer.api}</b> · {drawer.note}
        </span>
        <Link href={`/components/#${drawer.id === "shape" ? "motion-and-shape" : drawer.id}`}>Recipe</Link>
      </p>
    </Tabs>
  );
}
