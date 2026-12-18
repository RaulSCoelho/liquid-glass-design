"use client";

import { useEffect, useRef } from "react";
import { ChevronDownIcon } from "lucide-react";
import { useCurrentSection } from "@/hooks/use-current-section";
import { cn } from "@/lib/utils";

export type TocItem = { id: string; label: string };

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
  const current = useCurrentSection(toc, 0.3);
  const list = useRef<HTMLDivElement>(null);
  // Keep the current entry visible inside a long list, without moving the page.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!box || !link) return;
    const top = link.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + link.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: top - box.clientHeight / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [current]);
  return (
    <nav aria-label="On this page" className="sticky top-20 flex max-h-[calc(100svh-6rem)] flex-col pt-2 min-[80rem]:top-4 min-[80rem]:max-h-[calc(100svh-2rem)] self-start text-sm max-[1100px]:hidden">
      <h2 className="mb-2 px-2.5 text-xs font-medium text-muted-foreground">On this page</h2>
      <div ref={list} className="lg-scroll-fade-y min-h-0">
        <TocLinks toc={toc} current={current} />
      </div>
    </nav>
  );
}

/** Below 1100 px the column is hidden: the same links fold into a disclosure at the top of the article. */
export function TocDisclosure({ toc, className }: { toc: TocItem[]; className?: string }) {
  const current = useCurrentSection(toc, 0.3);
  const disclosure = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={disclosure} suppressHydrationWarning className={cn("group mb-8 rounded-xl border bg-case text-sm min-[1100px]:hidden", className)}>
      <summary className="flex w-full cursor-pointer list-none items-center justify-between rounded-xl px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        On this page
        <ChevronDownIcon aria-hidden="true" className="size-4 motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <nav aria-label="On this page" className="px-1.5 pb-2">
        <TocLinks toc={toc} current={current} onNavigate={() => {
          if (disclosure.current) disclosure.current.open = false;
        }} />
      </nav>
    </details>
  );
}
