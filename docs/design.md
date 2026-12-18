# Design and accessibility

## Direction

Audience: developers, UI/UX designers and AI-assisted development teams (see `PRODUCT.md`). English interface, responsive from small phones to wide desktops, touch and pointer input.

Direction (implemented; visual system in `DESIGN.md`): the site is itself the demonstration. Glass appears where it explains something (a live hero, capability examples, the playground), rendered by the site's engine (`src/lib/liquid-glass/`, generated from the skill) over real content, never as decoration on every surface. Text, focus rings and controls stay crisp in their own layer above any refracted background. Blur-only glassmorphism appears only as the engine's documented fallback or as an explicit comparison.

Design work follows the installed `impeccable` skill. Run `/impeccable init` before the first visual work to confirm design context; it reads this repository's `PRODUCT.md` (keep that file canonical and merge rather than overwrite). Record the resulting visual system in `DESIGN.md` with `/impeccable document` once it exists.

## Existing system

`DESIGN.md` records the approved world, tokens, type, layout and glass rules. Tokens live in `src/app/globals.css` (brand values mapped onto the shadcn/ui variables, `data-theme` dark variant, `nav` breakpoint at 900 px); composites in `src/components/composites/`. Design history and previews: `design/` (directions, information architecture, Checkpoint 3 captures).

## Interaction

The site bar reserves space for its links and renders the approved wordmark inline in the initial HTML. The mobile links are available through a native disclosure. After hydration, the Base UI menu takes over once the disclosure is closed and focus has left it.

SVG Scene paints tint over the refracted source and below the rim. Setting reflection to zero leaves the tint visible.

Text over unpredictable imagery needs a measured foreground and background pair. The specimen caption uses an opaque case surface, leaving the rest of the glass visible. The Share specimen uses the Target plate so its frosted circular rim has enough contrast to make refraction visible.

The Lens recipe sits on the Waves plate, a dark photograph taller than its case. The plate drifts against the page scroll (a CSS scroll-driven animation on the case's named view timeline) while the lens stays put, so its refraction visibly changes with what passes behind it. Without scroll-driven animations or with reduced motion the plate is static.

Glass badge labels use dark ink on success and warning fills and light ink on the darker danger fill. Before the glass mounts, the labels inherit the local theme's foreground.

Use semantic HTML, keyboard navigation, visible focus, and adequate contrast over the effective background (including refracted backgrounds). Label controls and fields. Place validation errors beside fields; asynchronous operations show progress and results. Respect `prefers-reduced-motion`, `prefers-reduced-transparency` and forced colors; the engine provides opaque fallbacks for the last two and every page must stay usable with them.

Before building any element, check the shadcn/ui registry for a component to reuse or compose. Use CVA and Tailwind utilities for variants and states; add custom CSS only when technically necessary (the engine's optics layer, `src/app/glass.css`, is the expected exception).

## Layout and review

Breakpoints: Tailwind defaults (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem, `2xl` 96rem), mobile first.

Design each flow for its supported optical modes and for a stable fallback when the requested path is unavailable or JavaScript is disabled. Include reduced motion, reduced transparency, forced colors and the playground loading state.

The free-drag and fusion display cases inset the gesture area from the sides and clip the plate independently of the moving glass. With reduced motion, pointer travel stays inside the logical bounds and releases without stretch or inertia. The documentation exposes its native table of contents and article links when scripting is disabled.

During viewport resize, a captured free drag repositions against the current layout and continues within its gesture bounds. A circular DOM backdrop retains its aligned map during uniform resize until the exact-size replacement is ready.

For interface changes, use `modern-web-guidance` while building, then `web-design-guidelines` and `impeccable` before completion. Check focus, layout, clipping, motion and contrast over the effective background. Record the tested contexts and findings in the delivery evidence. See [quality](quality.md).

## Maintenance

Visual and interaction changes update the token/component source and this guidance when a rule changes. Consult installed UI skills during relevant reviews.
