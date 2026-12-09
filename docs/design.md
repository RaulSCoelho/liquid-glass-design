# Design and accessibility

## Direction

Audience: developers, UI/UX designers and AI-assisted development teams (see `PRODUCT.md`). English interface, responsive from small phones to wide desktops, touch and pointer input.

Direction, not yet implemented: the site is itself the demonstration. Glass appears where it explains something (a live hero, capability examples, the playground), rendered by the skill's shared engine over real content, never as decoration on every surface. Text, focus rings and controls stay crisp in their own layer above any refracted background. Blur-only glassmorphism appears only as the engine's documented fallback or as an explicit comparison.

Design work follows the installed `impeccable` skill. Run `/impeccable init` before the first visual work to confirm design context; it reads this repository's `PRODUCT.md` (keep that file canonical and merge rather than overwrite). Record the resulting visual system in `DESIGN.md` with `/impeccable document` once it exists.

## Existing system

- Tokens: shadcn/ui `base-nova` CSS variables in `src/app/globals.css` (neutral base color, `oklch` values, light `:root` and `.dark` sets, `--radius` scale). These are scaffold defaults awaiting the visual direction.
- Typography: Geist Sans (`--font-sans`) and Geist Mono (`--font-geist-mono`) through `next/font` in `src/app/layout.tsx`.
- Components: `src/components/primitives/button.tsx` (shadcn/ui Button on Base UI, CVA variants `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`; sizes `xs`–`lg` and icon sizes). No composites yet.
- Glass: the skill's materials, color tokens (`color`, `tint`, `transmit`, `ink: 'auto'`) and motion live in `skills/liquid-glass-design/assets/vanilla/`. The website passes options to the engine; it does not define its own glass values.

## Interaction

Use semantic HTML, keyboard navigation, visible focus, and adequate contrast over the effective background (including refracted backgrounds). Label controls and fields. Place validation errors beside fields; asynchronous operations show progress and results. Respect `prefers-reduced-motion`, `prefers-reduced-transparency` and forced colors; the engine provides opaque fallbacks for the last two and every page must stay usable with them.

Before building any element, check the shadcn/ui registry for a component to reuse or compose. Use CVA and Tailwind utilities for variants and states; add custom CSS only when technically necessary (the engine's own `liquid-glass.css` is the expected exception).

## Layout and review

Breakpoints: Tailwind defaults (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem, `2xl` 96rem), mobile first.

States to design per flow: optical mode, fallback mode (no verified optics, no WebGL2, no JavaScript), reduced motion, reduced transparency, forced colors, and the playground loading state.

Review workflow for interface changes: `modern-web-guidance` while building, then `web-design-guidelines` and `impeccable` critique before completion. No interface review has run yet; the only page is the create-next-app placeholder.

## Maintenance

Visual and interaction changes update the token/component source and this guidance when a rule changes. Consult installed UI skills during relevant reviews.
