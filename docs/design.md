# Design and accessibility

## Direction

Audience: developers, UI/UX designers and AI-assisted development teams (see `PRODUCT.md`). English interface, responsive from small phones to wide desktops, touch and pointer input.

Direction (implemented; visual system in `DESIGN.md`): the site is itself the demonstration. Glass appears where it explains something (a live hero, capability examples, the playground), rendered by the site's engine (`src/lib/liquid-glass/`, generated from the skill) over real content, never as decoration on every surface. Text, focus rings and controls stay crisp in their own layer above any refracted background. Blur-only glassmorphism appears only as the engine's documented fallback or as an explicit comparison.

Design work follows the installed `impeccable` skill. Run `/impeccable init` before the first visual work to confirm design context; it reads this repository's `PRODUCT.md` (keep that file canonical and merge rather than overwrite). Record the resulting visual system in `DESIGN.md` with `/impeccable document` once it exists.

## Existing system

`DESIGN.md` records the approved world, tokens, type, layout and glass rules. Tokens live in `src/app/globals.css` (brand values mapped onto the shadcn/ui variables, `data-theme` dark variant, `nav` breakpoint at 900 px); composites in `src/components/composites/`. Design history and previews: `design/` (directions, information architecture, Checkpoint 3 captures).

## Interaction

Use semantic HTML, keyboard navigation, visible focus, and adequate contrast over the effective background (including refracted backgrounds). Label controls and fields. Place validation errors beside fields; asynchronous operations show progress and results. Respect `prefers-reduced-motion`, `prefers-reduced-transparency` and forced colors; the engine provides opaque fallbacks for the last two and every page must stay usable with them.

Before building any element, check the shadcn/ui registry for a component to reuse or compose. Use CVA and Tailwind utilities for variants and states; add custom CSS only when technically necessary (the engine's optics layer, `src/app/glass.css`, is the expected exception).

## Layout and review

Breakpoints: Tailwind defaults (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem, `2xl` 96rem), mobile first.

Design each flow for its supported optical modes and for a stable fallback when the requested path is unavailable or JavaScript is disabled. Include reduced motion, reduced transparency, forced colors and the playground loading state.

For interface changes, use `modern-web-guidance` while building, then `web-design-guidelines` and `impeccable` before completion. Check focus, layout, clipping, motion and contrast over the effective background. Record the tested contexts and findings in the delivery evidence. See [quality](quality.md).

## Maintenance

Visual and interaction changes update the token/component source and this guidance when a rule changes. Consult installed UI skills during relevant reviews.
