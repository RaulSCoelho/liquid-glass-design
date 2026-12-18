"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/primitives/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/primitives/sidebar";
import { currentDoc, docsNav } from "./nav";

/**
 * The docs sections on shadcn's Sidebar. Desktop: a static column, sticky under the site bar.
 * Below the `nav` breakpoint: the same Sidebar as a sheet, opened from a bar above the article.
 */
export function DocsSidebar() {
  const current = currentDoc(usePathname());
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <>
      <Button
        variant="outline"
        size="lg"
        onClick={() => setOpenMobile(true)}
        className="docs-sidebar-trigger hidden h-11 justify-start gap-2.5 rounded-xl bg-case px-3.5 max-nav:flex"
      >
        <MenuIcon data-icon="inline-start" />
        {current ? `${current.section} · ${current.item.label}` : "Documentation"}
      </Button>
      <Sidebar
        collapsible={isMobile ? "offcanvas" : "none"}
        className="docs-sidebar sticky top-20 h-auto max-h-[calc(100svh-6rem)] min-[80rem]:top-4 min-[80rem]:max-h-[calc(100svh-2rem)] w-auto self-start bg-transparent max-nav:hidden"
      >
        <SidebarContent className="lg-scroll-fade-y gap-0">
          <nav aria-label="Documentation">
          {docsNav.map(({ title, items }) => (
            <SidebarGroup key={title} className="py-1.5 first:pt-0 nav:px-0">
              <SidebarGroupLabel>{title}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map(({ href, label }) => {
                    const active = current?.item.href === href;
                    return (
                      <SidebarMenuItem key={href}>
                        <SidebarMenuButton
                          isActive={active}
                          // Client navigation keeps the layout mounted: a chosen link closes the mobile sheet.
                          onClick={() => setOpenMobile(false)}
                          render={<Link href={href} aria-current={active ? "page" : undefined} />}
                        >
                          {label}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
          </nav>
        </SidebarContent>
      </Sidebar>
    </>
  );
}
