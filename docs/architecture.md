# Code and architecture

## Actual stack

- Next.js 16.5.1 with App Router and Turbopack, `output: 'export'` (static HTML in `out/`).
- React 19.3.1, TypeScript 5.9 (strict), Tailwind CSS 4.3.3 through `@tailwindcss/turbopack`.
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
│   │   ├── primitives/            # original shadcn/ui components (CLI `ui` alias): button.tsx
│   │   └── composites/            # site shell, case/plate, layout blocks, copy/install; home/, recipes/, playground/, docs/
│   ├── hooks/use-glass.ts         # callback ref: mounts engine surfaces when an element connects, destroys them when it leaves
│   └── lib/                       # glass.ts (engine loader, verified target), site.ts, utils.ts (cn), env, logger, tests
│       └── liquid-glass/          # the site's glass engine (TypeScript, client-only) and its unit tests
├── public/                        # brand logos and the three plates (target, rays, photo)
├── scripts/publish-skill-playground.mjs  # after `next build`: copies the skill playground as-is into out/skill/
├── public/                        # static assets copied to out/
├── eslint-rules/                  # toolkit lint rules and shared Next.js baseline
├── scripts/verify-quality-rules.mjs
├── components.json                # shadcn/ui configuration
├── next.config.ts                 # static export, base path, Tailwind loader
├── eslint.config.mjs, eslint.typed.config.mjs, vitest.config.mts, tsconfig.json
└── .claude/skills/, skills-lock.json   # project agent skills
```

## Boundaries and flow

- **Skill boundary.** `skills/liquid-glass-design/` is owned by the skill. Website changes never edit it. Lint (`globalIgnores(["skills/**"])`), TypeScript (`exclude`) and Vitest (`include: src/**/*.test.ts`) skip it, so its scripts and tests stay under the skill's own runners.
- **Engine access.** The site owns its glass engine in `src/lib/liquid-glass/`, a TypeScript port written from the skill's guidance; nothing in `src/` imports from `skills/`. Modules by concern: `optics`, `geometry`, `distance-transform`, `maps` (+ `maps-worker`, the Worker entry), `resources` (map cache and queue), `svg-defs` (clips and filters), `scenes` (scene alignment), `environment` (capabilities, observers, scheduler), `surface` + `render` + `mount` (`mountGlass`), `gpu` + `webgl` (on-demand GPU backend), `motion`, `tabs`, `components`, `decorators` (Tailwind classes for the decorators). `src/lib/glass.ts` is the only entry to the engine: it dynamically imports `src/lib/liquid-glass/index.ts` in the browser, declares the pixel-verified target once (`configureGlass({ backdropVerified })`, Chromium only) and types the slice of the API the site uses. `useGlass` returns a React 19 callback ref, so it also mounts on elements a component library renders later (popups in portals) and destroys them when they leave. `src/components/composites/glass.tsx` adapts shadcn/ui primitives (Button, Switch, Slider, Tabs, ToggleGroup) with the engine; the library owns state and semantics. Turbopack bundles the `maps-worker.ts` Worker (`new Worker(new URL(...), { type: "module" })`) and the on-demand `webgl.ts` chunk. Component layout (tabs indicator and echo, group surface) is Tailwind utilities set by the engine on its own decorators; classes it adds to application elements are wrapped in `:where()` so the application's utilities win. The optics layer (`src/app/glass.css`: `.lg-host`, `.lg-layer`, theme variables, reduced-transparency and forced-colours fallbacks) is imported by `globals.css` into the `engine` cascade layer, between Tailwind's base and utilities.
- **Skill playground.** The development playground is not imported: `pnpm build` copies `skills/liquid-glass-design/playground/` and `assets/vanilla/` unchanged into `out/skill/`, and the Playground page links to it. It is not served by `pnpm dev`.
- **Build time vs. browser.** Server Components run only during `next build`. `src/lib/env.ts` and `src/lib/logger.ts` import `server-only`; Client Components must not import them. Browser APIs, the engine and its fallback run in client effects with cleanup on unmount.
- **Base path.** `next.config.ts` reads `PAGES_BASE_PATH` (for example `/liquid-glass-design`). Local development leaves it empty. `next.config.ts` also exposes it as `NEXT_PUBLIC_BASE_PATH`, because `next/image` does not prefix static `src` strings with the base path in export mode; use that variable for any absolute asset path in `src/`.

## Data and migrations

There is no persistence. The site has no user data, no writes and no request-time server; content comes from the repository at build time. Drizzle ORM, PostgreSQL and their scripts are therefore not installed. Revisit only if `PRODUCT.md` gains a flow that needs stored data, which would also require leaving pure static hosting.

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
