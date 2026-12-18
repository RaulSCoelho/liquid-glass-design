# Liquid Glass Design

An agent skill for implementing, extending, and reviewing **refractive Liquid Glass** interfaces on the web.

It gives AI coding agents a consistent way to build Apple-inspired glass surfaces: one shared optical primitive, semantic color tokens, spring-based motion, and interchangeable rendering backends (SVG and WebGL2), all with a guaranteed non-optical fallback.

## Features

- **Refractive glass** that distorts the background through a displacement field derived from Snell's law and the real shape contour.
- **Directional rim lighting** computed from local surface normals.
- **Shape geometry**: pills, circles, rounded rectangles, squircles, custom SVG paths, and fusion/morphing groups.
- **Semantic color tokens** (`color`, `tint`, `transmit`, `ink: 'auto'`) that change appearance without regenerating optical maps.
- **Shared motion engine**: one `requestAnimationFrame` loop with frame-rate-independent springs and reduced-motion support.
- **Tabs and segmented controls** with a refractive active indicator and a non-refractive hover echo.
- **Rendering backends**: SVG backdrop, SVG scene, and WebGL2, selected by the engine for the content being rendered.
- **Graceful fallback**: the shared blur or solid fallback keeps controls usable while the optical path is unavailable or unverified in context.
- **Accessibility**: native semantics, keyboard support, visible focus, opaque fallbacks for reduced transparency and forced colors.
- **Performance controls**: visibility tracking, viewport pre-warming, stale-request cancellation, worker queues, and resource sharing by dependency key.

## Differentiators

- **Blur-only glassmorphism is out of scope.** The skill targets real refraction and rim lighting, and it says when a simpler approach is the right one.
- **One primitive for the whole UI.** Components add geometry adapters and tokens instead of their own filters, which keeps the rendering path consistent and cheap.
- **Evidence-based promotion.** Optical rendering is enabled only after verification with real pixels in the target context. Computed styles and `CSS.supports` are not treated as proof.
- **Reusable reference material.** Architecture, optics, backends, motion, validation, and licensing are documented in separate reference files that the agent loads on demand.

## Installation

Install with the [skills CLI](https://skills.sh):

```bash
npx skills add RaulSCoelho/liquid-glass-design
```

Or copy the skill folder manually into your agent's skills directory:

```bash
cp -r skills/liquid-glass-design <your-agent-skills-directory>/
```

## Usage

Once installed, ask your agent to use the skill. Examples:

- "Add a refractive Liquid Glass button to this page."
- "Convert these tabs to a glass segmented control with a hover echo."
- "Review this component against the Liquid Glass validation checklist."

### Using the vanilla assets in plain HTML

The skill ships a dependency-free implementation in `skills/liquid-glass-design/assets/vanilla/`. Copy the core modules next to your page and serve it over HTTP:

```html
<link rel="stylesheet" href="./glass/liquid-glass.css">
<button class="glass-button" id="save" type="button">Save</button>
<script type="module">
  import { mountGlass } from './glass/liquid-glass.mjs';
  const glass = mountGlass(document.querySelector('#save'), { geometry: 'pill', material: 'clear' });
  // After verifying optical rendering on your target: glass.update({ backdropVerified: true })
  // When removing the host: glass.destroy()
</script>
```

See `references/integracao.md` for the minimal file set, framework lifecycle notes, and component recipes.

## Repository structure

```
skills/liquid-glass-design/
├── SKILL.md          # Skill instructions and implementation contract
├── agents/           # Agent interface metadata
├── assets/vanilla/   # Dependency-free CSS and ES modules
├── playground/       # Development-only visual editor
├── references/       # On-demand documentation (architecture, optics, backends, validation, ...)
└── scripts/          # Browser validation and benchmark runners
```

## Requirements

- A modern browser with ES modules and WebGL2 for GPU rendering.
- No runtime dependencies. Optional Playwright is used only by the validation scripts.

## Website

The repository root also holds the skill's official website: a Next.js static export for GitHub Pages that renders glass with its own engine in `src/lib/liquid-glass/`, generated from the skill's guidance and adapted to the stack (TypeScript, Tailwind, shadcn/ui), as the skill asks an agent to do in any project. Website files (`src/`, `public/`, `package.json` and configuration) are separate from `skills/`; installing the skill does not include them.

**Public URL:** https://raulscoelho.github.io/liquid-glass-design/

The [Pages workflow](.github/workflows/deploy-website.yml) is configured to deploy on pushes to `main` and manual runs. The base path comes from the `base_path` output of `actions/configure-pages`, so custom domains need no code change.

Run it with Node.js 24 and pnpm:

```bash
pnpm install
pnpm dev     # local development
pnpm check   # site boundary, lint, types, rules, tests and static build
```

Website documentation:

- [Product and scope](PRODUCT.md)
- [Local preparation](docs/onboarding.md)
- [Structure and technical decisions](docs/architecture.md)
- [Design and accessibility](docs/design.md)
- [Quality checks](docs/quality.md)
- [Agent instructions](AGENTS.md)
- [Setup and evidence](docs/setup.md)

Next delivery: [LGD-HARDENING-01](docs/tasks/liquid-glass-hardening/README.md), the reviewed plan for hardening the skill and its independent demonstration website. Follow the [execution record](docs/tasks/liquid-glass-hardening/result.md) for evidence and open gates.

## License

[MIT](LICENSE) © Raul Semicek Coelho
