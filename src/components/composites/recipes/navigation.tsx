"use client";

import { useState } from "react";
import { glassPopup, useFrostPopup, useGlassNavigation, GlassTabsList, GlassTabsTrigger, GlassToggleGroup, GlassToggleGroupItem } from "@/components/composites/glass";
import { FrostTrack } from "@/components/composites/glass-surfaces";
import { buttonVariants } from "@/components/primitives/button";
import { Menubar, MenubarContent, MenubarGroup, MenubarItem, MenubarMenu, MenubarTrigger } from "@/components/primitives/menubar";
import { Tabs, TabsContent } from "@/components/primitives/tabs";
import { useGlass } from "@/hooks/use-glass";
import { plateOf } from "@/lib/glass";
import { cn } from "@/lib/utils";

const link = "cursor-pointer rounded-full px-4 py-2 text-sm font-medium text-foreground no-underline";

export function NavbarDemo() {
  const ref = useGlassNavigation(true);
  const [current, setCurrent] = useState("Library");
  return (
    <FrostTrack>
      {/* Demo links stay on this page. */}
      <nav ref={ref} aria-label="Demo navbar" className="flex p-1.5">
        {["Library", "Radio", "Search"].map((name) => (
          <a key={name} href={`#${name.toLowerCase()}`} aria-current={current === name ? "page" : undefined}
            className={link} onClick={(event) => { event.preventDefault(); setCurrent(name); }}>
            {name}
          </a>
        ))}
      </nav>
    </FrostTrack>
  );
}

const sections = ["Summary", "Details", "History"];

export function TabsDemo() {
  return (
    <Tabs defaultValue={sections[0]} className="items-center gap-3">
      <FrostTrack>
        <GlassTabsList aria-label="Sections" className="bg-transparent">
          {sections.map((name) => (
            <GlassTabsTrigger key={name} value={name}>{name}</GlassTabsTrigger>
          ))}
        </GlassTabsList>
      </FrostTrack>
      {sections.map((name) => (
        <TabsContent key={name} value={name} className="flex-none rounded-full bg-case px-4 py-1.5">
          {name} panel.
        </TabsContent>
      ))}
    </Tabs>
  );
}

const views = ["Day", "Week", "Month"];

export function SegmentedDemo() {
  const [view, setView] = useState(views[0]);
  return (
    <FrostTrack>
      <GlassToggleGroup
        aria-label="View"
        value={[view]}
        // A segmented control always keeps one choice: ignore the press that would clear it.
        onValueChange={(value: string[]) => { if (value[0]) setView(value[0]); }}
      >
        {views.map((name) => (
          <GlassToggleGroupItem key={name} value={name}>{name}</GlassToggleGroupItem>
        ))}
      </GlassToggleGroup>
    </FrostTrack>
  );
}

const places = ["Dashboard", "Reports", "Settings"];

export function SidebarDemo() {
  const [current, setCurrent] = useState(0);
  const ref = useGlass<HTMLElement>((sidebar, glass) =>
    glass.mountGlass(sidebar, { geometry: { type: "rounded", radius: 19 }, material: "frost", elastic: true, scene: plateOf(sidebar) }),
  );
  return (
    <aside ref={ref} aria-label="Demo sidebar" className="w-48 rounded-[19px] p-2">
      <nav className="grid gap-0.5">
        {places.map((name, i) => (
          <a
            key={name}
            href={`#${name.toLowerCase()}`}
            aria-current={i === current ? "page" : undefined}
            onClick={(event) => { event.preventDefault(); setCurrent(i); }}
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "justify-start rounded-xl px-3 aria-[current=page]:bg-ray/85 aria-[current=page]:text-ink")}
          >
            {name}
          </a>
        ))}
      </nav>
    </aside>
  );
}

const menus = { File: ["New", "Open", "Save"], Edit: ["Undo", "Redo"], View: ["Zoom in", "Zoom out"] };

export function MenubarDemo() {
  const bar = useGlass<HTMLDivElement>((menubar, glass) =>
    glass.mountGlass(menubar, { geometry: "pill", material: "frost", elastic: true, scene: plateOf(menubar) }),
  );
  // One callback ref serves every menu: only the open popup is mounted, in a portal without a plate.
  const popup = useFrostPopup<HTMLDivElement>(16);
  return (
    <Menubar ref={bar} aria-label="Application" className="h-auto rounded-full border-0 p-1.5">
      {Object.entries(menus).map(([name, items]) => (
        <MenubarMenu key={name}>
          <MenubarTrigger className="rounded-full px-4 py-2">{name}</MenubarTrigger>
          <MenubarContent ref={popup} className={cn(glassPopup, "rounded-2xl p-1.5")}>
            <MenubarGroup>
              {items.map((item) => (
                <MenubarItem key={item} className="rounded-[10px] px-3 py-2">{item}</MenubarItem>
              ))}
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
      ))}
    </Menubar>
  );
}
