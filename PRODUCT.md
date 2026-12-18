# Liquid Glass Design — website

<!-- impeccable:product-schema 1 -->

## Platform

web

## Problem and objective

Liquid Glass Design is an MIT-licensed, open-source AI agent skill (`skills/liquid-glass-design/`) for implementing, extending and reviewing refractive Liquid Glass interfaces on the web. Today the skill is only discoverable through its repository README and Portuguese reference files, so developers and designers cannot see the optical effects working, compare them with blur-only glassmorphism, or judge the evidence behind its claims before installing it.

The website is the skill's official home: it shows the effects running in the browser, explains how they work, exposes the existing playground and benchmarks, and ends in a clear installation path through skills.sh.

## Audience and roles

- **Developers** evaluating whether the skill fits their stack and how to integrate the vanilla engine.
- **UI/UX designers** exploring what refraction, rim lighting, color tokens and motion look like and how to tune them.
- **AI-assisted development teams** deciding whether to add the skill to their agents.

All visitors are anonymous and have the same access. There are no accounts or roles. Many visitors have never used an Agent Skill, so the site explains what a skill is and how an agent uses it without assuming prior knowledge.

## Positioning

Snell’s-law refraction tables, signed-distance geometry and displacement maps drive the skill’s SVG and WebGL2 effects. The skill ships one reference engine with its backends, fallback rules and validation tools. The website applies those contracts through its own TypeScript engine. Each project has its own implementation and validation.

Historical tests demonstrate SVG Backdrop on tested Blink configurations and refraction of supported explicit sources with SVG Scene and WebGL2 on tested Blink and Playwright WebKit configurations. Use [the skill’s validation record](skills/liquid-glass-design/references/validacao.md) for tested combinations and [the architecture](docs/architecture.md) for the website’s support policy. Report fallback and platform coverage from the relevant project’s own evidence.

## Operating Context

- Visitors arrive from the repository README, skills.sh or shared links, on desktop and phone.
- Evaluation happens in the browser: they want to see refraction working, touch a component, change a parameter and copy a command or configuration.
- Installation happens in a terminal or agent client: `npx skills add RaulSCoelho/liquid-glass-design`, or a manual copy of `skills/liquid-glass-design/` into the agent's skills folder.
- Agents use the skill by reading `SKILL.md` and its references; prompts written for agents are part of the product's documentation.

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
2. Interactive capability showcase driven by the website’s optical engine.
3. A website editor and access to the skill’s full playground.
4. Documentation pages derived from the skill's reference material.
5. Benchmarks page with results and reproduction steps.
6. GitHub Pages deployment.

## Out of scope

- Changes to the distributed skill in website-only work. Explicitly cross-project work can change both products within their independent boundaries.
- Multiple optical engines within either project and optics forks for individual pages or components.
- Accounts, authentication, server-side persistence, comments, analytics and request-time application code.
- Publishing, pushing or deploying without explicit authorization.
- Blur-only glassmorphism as a product feature (it appears only as the documented fallback or as a comparison).

## Requirements

- English interface.
- Responsive from small phones to wide desktops; touch and pointer input.
- Accessible: native semantics, keyboard support, visible focus, sufficient contrast over the effective background, and respect for `prefers-reduced-motion`, `prefers-reduced-transparency` and forced colors.
- Progressive enhancement: every page is readable and usable when optical rendering, WebGL2 or JavaScript is unavailable, using the engine's shared fallback.
- Lightweight: use the framework, UI foundation and deliberately scoped interaction dependencies specified in [architecture](docs/architecture.md). Load the engine where glass is rendered and measure deferred features.
- UI built on shadcn/ui: reuse registry components before building new ones. Original shadcn/ui components live in `src/components/primitives/`; components derived from or composed of them live in `src/components/composites/`.
- Styling with Tailwind CSS utilities and Class Variance Authority variants; custom CSS only when technically necessary.
- Design follows the Impeccable skill guidelines.

## Constraints and technical decisions

- Next.js (stable channel) with App Router, TypeScript, Tailwind CSS, ESLint, `src/` and the `@/*` alias; pnpm.
- Static export (`output: 'export'`) so the site can be served by GitHub Pages, with a base path for the project page.
- **No database or request-time application server.** Content comes from the repository at build time. Existing browser-local UI preferences are described in [architecture](docs/architecture.md#data-and-migrations). Adding application data storage requires a product decision.
- **The website demonstrates the skill’s guidance.** It owns its TypeScript engine and integrates it with Tailwind and shadcn/ui on Base UI. The projects share contracts and comparable scenarios. Apply shared fixes to both when authorized and validate each implementation independently.
- The skill's playground is a development tool; the website links to or serves it as-is and does not import it into product components.
- Optical rendering is promoted only after verification with real pixels, following the skill's contract; until then the shared fallback is shown.

## Assumptions and pending decisions

- **Assumption (reversible):** the site is served as a GitHub Pages project page at `https://raulscoelho.github.io/liquid-glass-design/`, so the base path is `/liquid-glass-design`. A custom domain would remove the base path.
- **Assumption (reversible):** documentation pages are written in English from the skill's Portuguese reference files, which remain the canonical source; the website summarizes and links to them rather than duplicating them verbatim.
- **Playgrounds:** the site has its own editor for one surface. The complete Vanilla playground is distributed with the skill. Preserve a working entry point in the independent website and direct access in the Pages distribution that includes the Vanilla artefact. See [distribution in the architecture](docs/architecture.md#required-target-architecture).
- **Pending owner decision:** whether to use a custom domain. The existing [Pages workflow](.github/workflows/deploy-website.yml) reads the base path from GitHub Pages configuration.
- Published benchmarks identify the project, revision, environment and methodology. The skill and website each use evidence from their own implementation.

## Brand Commitments

- Name: **Liquid Glass Design** (exact spelling). MIT license, author Raul Semicek Coelho.
- The identity is being created in this project (logo-design process, approval checkpoint). It must not reuse Apple symbols or resemble the marks of neighbouring liquid-glass projects (a droplet, an orb or a chip icon).
- The primary mark must work as a flat, one-colour static symbol; an optical or animated version may exist only as a complementary expression.
- Voice: objective, concise, technically correct English; no marketing superlatives and no unprovable superiority claims.
- Workflow: design is comp-led (approved visual compositions before final implementation), with explicit approval checkpoints for the logo, the visual direction and the layouts.

## Evidence on Hand

- Engine and components: `skills/liquid-glass-design/assets/vanilla/` (`mountGlass`, materials `clear`/`frost`/`lip`/`lens`, geometries rect/rounded/pill/circle/ellipse/squircle/path/union, `glassButton`, `glassTabs`, `glassSwitch`, `glassSlider`, `glassDraggable`, `glassGroup`, `glassMorph`, spring motion, Active Indicator and Hover Echo).
- 27 component recipes in `assets/vanilla/components.html`; the playground in `skills/liquid-glass-design/playground/` with JSON export/import (`liquid-glass/config` v1).
- Benchmarks and validation with recorded numbers, environments and methodology in `references/desempenho.md` and `references/validacao.md` (headless Chrome/Edge on Windows, Playwright WebKit on Windows; medians of 3 rounds).
- Bundle sizes recorded by `scripts/bundle-size.mjs` (for example `mountGlass` 15.6 KiB gzip; all components 20.4 KiB gzip).
- Version `1.0.0` in `SKILL.md`; no changelog or Git tags yet.
- Absent, and not to be fabricated: testimonials, users or adopters, download counts, Firefox or physical Safari/iOS results, real-device mobile results, screen-reader audits.

## Product Principles

1. Show the real engine. Every refractive surface on the site is mounted by the shared engine; static images never stand in as proof of optics.
2. Prove, don't claim. Performance and compatibility statements link to reproducible scripts and name the environment they were measured in.
3. Beginners first, experts unblocked. Defaults and presets work without optics vocabulary; every supported parameter stays reachable.
4. Glass with a reason. A surface is glass only when that serves a visual, functional or demonstrative purpose; reading surfaces stay opaque.
5. Readable without the effect. Reduced motion, reduced transparency, forced colors, no WebGL2 or no JavaScript still give a complete, usable site.

## Acceptance criteria

Product:

- A first-time visitor can see a working glass effect, understand the difference from blur-only glassmorphism, and copy the install command from the home page.
- Each listed core capability has an interactive example rendered by the shared engine.
- The playground opens from the site and changes glass properties live.
- Documentation and benchmark pages are reachable from the navigation and readable without JavaScript.
- With optical rendering unavailable, reduced motion, reduced transparency or forced colors, every page stays readable and operable.
- Keyboard-only users can reach and operate every interactive element with visible focus.

Technical setup:

- `pnpm check` passes without credentials, and the skill's independent suites pass for cross-project work.
- `pnpm build` produces a static export that works under the GitHub Pages base path without the skill tree; separate optional playground distribution is verified independently.
- No file under `skills/` is modified by website-only work. The skill is the primary product and must work independently; the site is its demonstration, not a required dependency.
- Reusable glass components follow the configured shadcn/ui, CVA and Tailwind architecture; live DOM refraction is verified in context, with functional fallbacks, consistent interactions and no known defects in scope. Motion and drag decisions follow `AGENTS.md` and `docs/architecture.md`.

## Next delivery

LGD-HARDENING-01: comprehensive skill and website hardening, architecture alignment, documented bug fixes and regression prevention. The home page and interactive site already exist; this is a corrective delivery, not another initial home build. See [execution plan](docs/tasks/liquid-glass-hardening/README.md), [findings](docs/tasks/liquid-glass-hardening/findings.md) and [validation gates](docs/tasks/liquid-glass-hardening/validation.md). Execution is in progress. The [delivery record](docs/tasks/liquid-glass-hardening/result.md) tracks evidence and open gates.

## Maintenance

Update this document when the objective, scope, constraints, or acceptance criteria change. Detailed technical decisions and evidence belong in docs/architecture.md and docs/setup.md.
