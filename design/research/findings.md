# Research findings (design phase)

Working notes for the identity and website design. Prototype material, not shipped by the website or the skill.
Last verified: 2026-12-09, in the Claude desktop browser pane (Chromium), desktop ~800 px and mobile 375×812 emulation.

## Reference sites

### liquidglass.dev (Gentpan)

- **Does well:** immediate hero with a lens steered by the pointer over a photo; one clear sentence ("glass that bends light… one script tag"); every component demo is live and touchable; playground shows the displacement map redrawing next to the result and gives copyable markup; honest per-engine support table (refraction vs frosted fallback); four-step "get started"; agent-skill install at the end.
- **Weak:** stock-photo look (beach, skyline, game art) makes the page read like a theme demo rather than a product; six equal "how it works" cards with icons (card grid cliché); brand is a droplet in a pill (generic); dense, every section is a big rounded card; skill install is an afterthought. Mobile: the "Refracting live in Chrome" badge overlaps the logo pill and the navigation collapses away.
- **Opportunity:** keep the honesty (engine table, live demos) but give the product its own visual world, explain the agent-skill angle first, and reduce card repetition.

### asimov-academy.github.io/liquid-glass-skill (Asimov Academy)

- **Does well:** dramatic first viewport: a draggable glass pill over a huge "Liquid Glass" title, so the refraction is obvious on text; floating glass nav; tabs for plugin/skill/CDN install; an editorial "about the glass" section in serif with a draggable magnifier.
- **Weak:** Portuguese only; no statement of what the product is or who it is for; the hero refraction shreds the title into jagged slices (looks like an artifact, not optics); then 16 equal demo panels on the same dark-mountain backdrop with no hierarchy, grouping or explanation; no documentation, no evidence, no compatibility notes. Mobile keeps the hero but the CTA labels wrap awkwardly.
- **Opportunity:** the "glass over big type" idea is strong when the optics are clean; hierarchy and explanation are entirely missing.

### evedensity.github.io/Liquid-Glass-Skill/demo (EVEDensity)

- **Does well:** a real editor: draw or add shapes (circle, pill, squares, polygon, star, heart), size/rotation, label and icon, backgrounds, light/dark preview, backdrop dimming, material presets (Apple Liquid Glass, clear, thick lens, frosted, plain lens, prism), "Copy for AI" on selection and "Copy offline JS".
- **Weak:** no landing, no explanation, no install path, no docs; the canvas has random pre-placed controls; the panel is a long single column of controls with mixed vocabulary; "Apple" in preset names; on mobile the canvas is cut to the top third and the panel takes over.
- **Opportunity:** "copy for AI" and presets are the right ideas for a playground; they need progressive disclosure and a viewport-first layout.

### Cross-reference conclusions

1. Nobody explains what an agent skill is or how to use it with an agent; that is the first gap to close.
2. All three lead with the effect; none pairs it with verifiable evidence beyond a support table.
3. Identities: droplet (Gentpan), blue orb (Asimov), pixel chip (EVEDensity). The new mark must avoid drops, orbs and chips.
4. Card grids, stock photos and equal-weight demo walls are the common failure; hierarchy and grouping are the opportunity.

## Skill inventory (summary)

Full inventory was produced from code on 2026-12-09; key facts for design:

- One entry point `mountGlass(host, options)` → `{update, inspect, destroy}`; `configureGlass`, `syncScenes`, `resolveGlassColor`, `glassStats`, `gpuStats`, `materials`.
- Materials: `clear` (default), `frost`, `lip`, `lens` (zoom 1.2); 16 parameters with clamps; profiles circle/squircle/concave/lip.
- Geometry: rect, rounded (per-corner radii), pill, circle, ellipse, squircle, custom path (normalized 0–1), union of up to 32 rounded boxes with smoothness.
- Color: semantic tokens primary/secondary/success/warning/danger/info/accent plus any CSS color or custom property; tint, transmission, auto ink. One color per surface (no multicolor within a surface).
- Optics: Snell refraction, specular rim with light angle and fresnel, dispersion (SVG backends only, ignored by WebGL2), magnification 1–1.5, blur, saturation, brightness, contrast, progressive blur.
- Motion: closed-form springs (snappy/smooth/bouncy/gentle), area-preserving stretch, elastic nine-slice resizing, morph (`glassMorph`), fusion (`glassGroup`), Active Indicator and Hover Echo in `glassTabs`.
- Components: `glassButton`, `glassTabs`, `glassSwitch`, `glassSlider`, `glassDraggable`, `glassGroup`, `glassMorph`; 27 recipes in `components.html`.
- Backends: SVG Backdrop (Blink only, needs `backdropVerified`), SVG Scene (known source: img or CSS-painted element), WebGL2 (lazy, video/canvas/dynamic, analytic shapes only), fallbacks blur/solid; reduced transparency and forced colors force solid; reduced motion settles springs.
- Resources: up to 2 module workers, LRU 256 entries / 16 MiB, offscreen surfaces release resources, ~6 ms time-sliced flush.
- Evidence: benchmarks (1–100 surfaces, medians of 3 rounds) in `references/desempenho.md`; antialiasing and pixel checks in `references/validacao.md`; bundle sizes (mountGlass 15.6 KiB gzip).
- Validated: headless Chrome/Edge on Windows, Playwright WebKit on Windows. Not validated: Firefox, physical Safari/iOS, real mobile devices, screen readers.
- Doc-vs-code flags for the skill owner: playground "Backdrop verificado" defaults to on; WebGL2 ignores dispersion; "one shared rAF" is not strictly true (draggable, group, WebGL surfaces run their own); no changelog or tags.
