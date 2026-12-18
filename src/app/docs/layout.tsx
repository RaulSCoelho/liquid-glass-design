import { SidebarProvider } from "@/components/primitives/sidebar";
import { DocsSidebar } from "@/components/composites/docs/sidebar";
import { Wrap } from "@/components/composites/wrap";

/** Sidebar, article and "On this page" (each page renders the last two). */
export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  return (
    <Wrap className="pt-2">
      <noscript>
        <style>{`@media (width < 56.25rem) {
          .docs-sidebar-trigger { display: none !important; }
          .docs-sidebar[data-slot="sidebar"] { display: flex; position: static; max-height: none; }
        }`}</style>
      </noscript>
      <SidebarProvider className="grid min-h-0 after:col-span-full after:h-6 after:content-[''] max-nav:after:h-16 grid-cols-[220px_minmax(0,1fr)_200px] gap-14 max-[1100px]:grid-cols-[200px_minmax(0,1fr)] max-nav:grid-cols-1 max-nav:gap-4">
        <DocsSidebar />
        {children}
      </SidebarProvider>
    </Wrap>
  );
}
