# Website directions (Checkpoint 2)

**Decision:** direction A · Specimen is approved, with one change from C: the navigation is a fixed, floating frosted pill. It is aligned to the content column instead of centred, holds the logo, the main links (Home, Components, Playground, Docs, Performance), the theme toggle and GitHub, and its links use the Active Indicator and Hover Echo. The prototype in `design/prototypes/a-specimen/` already has this change. The rest of this document is the record of what was compared.

Three homepage directions for the Liquid Glass Design website. Each one is a working HTML prototype that mounts the skill's real engine in place (`skills/liquid-glass-design/assets/vanilla/`). Nothing here touches `src/` or `skills/`.

## How to view

```sh
node design/prototypes/serve.mjs
```

Then open `http://127.0.0.1:4321/design/prototypes/a-specimen/`, `.../b-datasheet/` or `.../c-poster/`. Add `?fallback` to any URL to see the shared fallback instead of refraction. Screenshots (desktop 1440×900 and mobile 390×844, light and dark) are in this folder. To regenerate them, keep the server running and run `node design/prototypes/capture.mjs "<path to chrome.exe>"`.

## Shape brief

- **Surface:** the homepage. Mode: persuade. The visitor decides whether to install the skill.
- **Job of the first viewport:** make the offer intelligible (an agent skill, not a CSS library), show refraction that only this engine produces, and expose the primary action: copy `npx skills add RaulSCoelho/liquid-glass-design`.
- **Audience:** front-end developers and designers who use AI coding agents, some new to Agent Skills.
- **Proof on hand:** the live engine, the skill's benchmark tables (`references/desempenho.md`), backend and validation notes (`references/backends.md`, `references/validacao.md`), 27 component recipes. Firefox and physical Safari are not validated, and every direction says so.
- **Brand:** Snell mark, Ink `#0E1116`, Paper `#F6F6F3`, Ray `#FF5B24`, Geist and Geist Mono.
- **Rut to avoid:** the category landing page (gradient blobs, frosted cards over a stock photo, a card grid of features) and its reflex opposite (a dark, neon "tech" page).

### How the directions were picked

The Impeccable concept roll ran in degraded mode (telemetry off): no challenger directions and no reference boards. It assigned candidate 5 from a list of seven grounded candidates, ordered by fit with the audience's world:

1. Datasheet: an optical component's technical sheet.
2. Type poster: the manifesto set as a poster the lens moves over.
3. Lab bench: instruments and readouts on a measuring table.
4. Darkroom: an enlarger, contact sheets, safelight red.
5. Specimen: a gallery of glass specimens in display cases, with museum labels. **(assigned)**
6. Field guide: a naturalist's plates of glass "species".
7. Pressroom: a newspaper front page about light.

Directions A (assigned), B and C are built. The other four were not built.

## A · Specimen (assigned by the roll)

- **Thesis:** each component is a specimen in a quiet gallery. The visitor looks through real glass at an optical test target.
- **World:** stone-grey walls, recessed cases, museum labels in Geist Mono. Glass appears only inside the cases.
- **First viewport:** a large case with a draggable lens-material specimen over a resolution target. Next to it: the headline, a label with the specimen's real parameters and its live backend, and the install command.
- **Story:** the collection (drawer tabs and a live case), "Not a blur" (fallback and refraction side by side), the condition report (benchmarks), how agents use it.
- **Strengths:** the strongest single proof of refraction. Calm and elegant, and it reads well in light and dark.
- **Risks:** the gallery metaphor can feel precious. The cases repeat, so more pages risk becoming a grid of boxes.

## B · Datasheet

- **Thesis:** the site is the component's datasheet. Precise, technical and honest, where every claim has a figure or a table number.
- **World:** white drafting paper, a 60° ray field as Figure 1, a parameter column, ruled tables, Geist Mono for data only.
- **First viewport:** a large headline and the install command in a title block. Below it, Figure 1: a glass slab over the ray field, tuned live by real controls (material segmented control, refraction and bezel sliders on the engine's `update()`).
- **Story:** measured cost (Table 1), rendering paths and where they are validated (Table 2), a dense index of the 27 components, how it works with your agent.
- **Strengths:** scales naturally to Components, Docs, Performance and Playground. Beginner-friendly ("What is a skill?" next to the command). The live controls preview the Playground.
- **Risks:** the most restrained of the three, so it needs craft in the details to avoid feeling like plain documentation.

## C · Poster

- **Thesis:** "Bend light, not blur." set as a giant poster, with one lens moving over it. Each section is another poster in the series: one statement, one proof.
- **World:** dark Ink by default, Paper and Ray type, a floating frosted navigation bar.
- **First viewport:** full-bleed outlined type with a draggable lens, plus a pitch line and the install pill.
- **Story:** navigation that knows where you are (tabs over a photograph), measured not promised (three figures), tune it in the Playground.
- **Strengths:** the most memorable and the most "brand". The lens over type shows refraction instantly.
- **Risks:** weakest for beginners because the offer arrives below the poster. The light theme is a secondary variant. The poster type is an image, so the visible headline must stay in the HTML (it does, as an `h1`). Low density makes Docs and Performance pages a different world.

## Recommendation

**B · Datasheet.** It best fits the product principles: show the real engine, prove instead of claim, beginners first. It is the direction whose world extends to the five required pages without changing character. It also exposes the Playground's idea (real parameters on a real controller) in the first viewport.

What I would take from the others if you choose B: A's test target as an alternate Figure 1 backdrop, and A's "Not a blur" side-by-side as the comparison section.

## Known limits of these prototypes

- Live-backdrop refraction (SVG Backdrop) is enabled only in Chromium-family browsers. Elsewhere the prototypes use the shared fallback. Surfaces over images use the SVG Scene backend, which also works in WebKit.
- Surfaces outside the viewport start in the fallback and upgrade as they approach, so the backend line at the top changes while scrolling. This is the engine's normal behaviour.
- The component drawer "Controls · Overlays · Motion" in A is summarised, not built.
- Links other than the install copy, theme toggle and GitHub point to `#`. The pages they name are designed at Checkpoint 3.
- Earth photograph in C: NASA, Apollo 17, AS17-148-22727, the same image the skill's benchmarks use.
