"use client";

import { useGlass } from "@/hooks/use-glass";

/** Sticky family index: a column on desktop, a sideways-scrolling row on mobile, with the Active Indicator. */
export function FamilyIndex({ families }: { families: { id: string; name: string }[] }) {
  const ref = useGlass<HTMLElement>((nav, glass) => {
    const tabs = glass.glassTabs(nav, { items: ":scope > a", color: "primary" });
    // Scroll spy: the current family is the last section whose top has passed 40% of the viewport.
    const sections = families.map(({ id }) => document.getElementById(id)).filter((section) => section !== null);
    let frame = 0;
    // After a click the chosen family stays until the reader scrolls on their own: a short last section
    // never reaches the line, and the smooth scroll would otherwise drag the indicator through the others.
    let chosen = false;
    const spy = () => {
      frame = 0;
      if (chosen) return;
      const line = innerHeight * 0.4;
      let index = 0;
      sections.forEach((section, i) => {
        if (section.getBoundingClientRect().top <= line) index = i;
      });
      tabs.select(index);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(spy);
    };
    const release = () => {
      chosen = false;
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest("a")) chosen = true;
    };
    nav.addEventListener("click", onClick);
    addEventListener("scroll", onScroll, { passive: true });
    for (const type of ["wheel", "touchstart", "keydown"]) addEventListener(type, release, { passive: true });
    spy();
    return {
      destroy: () => {
        cancelAnimationFrame(frame);
        nav.removeEventListener("click", onClick);
        removeEventListener("scroll", onScroll);
        for (const type of ["wheel", "touchstart", "keydown"]) removeEventListener(type, release);
        tabs.destroy();
      },
    };
  });
  return (
    <nav
      ref={ref}
      aria-label="Families"
      className="sticky top-24 flex flex-col self-start rounded-[22px] bg-muted p-1.5 max-nav:top-18 max-nav:z-10 max-nav:flex-row max-nav:overflow-x-auto max-nav:rounded-full max-nav:[scrollbar-width:none]"
    >
      {families.map(({ id, name }, i) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={i === 0 ? "page" : undefined}
          className="rounded-full px-4 py-2.5 text-[15px] font-medium whitespace-nowrap no-underline"
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
