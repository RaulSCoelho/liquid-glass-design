"use client";

import { useCurrentSection } from "@/hooks/use-current-section";
import { useGlassNavigation } from "@/components/composites/glass";

/** Sticky family index: a column on desktop and a scrollable row on mobile. */
export function FamilyIndex({ families }: { families: { id: string; name: string }[] }) {
  const ref = useGlassNavigation();
  const current = useCurrentSection(families, 0.4);
  return (
    <nav
      ref={ref}
      aria-label="Families"
      className="sticky top-24 flex flex-col self-start rounded-[22px] bg-muted p-1.5 max-nav:top-18 max-nav:z-10 max-nav:flex-row max-nav:overflow-x-auto max-nav:rounded-full max-nav:[scrollbar-width:none] not-has-[>[data-lg-active-indicator]]:[&>a[aria-current=location]]:bg-ray/85"
    >
      {families.map(({ id, name }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={id === current ? "location" : undefined}
          className="rounded-full px-4 py-2.5 text-[15px] font-medium whitespace-nowrap no-underline"
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
