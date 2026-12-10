# Liquid Glass Design — brand guidelines

Approved direction: **Snell** (2026-12-09). These files are the identity masters; the website consumes copies of them
only after the layouts are approved.

## The idea

A ray meets a glass pane at 60° from the normal, refracts to asin(sin 60° / 1.5) ≈ 35.26° inside, and leaves parallel
to where it came from, laterally shifted. Outside the pane the ray is ink; inside the pane it becomes the light that cuts
it. The mark draws the engine's actual optics (Snell's law on a single interface) with flat shapes: no blur, no
gradient, no transparency.

## Files

| File | Use |
|---|---|
| `kit/svg/symbol-color.svg` | Primary symbol on light backgrounds (Ink pane, Ray light) |
| `kit/svg/symbol-color-reversed.svg` | Primary symbol on dark backgrounds (Paper pane, Ray light; thinned geometry) |
| `kit/svg/symbol-ink.svg`, `symbol-black.svg` | One colour on light backgrounds |
| `kit/svg/symbol-white.svg` | One colour on dark backgrounds (thinned geometry) |
| `kit/svg/symbol-current.svg` | `currentColor` version for UI and icon use |
| `kit/svg/symbol-small-color.svg`, `symbol-small-black.svg` | Small-size cut for 16–32 px |
| `kit/svg/horizontal-*.svg` | Primary lockup: symbol + wordmark on one line |
| `kit/svg/compact-*.svg` | Compact lockup: wordmark on two lines, for narrow headers |
| `kit/svg/stacked-*.svg` | Stacked lockup: symbol over wordmark, for square formats |
| `kit/svg/wordmark-*.svg` | Wordmark alone (only where the symbol already appears nearby) |
| `kit/web/` | `favicon.svg` (adapts to light and dark), `favicon.ico`, PNG icons, `apple-touch-icon.png`, `maskable-512.png`, app icon, `site.webmanifest`, `head-snippet.html` |
| `kit/presentation.html`, `kit/slides/` | Presentation board with mockups |

All masters are vector paths: no live text, rasters, filters or masks. Regenerate everything with
`node design/brand/kit/build.mjs` (geometry lives there, one function for every variant).

## Construction

- Canvas 256 × 256, grid unit 4. Pane 208 × 112, squircle-eased corners of 44.
- Ray: 24 units thick outside the pane; the cut inside is 32 units wide horizontally. Angles are exact (60° outside,
  35.26° inside), so the outgoing ray is parallel to the incoming one.
- **Reversed geometry** (light on dark): the cut opens by 2 units and the rays thin by 1 unit to compensate for
  irradiation. Use the `*-reversed` and `*-white` files on dark backgrounds, never a recoloured light file.
- **Small cut** (16–32 px): taller pane, wider cut, thicker and shorter rays so the kink survives in a browser tab.

## Clear space and minimum size

- **X** = 40 units of the symbol's 256-unit canvas (the vertical run of one ray plus its width). Keep at least 1 X clear
  on every side of the symbol and of each lockup.
- Symbol: master at 33 px and above; small cut from 16 to 32 px. Never below 16 px.
- Horizontal lockup: at least 140 px wide on screen (30 mm in print). Below that, use the symbol alone.
- Compact lockup: at least 110 px wide. Stacked lockup: at least 72 px wide.

## Lockups

- Wordmark: **Geist**, weight 560, tracking −18/1000 em, outlined from the variable font. Mixed case, exactly
  "Liquid Glass Design".
- Horizontal: wordmark cap height = 5/7 of the pane height; caps centred on the pane; gap = 1 X.
- Compact: two lines ("Liquid Glass" / "Design"), baseline-to-baseline 1.4 × cap height, block centred on the pane.
- Stacked: symbol over wordmark, 1 X apart, centred.

## Colour

| Name | HEX | RGB | CMYK (approx.) | Role |
|---|---|---|---|---|
| Ink | `#0E1116` | 14 17 22 | 70 60 50 90 | Pane, text, dark surfaces |
| Paper | `#F6F6F3` | 246 246 243 | 2 1 3 0 | Light surfaces, reversed pane |
| Ray | `#FF5B24` | 255 91 36 | 0 75 90 0 | The light: rays, focus accents, one highlight per view |
| Ray Deep | `#C43D0C` | 196 61 12 | 0 80 100 18 | Ray as text or links on light backgrounds |

Contrast (WCAG 2.2): Ink on Paper 17.47:1. Ray on Ink 6.10:1, which is valid for text on dark. Ray on Paper is
2.86:1 and Ray on White 3.10:1, so never set text in Ray on light backgrounds. Ray Deep on White is 5.22:1 and
on Paper 4.82:1, so use it for text there. The logo itself is exempt, and its one-colour versions carry the idea
without Ray.

CMYK values are conversions, not proofs; Pantone matching needs a physical swatch check before any print run.

## Typography

- **Geist** (SIL OFL 1.1): wordmark, interface and headings.
- **Geist Mono** (SIL OFL 1.1): code, commands and numbers in tables.
- Two families maximum. The website direction may add an expressive display face only through the Impeccable
  direction process, and never in the logo.

## Backgrounds

- Light (Paper, White, light photos): colour or Ink files.
- Dark (Ink, Black, dark photos): `*-color-reversed` or `*-white` files.
- Over glass or busy imagery: place the logo on a solid Paper or Ink area. The logo is never rendered through the
  glass engine's refraction; an optical or animated expression is a separate, later asset.

## Misuse

Do not: recolour the pane in Ray; add gradients, blur, glow, shadows or transparency; rotate or mirror the symbol (the
ray's direction is the idea); change the angles or the shift; set the wordmark in another font or re-space it; place the
light (non-reversed) file on dark backgrounds; stretch or condense any lockup.

## Open items

- Trademark: no clearance can be given here. Run a professional search (trademark databases, reverse image search)
  before launch.
- Print: proof CMYK and pick Pantone references against physical swatches.
- The presentation board's terminal mockup shows a fictional command for illustration only; the skill has no CLI.
