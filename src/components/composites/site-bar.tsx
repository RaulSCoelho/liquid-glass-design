"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/primitives/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { useGlass } from "@/hooks/use-glass";
import type { Glass } from "@/lib/glass";
import { asset, currentPage, pages, repoUrl } from "@/lib/site";
import { GitHubIcon } from "./github-icon";
import { glassPopup, useFrostPopup } from "./glass";
import { ThemeToggle } from "./theme-toggle";

const iconButton = "rounded-full [&_svg:not([class*='size-'])]:size-[18px]";

/**
 * The floating frosted bar: logo, page links with Active Indicator and Hover Echo, theme, GitHub, menu.
 * w-max: a fixed box at left 50% would otherwise shrink to 50vw and let its content overflow the glass.
 */
export function SiteBar() {
  const index = currentPage(usePathname());
  const tabs = useRef<ReturnType<Glass["glassTabs"]>>(null);
  const bar = useGlass<HTMLElement>((host, glass) =>
    glass.mountGlass(host, { geometry: "pill", material: "frost" }),
  );
  const nav = useGlass<HTMLElement>((host, glass) => {
    tabs.current = glass.glassTabs(host, { items: ":scope > a", color: "primary" });
    return tabs.current;
  });
  const menu = useFrostPopup<HTMLDivElement>(22);
  // Client navigation keeps the bar mounted, so the indicator follows the route.
  useEffect(() => {
    if (index >= 0) tabs.current?.select(index);
  }, [index]);

  const links = pages.map(({ href, label }, i) => (
      <Link key={href} href={href} aria-current={i === index ? "page" : undefined}>
        {label}
      </Link>
    ));

  return (
    <>
      <header
        ref={bar}
        className="fixed top-4 left-1/2 z-20 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full py-1.5 pr-1.5 pl-4 max-nav:inset-x-3 max-nav:w-auto max-nav:max-w-none max-nav:translate-x-0 max-nav:justify-between"
      >
        <Link href="/" className="mr-2.5 shrink-0" aria-label="Liquid Glass Design, home">
          <Image unoptimized src={asset("/brand/horizontal-color.svg")} alt="" width={140} height={22} className="h-5.5 w-auto dark:hidden" priority />
          <Image unoptimized src={asset("/brand/horizontal-color-reversed.svg")} alt="" width={140} height={22} className="hidden h-5.5 w-auto dark:block" priority />
        </Link>
        <nav
          ref={nav}
          aria-label="Main"
          className="flex max-nav:hidden [&>a]:rounded-full [&>a]:px-3.5 [&>a]:py-2 [&>a]:text-sm [&>a]:font-medium [&>a]:whitespace-nowrap [&>a]:no-underline"
        >
          {links}
        </nav>
        <div className="ml-1 flex gap-0.5">
          <ThemeToggle className={iconButton} />
          <Button variant="ghost" size="icon-lg" className={iconButton} nativeButton={false} render={<a href={repoUrl} aria-label="GitHub repository" />}>
            <GitHubIcon />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-lg" className={`${iconButton} hidden max-nav:inline-flex`} aria-label="Menu" />}>
              <MenuIcon strokeWidth={1.8} />
            </DropdownMenuTrigger>
            <DropdownMenuContent ref={menu} align="end" sideOffset={12} className={`${glassPopup} w-[min(280px,calc(100vw-24px))] rounded-[22px] p-2`}>
              <DropdownMenuGroup>
                {pages.map(({ href, label }, i) => (
                  <DropdownMenuItem
                    key={href}
                    render={<Link href={href} aria-current={i === index ? "page" : undefined} />}
                    className="rounded-[14px] px-4 py-3 text-base font-medium aria-[current=page]:bg-ray/85 aria-[current=page]:text-ink"
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </>
  );
}
