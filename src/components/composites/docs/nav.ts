// The docs sidebar, in reading order. Prev/next links follow the same order.
export type DocLink = { href: string; label: string };

export const docsNav: { title: string; items: DocLink[] }[] = [
  {
    title: "Getting started",
    items: [
      { href: "/docs/#what", label: "What is an Agent Skill" },
      { href: "/docs/#install", label: "Install" },
      { href: "/docs/#first", label: "Your first glass surface" },
    ],
  },
  {
    title: "Guides",
    items: [
      { href: "/docs/integration/", label: "Integration" },
      { href: "/docs/colours/", label: "Colours" },
      { href: "/docs/motion-and-components/", label: "Motion and components" },
      { href: "/docs/backends/", label: "Backends" },
      { href: "/docs/playground/", label: "Playground" },
    ],
  },
  {
    title: "Reference",
    items: [
      { href: "/docs/api/", label: "API and parameters" },
      { href: "/docs/optics-and-geometry/", label: "Optics and geometry" },
      { href: "/docs/architecture/", label: "Architecture" },
    ],
  },
  {
    title: "Quality",
    items: [
      { href: "/docs/validation/", label: "Validation" },
      { href: "/performance/", label: "Performance" },
      { href: "/docs/licenses/", label: "Licenses and origins" },
    ],
  },
];

const pathOf = (href: string) => href.split("#")[0];

/** One entry per page: the Getting started anchors collapse into their page. */
const sequence: DocLink[] = docsNav
  .flatMap(({ title, items }) => items.map(({ href, label }) => ({ href: pathOf(href), label: href.includes("#") ? title : label })))
  .filter((link, i, all) => all.findIndex(({ href }) => href === link.href) === i);

/** The pages before and after `href` in sidebar order. */
export function neighbours(href: string) {
  const i = sequence.findIndex((link) => link.href === href);
  return { previous: sequence[i - 1], next: i >= 0 ? sequence[i + 1] : undefined };
}

/** The sidebar entry for `pathname`: the first item whose page matches. */
export function currentDoc(pathname: string) {
  const path = pathname.endsWith("/") ? pathname : `${pathname}/`;
  for (const section of docsNav) {
    const item = section.items.find(({ href }) => pathOf(href) === path);
    if (item) return { section: section.title, item };
  }
  return undefined;
}
