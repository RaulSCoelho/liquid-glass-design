"use client";

import { useLayoutEffect, useState } from "react";

/**
 * Keep a hash target selected until the page settles, then follow the reading position. The static HTML cannot know
 * the restored scroll position, so nothing is current until the client measures it, before its first paint.
 */
export function useCurrentSection(items: readonly { id: string }[], anchorLine: number) {
  const [current, setCurrent] = useState<string>();
  useLayoutEffect(() => {
    const sections = items.flatMap(({ id }) => {
      const node = document.getElementById(id);
      return node ? [node] : [];
    });
    let frame = 0;
    let navigating: HTMLElement | undefined;
    let pinnedAt: number | undefined;
    function update() {
      frame = 0;
      if (!sections.length) return;
      const y = scrollY, limit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      if (navigating) {
        const margin = parseFloat(getComputedStyle(navigating).scrollMarginTop) || 0;
        const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const target = Math.max(0, Math.min(limit, y + navigating.getBoundingClientRect().top - margin - padding));
        if (Math.abs(target - y) <= 2) { navigating = undefined; pinnedAt = y; }
        return;
      }
      if (pinnedAt !== undefined && Math.abs(pinnedAt - y) <= 2) return;
      pinnedAt = undefined;
      const anchor = innerHeight * anchorLine;
      const active = y >= limit - 2 ? sections.at(-1) : sections.findLast((section) => section.getBoundingClientRect().top <= anchor);
      setCurrent((active ?? sections[0]).id);
    }
    const queue = () => { frame ||= requestAnimationFrame(update); };
    const choose = () => {
      navigating = sections.find(({ id }) => location.hash === `#${id}`);
      pinnedAt = undefined;
      if (navigating) setCurrent(navigating.id);
      update();
    };
    const release = () => { navigating = undefined; pinnedAt = undefined; };
    const finish = () => { if (navigating) { release(); queue(); } };
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    addEventListener("scroll", queue, options);
    addEventListener("scrollend", finish, options);
    addEventListener("resize", queue, options);
    addEventListener("hashchange", choose, options);
    addEventListener("wheel", release, options);
    addEventListener("touchmove", release, options);
    addEventListener("keydown", (event) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) release();
    }, options);
    choose();
    return () => { controller.abort(); cancelAnimationFrame(frame); };
  }, [items, anchorLine]);
  return current;
}
