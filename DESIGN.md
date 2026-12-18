# Liquid Glass Design: design system

The website's visual system. Direction approved at Checkpoint 2 (A · Specimen, with the floating glass bar from direction C, centred) and the page previews approved at Checkpoint 3 (`design/checkpoint-3/`). Product scope lives in `PRODUCT.md`; interaction and accessibility rules in `docs/design.md`.

## World

A quiet gallery. Stone walls, recessed display cases, museum labels. Glass appears only where it explains something: inside the cases, over a known plate, and in the floating navigation bar. Everything else is flat, ruled and typographic, so the refraction is the one thing that moves light.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `--wall` (`bg-wall`, `--background`) | `#ECEBE7` | `#15171B` | Page background |
| `--case` (`bg-case`, `--card`) | `#F6F6F3` | `#0E1116` | Display cases, install field, panels |
| `--muted` | `#E2E0DA` | `#1C1F24` | Drawer and segmented tracks |
| `--code` (`bg-code`) | `#E7E5DF` | `#1C1F24` | Code blocks, inline code |
| `--border` | `#CFCCC4` | `#2C3036` | Rules between rooms, table lines |
| `--foreground` | `#0E1116` (ink) | `#ECEBE7` | Text |
| `--muted-foreground` | `#555B64` | `#A2A6AD` | Secondary text, labels |
| `--ray` (`bg-ray`) | `#FF5B24` | `#FF5B24` | The one accent: focus ring, selection, the engine's `primary` colour token |

The engine's `--lg-color-primary` follows `--ray`. Glass colours come only from the engine's semantic tokens (`primary`, `success`, `warning`, `danger`, `info`). The theme is `<html data-theme="light|dark">`, read by the site and the engine.

## Type

- Geist Sans for everything, Geist Mono for code, numbers in tables, labels on cases and spec lists (`next/font`).
- Display titles: `clamp(2.4rem, 4.6vw, 4rem)`, weight 600, tracking −0.03em, line height 1.
- Room headings: `clamp(1.75rem, 2.8vw, 2.5rem)`, weight 600, tracking −0.025em.
- Body 16–18 px, line height 1.55–1.6, measure 36–62ch for intros, 65–75ch for docs articles.

## Layout

- Page column `Wrap`: 1240 px maximum, 24 px gutters (16 px below 900 px).
- Rooms (`Room`): sections separated by a 1 px rule, 80 px vertical padding (56 px on mobile).
- Breakpoint `nav` = 900 px (`max-nav:`): the bar folds into the menu and grids collapse to one column. Docs add a 1100 px step that hides "On this page".

## Components

All in `src/components/composites/`, composed of shadcn/ui primitives (`src/components/primitives/`) and Tailwind utilities. Glass decorates the shadcn part that shows it; Base UI keeps state, ARIA, keyboard and focus.

- **Glass adapters** (`glass.tsx`, `glass-button.tsx`, `glass-surfaces.tsx`): `GlassButton` (ghost Button with a Motion-animated optical layer and stable label), `GlassSwitch` and `GlassSlider` (glass on `[data-slot=switch-thumb]`/`[data-slot=slider-thumb]`, `elastic` + `dynamic`), `GlassTabsList`/`GlassTabsTrigger` and `GlassToggleGroup`/`GlassToggleGroupItem` (`glassTabs` in `follow` mode: the library selects, the indicator follows and can be dragged). Popups (DropdownMenu, Popover, Tooltip, Dialog, Toast, Menubar) mount `frost` glass on their content through `useGlass`.

- **Site bar** (`site-bar.tsx`): fixed, centred pill, `material: 'frost'`; links use `glassTabs` with Active Indicator and Hover Echo, `color: 'primary'`. Below 900 px: logo, theme, GitHub and a menu button opening a Base UI Dropdown Menu in frosted glass.
- **Case** (`case.tsx`): recessed figure, 16 px radius, inset top shadow and a long soft drop shadow. Its plate (`target`, `rays`, `photo`) is the known image that glass inside refracts through the scene backend (`plateOf`).
- **Labels**: museum-label captions under cases (name in sans 600, host/geometry/material in mono muted), and `tag` chips inside cases.
- **Install command**, **Copy button**, **Code block** (copy optional), **Report table** (mono, right-aligned numbers, horizontal scroll on narrow screens), **Note**.

## Glass rules

- A glass host never has a lone text child that changes: React would reset its `textContent` and remove the engine's layers. Wrap changing text in an element.
- The website uses one optical engine through `useGlass` and `loadGlass`. Verify live backdrop by pixels on the actual surface, including its ancestors and interaction states. Use the [architecture](docs/architecture.md) for source selection, readiness and fallback.
- The engine CSS sits in the `engine` cascade layer, between Tailwind's base and utilities, so layout utilities on a host win.
- Text over busy plates uses `material: 'frost'`. Tabs over a plate get a frosted track on a wrapper element, never on the tabs' own host.
- The `target` and `rays` plates are light in both themes, so their cases set `data-theme="light"`: glass tint, engine ink and site tokens inside stay light-themed and text keeps its contrast in the dark theme.
- Primary glass buttons over a plate use `tint: 0.85` and `ink: 'theme'`: the brand orange with white auto-ink measures about 3:1; dark ink passes AA.
- The switch track uses the brand accent (`--lg-switch-on: var(--ray)`); its thumb stays clear glass, untinted.
- Content stays outside the filtered layer; glass is a decorator on native elements, keyboard and focus.

## Motion

Press, stretch, indicator glide, morph and drag inertia should preserve readable content, responsive input, reduced motion and optical alignment. The [architecture](docs/architecture.md#required-target-architecture) specifies Motion and gesture ownership for the website.
