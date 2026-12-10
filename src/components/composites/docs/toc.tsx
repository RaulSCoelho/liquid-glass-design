"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/primitives/collapsible";
import { cn } from "@/lib/utils";

export type TocItem = { id: string; label: string };

/**
 * The section being read: the last heading above 30% of the viewport (the first one until any is).
 * A clicked link to a section wins until the reader scrolls by hand: short last sections never reach
 * the line, so the spy alone would highlight a neighbour of the one chosen.
 */
function useCurrentSection(toc: TocItem[]) {
  const [current, setCurrent] = useState<string | undefined>(toc[0]?.id);
  useEffect(() => {
    const headings = toc.map(({ id }) => document.getElementById(id)).filter((heading) => heading !== null);
    let frame = 0;
    let chosen: string | undefined;
    const spy = () => {
      frame = 0;
      if (chosen) return setCurrent(chosen);
      const line = innerHeight * 0.3;
      let id: string | undefined = headings[0]?.id;
      for (const heading of headings) if (heading.getBoundingClientRect().top <= line) id = heading.id;
      // At the bottom of the page the last sections never reach the line: the last one is being read.
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) id = headings.at(-1)?.id;
      setCurrent(id);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(spy);
    };
    const onClick = (event: MouseEvent) => {
      const id = (event.target as Element).closest?.("a[href^='#']")?.getAttribute("href")?.slice(1);
      if (id && headings.some((heading) => heading.id === id)) { chosen = id; setCurrent(id); }
    };
    const release = () => { chosen = undefined; };
    spy();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    addEventListener("click", onClick);
    for (const type of ["wheel", "touchstart", "keydown"]) addEventListener(type, release, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("click", onClick);
      for (const type of ["wheel", "touchstart", "keydown"]) removeEventListener(type, release);
    };
  }, [toc]);
  return current;
}

function TocLinks({ toc, current, onNavigate }: { toc: TocItem[]; current?: string; onNavigate?: () => void }) {
  return (
    <ul className="m-0 grid list-none gap-0.5 p-0">
      {toc.map(({ id, label }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            onClick={onNavigate}
            aria-current={id === current ? "location" : undefined}
            className="block rounded-r-lg border-l-2 border-transparent px-2.5 py-1.5 text-muted-foreground no-underline transition-colors hover:text-foreground aria-[current=location]:border-ray aria-[current=location]:text-foreground"
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * "On this page": a sticky column on wide screens; the list scrolls (with edge fades) when it is long.
 * From 80rem the floating bar no longer overlaps the side columns, so they stick 16 px from the top.
 */
export function TocColumn({ toc }: { toc: TocItem[] }) {
  const current = useCurrentSection(toc);
  const list = useRef<HTMLDivElement>(null);
  // Keep the current entry visible inside a long list, without moving the page.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!box || !link) return;
    const top = link.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + link.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: top - box.clientHeight / 2, behavior: "smooth" });
    }
  }, [current]);
  return (
    <nav aria-label="On this page" className="sticky top-20 flex max-h-[calc(100svh-6rem)] flex-col pt-2 min-[80rem]:top-4 min-[80rem]:max-h-[calc(100svh-2rem)] self-start text-sm max-[1100px]:hidden">
      <h2 className="mb-2 px-2.5 text-xs font-medium text-muted-foreground">On this page</h2>
      <div ref={list} className="scroll-fade-y min-h-0">
        <TocLinks toc={toc} current={current} />
      </div>
    </nav>
  );
}

/** Below 1100 px the column is hidden: the same links fold into a disclosure at the top of the article. */
export function TocDisclosure({ toc, className }: { toc: TocItem[]; className?: string }) {
  const current = useCurrentSection(toc);
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn("mb-8 rounded-xl border bg-case text-sm min-[1100px]:hidden", className)}>
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-3 font-medium">
        On this page
        <ChevronDownIcon aria-hidden="true" className="size-4 transition-transform group-data-[panel-open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-1.5 pb-2">
        <nav aria-label="On this page">
          <TocLinks toc={toc} current={current} onNavigate={() => setOpen(false)} />
        </nav>
      </CollapsibleContent>
    </Collapsible>
  );
}
