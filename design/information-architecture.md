# Information architecture

The site has five pages, the approved world (A · Specimen) and one floating, centred glass bar. Every claim on the site comes from the skill's own files. The skill's references are written in Portuguese; the site publishes English versions of them, and the skill stays unchanged.

## Sitemap and routes

| Page | Route | Mode | The visitor wants to |
|---|---|---|---|
| Home | `/` | Persuade | Understand the offer, see real refraction, copy the install command |
| Components | `/components/` | Experience → Operate | See every recipe live and copy how to mount it |
| Playground | `/playground/` | Operate | Tune a surface and copy a config the agent can use |
| Docs | `/docs/…` | Read | Learn what a skill is, install it, integrate, look things up |
| Performance | `/performance/` | Read | Check measured cost, size, validation and known gaps |

With GitHub Pages the routes sit under `/liquid-glass-design/` (`PAGES_BASE_PATH`). Static export only: every page is a pre-rendered HTML file, and glass mounts in client effects.

## Global navigation

- **Bar:** fixed and floating, centred, frosted glass, from direction C. It holds the logo (home link), Home, Components, Playground, Docs, Performance, the theme toggle and GitHub. The links use `glassTabs` with the Active Indicator on the current page and Hover Echo on hover.
- **Mobile (< 900 px):** the bar keeps the logo, theme and GitHub, and adds a menu button. The menu is a native `popover` panel in frosted glass with the same five links, and the current page is marked. Light dismiss and Escape close it.
- **Theme:** light and dark. The first visit follows the system setting. The toggle stores the choice. The engine reads `data-theme` on `<html>`.
- **Footer:** version, license, GitHub, Docs.
- **Install command:** `npx skills add RaulSCoelho/liquid-glass-design` with a copy button. It appears on Home (hero), Docs (Getting started) and the Components page head.

## Pages

### Home

1. **Hero:** a case with a draggable lens specimen over the optical test target. The label beside it shows the headline, a pitch, the specimen's real parameters and its live backend, the install command, and links to the Playground and "How agents use it".
2. **The collection:** drawer tabs (Actions, Navigation, Geometry, Controls) with one live case each. "Browse all 27" links to Components.
3. **Not a blur:** the fallback and refraction side by side on the same plate.
4. **Condition report:** three rows of the current benchmark and the bundle size. Links to Performance.
5. **How agents use it:** install, ask, verify, plus an example prompt.

### Components

- **Page head:** title, a short explanation (one engine, 27 recipes, semantics stay native), the install command.
- **Index:** sticky family drawers on the left (desktop). On mobile they become a horizontally scrolling tab row. The families are Actions, Navigation, Inputs, Surfaces, Overlays, Motion and shape.
- **Each recipe is a case:** the live component on a plate, a label (name, host element, geometry, material, API call) and a copyable mount line.
- **The 27 recipes** come from `assets/vanilla/components.html`: button, icon button, card, panel, horizontal and vertical slider, switch, tabs, segmented control, navbar, sidebar, toolbar, menubar, dropdown, popover, tooltip, modal, toast, dock, input, searchbox, badge, lens, draggable, morphing, fusion and custom shape.

### Playground

- **Layout:** a large case (the surface over a chosen plate) and a control column.
- **Controls, all written through `update()`:**
  - Material preset (clear, frost, lip, lens), refraction, thickness, bezel, light angle, specular, blur.
  - Geometry (pill, rounded, circle, squircle).
  - Colour token (none, primary, success, warning, danger, info).
  - Plate (test target, ray field, photograph).
- **Output:** the live backend, plus "Copy config". The config follows the skill's `liquid-glass/config` format, where `surface` is the `mountGlass` options. A second button copies the `mountGlass(...)` line.
- **Link:** "Open the full playground (development tool)" goes to the skill's own playground, served as-is. The site page does not import it.

### Docs

- **Layout:** a left sidebar with sections, the article in the centre (65–75 ch), and "On this page" on the right (desktop). On mobile the sidebar becomes a disclosure at the top.
- **Sections and their sources:**
  - Getting started: What is an Agent Skill, Install, Your first glass surface (`SKILL.md`, `integracao.md`).
  - Guides: Integration, Colours, Motion and components, Backends, Playground (`integracao.md`, `cores.md`, `movimento-componentes.md`, `backends.md`, `playground.md`).
  - Reference: API and parameters, Optics and geometry, Architecture (`arquitetura.md`, `optica-geometria.md`).
  - Quality: Validation, Performance (links to the page), Licenses and origins (`validacao.md`, `licencas.md`).

### Performance

- **Page head:** the claim ("Measured, not promised") and the environment (Windows, Chrome 159 headless, three rounds, medians, frame-quantized times).
- **Measurements:** mount and update costs from 1 to 100 surfaces (current engine), bundle weight, composition-only changes that generate zero maps (colour, tint, theme), and GPU scaling and context loss.
- **Validation and gaps:**
  - Validation matrix: what was validated in Chromium and Playwright WebKit, by backend.
  - Not covered: Firefox, physical Safari and mobile devices, presented FPS, long sessions, arbitrary CSP.
- **Reproduce:** the commands from the skill's own runners.

## Content rules

- Numbers come only from `references/desempenho.md` and `references/validacao.md`, with the environment next to them.
- Links to pages not built yet are not shown as working. In previews, links to sections that are not built point to `#` and are listed in the checkpoint notes.
- No testimonials, download counts, logos of users or star counts: none of these exist yet (PRODUCT.md, Evidence on hand).
