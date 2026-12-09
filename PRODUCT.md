# Liquid Glass Design — website

## Problem and objective

Liquid Glass Design is an MIT-licensed, open-source AI agent skill (`skills/liquid-glass-design/`) for implementing, extending and reviewing refractive Liquid Glass interfaces on the web. Today the skill is only discoverable through its repository README and Portuguese reference files, so developers and designers cannot see the optical effects working, compare them with blur-only glassmorphism, or judge the evidence behind its claims before installing it.

The website is the skill's official home: it shows the effects running in the browser, explains how they work, exposes the existing playground and benchmarks, and ends in a clear installation path through skills.sh.

## Audience and roles

- **Developers** evaluating whether the skill fits their stack and how to integrate the vanilla engine.
- **UI/UX designers** exploring what refraction, rim lighting, color tokens and motion look like and how to tune them.
- **AI-assisted development teams** deciding whether to add the skill to their agents.

All visitors are anonymous and have the same access. There are no accounts or roles.

## Initial release flows

1. **Discover the skill** — a visitor lands on the home page, sees a live refractive glass surface over real content, and reads what makes the skill different from blur-only glassmorphism.
2. **Explore components and optical effects** — the visitor interacts with live examples of the core capabilities: optical refraction, directional rim lighting, semantic glass colors, spring-based motion, hover echo, morphing, surface fusion, custom geometries and the SVG/WebGL2 rendering backends.
3. **Customize glass properties** — the visitor opens the skill's existing playground, changes glass properties and sees the result.
4. **Browse technical documentation** — the visitor reads documentation for architecture, optics and geometry, colors, motion and components, backends, integration, validation and licensing.
5. **Review reproducible benchmarks** — the visitor reads benchmark results and the steps to reproduce them with the skill's scripts.
6. **Install the skill** — the visitor copies the skills.sh command (`npx skills add RaulSCoelho/liquid-glass-design`) or follows the manual install path.

## MVP

In priority order:

1. Home page with a live glass hero, value proposition, capability overview and install command.
2. Interactive capability showcase driven by the shared engine.
3. Access to the existing playground.
4. Documentation pages derived from the skill's reference material.
5. Benchmarks page with results and reproduction steps.
6. GitHub Pages deployment.

## Out of scope

- Changes to the skill itself, its source files or its distributed assets.
- A second glass implementation, forks of the engine or website-only optical code.
- Accounts, authentication, persistence, comments, analytics or any server runtime.
- Publishing, pushing or deploying as part of the bootstrap.
- Blur-only glassmorphism as a product feature (it appears only as the documented fallback or as a comparison).

## Requirements

- English interface.
- Responsive from small phones to wide desktops; touch and pointer input.
- Accessible: native semantics, keyboard support, visible focus, sufficient contrast over the effective background, and respect for `prefers-reduced-motion`, `prefers-reduced-transparency` and forced colors.
- Progressive enhancement: every page is readable and usable when optical rendering, WebGL2 or JavaScript is unavailable, using the engine's shared fallback.
- Lightweight: no runtime dependencies beyond the framework and UI foundation; the engine is loaded only where glass is rendered.
- UI built on shadcn/ui: reuse registry components before building new ones. Original shadcn/ui components live in `src/components/primitives/`; components derived from or composed of them live in `src/components/composites/`.
- Styling with Tailwind CSS utilities and Class Variance Authority variants; custom CSS only when technically necessary.
- Design follows the Impeccable skill guidelines.

## Constraints and technical decisions

- Next.js (stable channel) with App Router, TypeScript, Tailwind CSS, ESLint, `src/` and the `@/*` alias; pnpm.
- Static export (`output: 'export'`) so the site can be served by GitHub Pages, with a base path for the project page.
- **No database.** The site has no user data, no writes and no server at request time; content comes from the repository at build time. Drizzle ORM and PostgreSQL are omitted for that reason.
- **Single source of truth for glass.** The website imports the shared engine from `skills/liquid-glass-design/assets/vanilla/` in this repository. It never copies, forks or re-implements the engine, and it adds no dependency to the distributed skill. Website code lives outside `skills/`.
- The skill's playground is a development tool; the website links to or serves it as-is and does not import it into product components.
- Optical rendering is promoted only after verification with real pixels, following the skill's contract; until then the shared fallback is shown.

## Assumptions and pending decisions

- **Assumption (reversible):** the site is served as a GitHub Pages project page at `https://raulscoelho.github.io/liquid-glass-design/`, so the base path is `/liquid-glass-design`. A custom domain would remove the base path.
- **Assumption (reversible):** documentation pages are written in English from the skill's Portuguese reference files, which remain the canonical source; the website summarizes and links to them rather than duplicating them verbatim.
- **Assumption (reversible):** the playground is served as a static copy produced at build time from the skill folder (a build artifact, not a versioned duplicate).
- **Pending (owner decision):** enabling GitHub Pages with GitHub Actions as the source in the repository settings, and whether to use a custom domain.
- **Pending:** which benchmark results are published; the website shows only results reproduced with the skill's scripts.

## Acceptance criteria

Product:

- A first-time visitor can see a working glass effect, understand the difference from blur-only glassmorphism, and copy the install command from the home page.
- Each listed core capability has an interactive example rendered by the shared engine.
- The playground opens from the site and changes glass properties live.
- Documentation and benchmark pages are reachable from the navigation and readable without JavaScript.
- With optical rendering unavailable, reduced motion, reduced transparency or forced colors, every page stays readable and operable.
- Keyboard-only users can reach and operate every interactive element with visible focus.

Technical setup:

- `pnpm check` passes without credentials.
- `pnpm build` produces a static export that works under the GitHub Pages base path.
- No file under `skills/` is modified by website work.

## Next delivery

Build the home page hero: a live refractive surface mounted through the shared engine with the shared fallback, the value proposition and the install command, composed from shadcn/ui primitives.

## Maintenance

Update this document when the objective, scope, constraints, or acceptance criteria change. Detailed technical decisions and evidence belong in docs/architecture.md and docs/setup.md.
