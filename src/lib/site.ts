// Site-wide constants. Static asset paths need the GitHub Pages base path prefixed by hand.
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (path: string) => `${basePath}${path}`;

export const repoUrl = "https://github.com/RaulSCoelho/liquid-glass-design";
export const installCommand = "npx skills add RaulSCoelho/liquid-glass-design";
export const skillVersion = "1.0.0";

export const pages = [
  { href: "/", label: "Home" },
  { href: "/components/", label: "Components" },
  { href: "/playground/", label: "Playground" },
  { href: "/docs/", label: "Docs" },
  { href: "/performance/", label: "Performance" },
] as const;

/** Index of the page whose section contains `pathname` (Home only matches exactly). */
export function currentPage(pathname: string) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return pages.findIndex(({ href }) => (href === "/" ? path === "/" : path.startsWith(href)));
}
