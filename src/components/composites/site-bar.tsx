"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/primitives/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";
import { useGlassSurface } from "@/hooks/use-glass";
import { currentPage, pages, repoUrl } from "@/lib/site";
import { cn } from "@/lib/utils";
import { GitHubIcon } from "./github-icon";
import { glassPopup, useFrostPopup, useGlassNavigation } from "./glass";
import { ThemeToggle } from "./theme-toggle";

const iconButton = "rounded-full [&_svg:not([class*='size-'])]:size-[18px]";
const menuPanel = "w-[min(280px,calc(100vw-24px))] rounded-[22px] p-2";
const menuLink = "rounded-[14px] px-4 py-3 text-base font-medium aria-[current=page]:bg-ray/85 aria-[current=page]:text-ink";

/**
 * The floating frosted bar: logo, page links with Active Indicator and Hover Echo, theme, GitHub, menu.
 * w-max: a fixed box at left 50% would otherwise shrink to 50vw and let its content overflow the glass.
 */
export function SiteBar({ children }: { children: ReactNode }) {
  const index = currentPage(usePathname());
  const bar = useGlassSurface<HTMLElement>(() => ({ geometry: "pill", material: "frost" }));
  const nav = useGlassNavigation();
  const menu = useFrostPopup<HTMLDivElement>(22);
  const fallbackMenu = useRef<HTMLDetailsElement>(null);
  const [enhancedMenu, setEnhancedMenu] = useState(false);

  useEffect(() => {
    const details = fallbackMenu.current;
    if (!details) return;
    // Let an interaction that began in the native menu finish before replacing it.
    const enhance = () => {
      if (!details.open && !details.contains(document.activeElement)) setEnhancedMenu(true);
    };
    const afterFocus = ({ relatedTarget }: FocusEvent) => {
      if (!details.open && !(relatedTarget instanceof Node && details.contains(relatedTarget))) setEnhancedMenu(true);
    };
    details.addEventListener("toggle", enhance);
    details.addEventListener("focusout", afterFocus);
    enhance();
    return () => {
      details.removeEventListener("toggle", enhance);
      details.removeEventListener("focusout", afterFocus);
    };
  }, [enhancedMenu]);

  const links = pages.map(({ href, label }, i) => (
      <Link key={href} href={href} aria-current={i === index ? "page" : undefined}>
        {label}
      </Link>
    ));

  return (
    <header
      ref={bar}
      className="fixed top-4 left-1/2 z-20 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1.5 rounded-full py-1.5 pr-1.5 pl-4 max-nav:inset-s-[max(.75rem,env(safe-area-inset-left))] max-nav:inset-e-[max(.75rem,env(safe-area-inset-right))] max-nav:w-auto max-nav:max-w-none max-nav:translate-x-0 max-nav:justify-between not-has-[>.lg-layer]:bg-case"
    >
      <Link href="/" className="mr-2.5 w-[162px] min-w-0" aria-label="Liquid Glass Design, home">
        {children}
      </Link>
      <nav
        ref={nav}
        aria-label="Main"
        className="flex gap-0.5 max-nav:hidden not-has-[>[data-lg-active-indicator]]:[&>a[aria-current=page]]:bg-ray/85 [&>a]:rounded-full [&>a]:px-3.5 [&>a]:py-2 [&>a]:text-sm [&>a]:font-medium [&>a]:whitespace-nowrap [&>a]:no-underline"
      >
        {links}
      </nav>
      <div className="ml-1 flex gap-0.5">
        <ThemeToggle className={iconButton} />
        <a href={repoUrl} aria-label="GitHub repository" className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), iconButton)}>
          <GitHubIcon />
        </a>
        {enhancedMenu ? <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-lg" className={`${iconButton} hidden max-nav:inline-flex`} aria-label="Menu" />}>
            <MenuIcon strokeWidth={1.8} />
          </DropdownMenuTrigger>
          <DropdownMenuContent ref={menu} align="end" sideOffset={12} className={cn(glassPopup, menuPanel)}>
            <DropdownMenuGroup>
              {pages.map(({ href, label }, i) => (
                <DropdownMenuItem
                  key={href}
                  render={<Link href={href} aria-current={i === index ? "page" : undefined} />}
                  className={menuLink}
                >
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu> : (
          <details ref={fallbackMenu} className="hidden max-nav:block">
            <summary aria-label="Menu" className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), iconButton, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              <MenuIcon aria-hidden strokeWidth={1.8} />
            </summary>
            <nav aria-label="Main" className={cn("absolute end-0 top-full mt-3 grid bg-popover text-popover-foreground shadow-md", menuPanel)}>
              {pages.map(({ href, label }, i) => (
                <Link key={href} href={href} aria-current={i === index ? "page" : undefined} className={cn("no-underline hover:bg-accent focus-visible:bg-accent", menuLink)} onClick={() => {
                  if (fallbackMenu.current) fallbackMenu.current.open = false;
                }}>
                  {label}
                </Link>
              ))}
            </nav>
          </details>
        )}
      </div>
    </header>
  );
}
