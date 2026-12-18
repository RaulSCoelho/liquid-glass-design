# Code and architecture

## Actual stack

- Next.js 16.5.1 with App Router and Turbopack, `output: 'export'` (static HTML in `out/`).
- React 19.3.1, TypeScript 5.9 (strict), Tailwind CSS 4.3.3 through `@tailwindcss/turbopack`, and Motion 15.0.2 for button press and morph.
- shadcn/ui CLI 4.24.1, style `base-nova` on Base UI (`@base-ui/react`), icons from `lucide-react`, variants with `class-variance-authority`, class merging with `cn` (shadcn's package, replacing `clsx` + `tailwind-merge`).
- Zod 4 for build-time environment validation, Pino 10 for build-time server logging, `server-only` to keep both out of client bundles.
- Vitest 5 (Node environment), ESLint 10 with the official Next.js presets and toolkit rules.
- Node.js 24, pnpm 12.16.1 (`packageManager` field); exact versions are in `pnpm-lock.yaml`.

## Code map

```
.
├── skills/liquid-glass-design/   # the distributed skill (not website code; see Boundaries)
├── src/
│   ├── app/                       # App Router: layout.tsx (theme script, bar, footer), page.tsx (Home),
│   │                              # components/, playground/, docs/** (11 pages), performance/, globals.css, icons
│   ├── components/
│   │   ├── primitives/            # original shadcn/ui components (CLI `ui` alias)
│   │   └── composites/            # site shell, case/plate, layout blocks, copy/install; home/, recipes/, playground/, docs/
│   ├── hooks/use-glass.ts         # callback ref: mounts engine surfaces when an element connects, destroys them when it leaves
│   └── lib/                       # glass.ts (engine loader, backdrop target heuristic), site.ts, utils.ts (cn), env, logger, tests
│       └── liquid-glass/          # the site's glass engine (TypeScript, client-only) and its unit tests
├── public/                        # brand logos and the three plates (target, rays, photo)
├── scripts/assemble-skill-playground.mjs  # separate Pages assembly from a validated artifact
├── eslint-rules/                  # toolkit lint rules and shared Next.js baseline
├── scripts/verify-quality-rules.mjs
├── components.json                # shadcn/ui configuration
├── next.config.ts                 # static export, base path, Tailwind loader
├── eslint.config.mjs, eslint.typed.config.mjs, vitest.config.mts, tsconfig.json
└── .claude/skills/, skills-lock.json   # project agent skills
```

## Boundaries and flow

- **Skill boundary.** `skills/liquid-glass-design/` is owned by the skill. Website-only changes leave it untouched. Lint (`globalIgnores(["skills/**"])`), TypeScript (`exclude`) and Vitest (`include: src/**/*.test.ts`) skip it, so its scripts and tests stay under the skill's own runners.
- **Engine access.** The site owns its glass engine in `src/lib/liquid-glass/`, a TypeScript port written from the skill's guidance; nothing in `src/` imports from `skills/`. Modules by concern: `optics`, `geometry`, `distance-transform`, `maps` (+ `maps-worker`, the Worker entry), `resources` (map cache and queue), `svg-defs` (clips and filters), `scenes` (scene alignment), `environment` (capabilities, observers, scheduler), `surface` + `render` + `mount` (`mountGlass`), `gpu` + `webgl` (on-demand GPU backend), `motion`, `tabs`, `components`, `decorators` (Tailwind classes for the decorators). `src/lib/glass.ts` is the only entry to the engine: it dynamically imports `src/lib/liquid-glass/index.ts` in the browser, uses the engine’s own TypeScript API and admits the tested Chromium family for live backdrop. The engine also checks for intervening Backdrop Roots; each scheduler frame reads that context for every ready surface before any surface writes, so the check costs one style flush per frame rather than one per surface. That check reads computed styles, so it cannot see an animation whose keyframes list `opacity`, which Chromium also treats as a Backdrop Root: glass popups (`glassPopup`) therefore move on translate-only keyframes (`lg-popup-enter`, `lg-popup-exit`) and fade their children instead (`.lg-popup > *`, over the popup's own duration): a child's opacity keeps the refraction. Base UI waits for the popup's own exit animation before unmounting it. A glass dialog's overlay only dims, without a backdrop blur: that full-viewport blur under the refracting glass doubled the cost of each animation frame and appeared in one jump. Frost popups (`useFrostPopup`) are elastic, so popups of one radius share a nine-slice map at any size large enough for it; a hidden surface per radius keeps that map ready from page load, and a surface whose first size finds its maps cached paints refraction in its first frame, so popups open refracting instead of showing the fallback. A popup smaller than the nine-slice (a one-line tooltip) builds its own map on first open. `useGlass` returns a React 19 callback ref, so it also mounts on elements a component library renders later (popups in portals) and destroys them when they leave. Failed mounts retain the CSS presentation and expose a diagnostic attribute. `useGlassSurface` updates a surface as its props change. The glass composites adapt shadcn/ui primitives (Button, Card, Badge, Input Group, Switch, Slider, Tabs, ToggleGroup); the library owns state and semantics. Turbopack bundles the `maps-worker.ts` Worker (`new Worker(new URL(...), { type: "module" })`) and the on-demand `webgl.ts` chunk. Component layout (tabs indicator and echo, group surface) is Tailwind utilities set by the engine on its own decorators; classes it adds to application elements are wrapped in `:where()` so the application's utilities win. The optics layer (`src/app/glass.css`: `.lg-host`, `.lg-layer`, theme variables, reduced-transparency and forced-colours fallbacks) is imported by `globals.css` into the `engine` cascade layer, between Tailwind's base and utilities.
- **Skill playground.** The site’s standalone export links to the [skill instructions](https://github.com/RaulSCoelho/liquid-glass-design/blob/main/skills/liquid-glass-design/references/playground.md). The Pages variant receives its public URL via `SKILL_PLAYGROUND_URL`. After export, assembly consumes the separately tested skill artifact, including the Photo asset. `pnpm check` verifies site imports and aliases through `scripts/verify-site-boundary.mjs`.
- **Build time vs. browser.** Server Components run only during `next build`. `src/lib/env.ts` and `src/lib/logger.ts` import `server-only`; Client Components must not import them. Client lifecycle code owns browser APIs and engine setup/cleanup. HTML and CSS provide a usable initial fallback in the target architecture.
- **Base path.** `next.config.ts` reads `PAGES_BASE_PATH` (for example `/liquid-glass-design`). Local development leaves it empty. `next.config.ts` also exposes it as `NEXT_PUBLIC_BASE_PATH`, because `next/image` does not prefix static `src` strings with the base path in export mode; use that variable for any absolute asset path in `src/`.

## Required target architecture

The preceding map describes the current implementation. LGD-HARDENING-01 verified it against this target and closed on 2026-12-18; its record lists the support limitations. [Plan](tasks/liquid-glass-hardening/README.md) · [Findings](tasks/liquid-glass-hardening/findings.md) · [Gates](tasks/liquid-glass-hardening/validation.md) · [Execution](tasks/liquid-glass-hardening/result.md).

| Responsibility | Website target |
|---|---|
| Pages and demos | Declare component intent, content and state; consume reusable glass APIs, no per-occurrence optics/lifecycle/gesture implementation. |
| Semantic primitives | Configured shadcn/ui Base UI, registry checked before creation/refactor; use native semantic hosts where appropriate; preserve state, focus, keyboard, ARIA and composition. |
| Reusable glass composites | Per-family integration, CVA variants, Tailwind tokens/utilities, refs/portals, readiness and lifecycle; no replicated optical algorithms. |
| Motion | Use `m` from `motion/react-m` with `LazyMotion strict`. Choose the smallest feature set exported by the selected version, with deliberate async loading. Assign one writer per animated property, preserve optical sync and reduced motion, and use CSS for suitable simple states. |
| Drag / selection | Evaluate current `@dnd-kit/react` by gesture, with `@dnd-kit/dom` for sensors or modifiers when useful. Compare the legacy packages and alternatives against the same behavior. Motion or a specialized adapter can own free drag and continuous optical geometry. Base UI owns its control semantics. Navigation follows the confirmed route or selection without reordering. |
| Central integration / engine | Typed local entry and lifecycle, shared optical material/geometry/backends/cache/worker and explicit readiness. Commit source, backend, geometry, clip and maps from the same valid generation. Live DOM backdrop requires pixels in context. SVG Scene and WebGL2 use deliberate controlled sources. Preserve a stable, observable fallback in unsupported or failed contexts. |
| Distribution | The skill installs and runs without the website. Website dev/build/check runs without the skill tree. A separate distribution stage may add the independently validated Vanilla playground artefact, with all transitive resources. The site links to public instructions by default and to the full playable artefact when included. Delivery-specific destinations and gates live in [B1](tasks/liquid-glass-hardening/README.md#b1--fronteiras-arquitetura-e-contratos). |

Audit every existing component against the target. Check [shadcn components](https://ui.shadcn.com/docs/components), [components.json](https://ui.shadcn.com/docs/components-json) and the installed Base UI primitives before adding or changing a component.

For Motion, compare the feature sets available in the selected version. `domAnimation` covers basic animation and gestures such as tap. `domDrag` adds drag without layout. `domLayout` adds layout without drag. `domMax` covers their combination. The approximately 5 KB figure describes the minimal Motion entry. Measure the website’s actual initial and deferred chunks and confirm that lazy features preserve the first interaction. [LazyMotion](https://motion.dev/docs/react-lazy-motion) · [Feature bundles](https://motion.dev/docs/react-reduce-bundle-size) · [Motion drag](https://motion.dev/docs/react-drag)

The morph recipe uses a native `details` and `summary` disclosure so the exported HTML can open before hydration. CSS supplies its two endpoint sizes until Motion takes over the spring. Motion reads the browser-owned `open` state and updates the same glass surface as the visual radius changes. [HTML disclosure](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details)

Evaluate dnd-kit separately for active-indicator selection, free drag, reorder, sensors (mouse, touch, keyboard), collision, constraints, elasticity, inertia and fusion. Keep slider and switch semantics with Base UI. Record versions, maturity, peer compatibility, accessibility, measured cost and the single owner of the gesture. Compare the current API with `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` and the existing or specialized adapter where relevant. [React quickstart](https://dndkit.com/react/quickstart/) · [Migration guide](https://dndkit.com/react/guides/migration/)

Record actual decisions, source, exceptions and evidence in the table below and [setup](setup.md) as the changes land.

## Data and migrations

The site has no database or request-time application server. Content comes from the repository at build time. The theme uses browser `localStorage`. The installed Sidebar provider writes a UI preference cookie client-side when its state changes. The export needs no server cookie reader or data service. Adding application data storage requires a product decision. Drizzle ORM and PostgreSQL are outside the current scope.

## Decisions

| Decision | Reason | Alternative considered | Source / date | Revisit when |
|---|---|---|---|---|
| Next.js app at the repository root, next to `skills/` | Bootstrap prompt places the foundation in the current directory; the skill stays isolated in `skills/` and skills.sh discovery still finds one skill | Subfolder app (`website/`) | Toolkit prompt 11, 2026-12-09 | The skill needs its own root files |
| Static export | GitHub Pages serves static files only | Server deployment | `node_modules/next/dist/docs/app/guides/static-exports.md`, 2026-12-09 | A server feature becomes a requirement |
| `PAGES_BASE_PATH` environment variable | Project pages live under `/<repo>`; local dev stays at `/` | Hard-coded `basePath` | Same guide | A custom domain is chosen |
| shadcn/ui `base-nova` (Base UI) default preset | CLI default for v4; accessible primitives | Radix base | `shadcn init -d`, 2026-12-09 | A needed component exists only for another base |
| `aliases.ui` = `@/components/primitives` | Required directory for original shadcn/ui components | Default `@/components/ui` | Context7 `/shadcn-ui/ui` components.json docs, 2026-12-09 | — |
| `cn` package instead of `clsx` + `tailwind-merge` | Generated by shadcn 4.24.1 init; maintained by shadcn (`shadcn-ui/cn`, MIT) as a drop-in replacement | Toolkit default `clsx` + `tailwind-merge` | npm registry metadata, 2026-12-09 | The package is deprecated |
| `trailingSlash: true` | Routes export as `<route>/index.html`, which GitHub Pages serves at `/<route>/` | Default `<route>.html` | Static exports guide, 2026-12-09 | A host without directory indexes |
| No database, lightweight lint profile | See Data and migrations | Toolkit default Drizzle core | Toolkit defaults, 2026-12-09 | Stored data becomes a requirement |

## Maintenance

Update this map when directories, relevant dependencies, contracts, or boundaries change. Record verified behavior; remove decisions that no longer apply.
