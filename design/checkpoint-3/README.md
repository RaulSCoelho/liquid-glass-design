# Checkpoint 3: page previews

High-fidelity previews of Home, Components, Playground, Docs and Performance in the approved world: A · Specimen with C's floating glass bar, centred. They are working HTML pages that mount the skill's engine in place. Nothing here touches `src/` or `skills/`. The structure behind them is in `../information-architecture.md`.

## How to view

```sh
node design/prototypes/serve.mjs
```

Open `http://127.0.0.1:4321/design/prototypes/site/`. The bar links between the five pages. Below 900 px the links move into the menu button. The theme toggle remembers your choice. Add `?fallback` to any URL to see the shared fallback.

This folder holds full-length screenshots of every page: desktop (1440 px) and mobile (390 px), light and dark, 20 files. To regenerate them, keep the server running and run:

```sh
FULL=1 node design/prototypes/capture.mjs "<chrome.exe>" ../checkpoint-3/ site/ site/components/ site/playground/ site/docs/ site/performance/
```

## What each page shows

- **Home:** the specimen hero (a draggable lens over a test target, with the live backend), the collection drawers, "Not a blur", the condition report, and how agents use it.
- **Components:**
  - 12 live recipes grouped in five families, with sticky family navigation. Each recipe shows its host element, geometry and material, plus a copyable mount line.
  - The other 15 of the 27 recipes are listed in the information architecture and are built during implementation.
- **Playground:**
  - Controls: material preset, refraction, thickness, bezel, light angle, specular, shape, colour token and the plate behind the glass. All of them go through `update()` on one real surface.
  - Output: a `liquid-glass/config` export with copy buttons, and a link to the skill's full playground, served as-is.
- **Docs:** Getting started (what an Agent Skill is, install, your first glass surface with a live demo), a sectioned sidebar, and "On this page". Other doc pages are listed in the sidebar and link to `#` in the preview.
- **Performance:**
  - Current-engine measurements from 1 to 100 surfaces, download weight and GPU scaling.
  - What was validated and what was not.
  - The commands to reproduce the results.

## Decisions and fixes made while building

- **Benchmark numbers:** the earlier Home prototype used the Chrome 158 table, which measured the engine before colours, elastic, union and the scene backends. The site now uses the Chrome 159 table, which measures the current engine (15.6 KiB gzip). Those times are rounded to whole frames, and the page says so.
- **Text over glass:** text-bearing demos use `frost` where clear glass over busy lines made labels illegible (icon button, searchbox, card, the docs demo). The skill recommends this for denser text. Demo tabs get a frosted track on a wrapper element, never on the tabs' own host.
- **Theme:** a theme-sync loop that froze pages was found by the screenshot run and fixed.

## Known limits of the previews

- In Chromium the bar and the navigation demos use live-backdrop refraction (`optical`), and glass over images uses `scene`. Other browsers get the fallback. The backend line at the bottom of each page reports what actually rendered.
- Docs pages other than Getting started, and 15 component recipes, are not built yet.
- The prototype status line at the bottom of each page is not part of the design.
