# Setup and evidence

## Source and context

- Verification date: 2026-12-09.
- Toolkit: Vibe Coding Toolkit, single revision `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f`, read from a temporary checkout outside the repository; recipe `docs/prompts/11-next-project-bootstrap.md`, guides `docs/04-project-bootstrap.md`, `docs/06-project-defaults.md`, `docs/tools/README.md`, `docs/tools/16-vercel-skills.md`, `docs/tools/17-nextjs-runtime-and-performance.md`, `docs/tools/21-shadcn-ui.md`, `docs/tools/23-harness2.md`, `docs/07-harness-evaluation.md`, `templates/README.md` and the project-docs manifest.
- Product: Liquid Glass Design website (`PRODUCT.md`).
- Client: Claude Code desktop app on Windows 11; main model Claude Opus 5.5, session authentication unchanged. Subagents used: one read-only clean-context agent on Claude Haiku (smoke case) and one web-reading agent.
- Runtime: Node.js 24.21.0, pnpm 12.16.1, Git 2.56.

## Decisions and sources

| Decision | Reason | Source (2026-12-09) |
|---|---|---|
| Foundation at the repository root, next to `skills/`; scaffold generated in a temporary directory and merged without overwriting | Prompt 11: destination is the current directory; non-empty destination uses a temporary scaffold. `README.md` and `.gitignore` already existed and were merged, not replaced | Prompt 11 step 4 |
| `create-next-app@16.5.1` (registry `latest`; `rc`/`canary` ignored) with `--typescript --tailwind --eslint --app --src-dir --import-alias '@/*' --use-pnpm --disable-git --no-react-compiler --no-cache-components --no-agent-feedback --agents-md` | Toolkit default flags checked against `create-next-app --help` | npm registry dist-tags; CLI help |
| `output: 'export'`, `basePath` from `PAGES_BASE_PATH` | GitHub Pages hosts static files under `/<repo>` | Bundled `next/dist/docs/app/guides/static-exports.md` |
| No Drizzle/PostgreSQL; lightweight ESLint profile; DB templates and scripts omitted; `env`/`logger` adapted without database variables | Static site without persistence (`PRODUCT.md`) | Toolkit defaults |
| Zod, `server-only`, Pino, Vitest, `@next/env@16.5.1`, `@types/node@^24` installed | Default core; used at build time | Prompt 11 step 5 |
| `clsx` and `tailwind-merge` installed, then removed | shadcn 4.24.1 init replaced `cn` with its `cn` package (maintainer shadcn, repo `shadcn-ui/cn`, MIT), leaving both unused | npm registry metadata |
| shadcn/ui `init -d` (style `base-nova`, base Base UI, lucide), `aliases.ui` set to `@/components/primitives`; `src/components/composites/` created | User requirement for component directories | Context7 `/shadcn-ui/ui` (components.json `aliases.ui`), `shadcn info --json` |
| Root layout font variable renamed to `--font-sans` | shadcn's `globals.css` maps `--font-sans` to itself; the scaffold defined `--font-geist-sans`, leaving the font unset | Observed in generated files |
| `start` script removed | `next start` does not serve a static export | Static exports guide |
| Lint, TypeScript and Vitest exclude `skills/` | The skill has its own runners and must stay untouched | User requirement |
| GitHub Pages workflow not added | Deployment configuration and publishing are a separate MVP task; the bootstrap does not publish | Prompt 11 limits |

## Components

| Component | Action and reason | Scope | State and evidence |
|---|---|---|---|
| Next.js 16.5.1, React 19.3.1, Tailwind 4.3.3, TypeScript 5.9.3, ESLint 10.16 | Scaffolded | Project | Validated: `pnpm check` steps pass |
| shadcn/ui CLI 4.24.1 (`shadcn`, `@base-ui/react` 1.9, `class-variance-authority` 0.7, `cn` 0.5.2, `lucide-react`, `tw-animate-css`) | Initialized; Button primitive generated | Project | Validated: `shadcn info --json` shows `ui` → `src/components/primitives`; build passes |
| Zod 4.6, `server-only`, Pino 10.4, Vitest 5.1, `typescript-eslint` 8.75 | Installed | Project | Validated: 3 tests pass; typed lint passes |
| Toolkit ESLint rules (`eslint-rules/`, `scripts/verify-quality-rules.mjs`) | Copied whole; lightweight profile plus typed profile | Project | Validated: self-check reports all three rules ok |
| Vercel web skills: `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines`, `writing-guidelines`, `vercel-react-view-transitions`, `vercel-optimize`, `deploy-to-vercel`, `vercel-cli-with-tokens` (`vercel-labs/agent-skills`) | Installed; catalog matched the toolkit list | Project, Claude Code, `--copy` | Files present in `.claude/skills/`; client discovery pending (see Checks) |
| `vercel-react-native-skills` | Not installed: no mobile target | — | Not applicable |
| `find-skills` (`vercel-labs/skills`) | Installed | Project | Files present |
| `shadcn` (`shadcn-ui/ui`) | Installed: shadcn/ui adopted | Project | Files present |
| `impeccable` (`pbakaus/impeccable`, Apache-2.0) | Installed with `npx skills add pbakaus/impeccable` per user requirement; the optional design hook and `npx impeccable install` were not used (no hooks by default) | Project | Files present. `/impeccable init` not run yet; Impeccable sends anonymous telemetry by default (`npx impeccable telemetry off` or `DO_NOT_TRACK=1` disables it) |
| `modern-web-guidance` (`GoogleChrome/modern-web-guidance`) | Installed at user request, paired with `web-design-guidelines` | Project | Files present. The skill runs `npx modern-web-guidance@latest` to search guidance, which downloads a package at use time |
| `next-dev-loop`, `next-bundle-optimizer` (`vercel/next.js`, `canary` branch source; app stays on stable) | Installed; Git `core.longpaths` set only for the installer process | Project | Files present. Next.js MCP endpoint validated: `/_next/mcp` lists `get_compilation_issues` and `get_routes` (dev server, 2026-12-09). Browser step pending: requires `agent-browser` 0.31.1+ on PATH (machine preparation: `npm i -g agent-browser`, then `agent-browser install`). Analyzer audit not run |
| `supabase-postgres-best-practices` | Not installed: no PostgreSQL | — | Not applicable |
| `gh-fix-ci` | Not installed: Codex workflow; this project uses Claude Code and has no website CI yet | — | Not selected |
| `differential-review` | Not installed: no authentication, user data or server; security review prompt covers diffs manually | — | Not selected; revisit if security-sensitive code appears |
| Sentry MCP | Not configured: no chosen service | — | Not applicable |
| Harness2 | Native method adaptation (prompt 15); official CLI lab not selected | Project docs | Initial smoke run (see below) |
| Ponytail `full` 5.3.3, Caveman 4.0.1, Superpowers 7.0.2 | Reused | User-scope Claude plugins | Active in this session (hooks injected their modes) |
| RTK 1.1.0 | Reused | Machine | Active hook condensing command output |
| Context7 | Reused existing connection; no `.mcp.json` added | User-scope MCP | Validated: live query to `/shadcn-ui/ui` returned the `aliases.ui` documentation |
| Graphify 0.9.97 | Reused CLI; `.graphifyignore` copied; `graphify-out/` ignored by Git | Machine CLI, project graph | Validated: `graphify extract . --code-only --no-cluster` wrote `graphify-out/graph.json` (462 nodes, 883 edges, 46 code files); docs are not covered in code-only mode |

Skills are copies (`--copy`, chosen for Windows) tracked by `skills-lock.json`. Update with `npx skills update --project --yes`, then review the diff and lockfile. No global skill shares a name with these project skills (global: `graphify`, `scopedoc`).

## Documentation created

- `PRODUCT.md`: new, written first from the product description.
- `README.md`: existing skill README preserved; a Website section with commands and the document map was added.
- `AGENTS.md`: merged with the Next.js-generated blocks (kept verbatim with their markers); adds the skill boundary and component rules.
- `CLAUDE.md`: one-line `@AGENTS.md` import.
- `docs/architecture.md`, `docs/design.md`, `docs/onboarding.md`, `docs/quality.md`, `docs/setup.md`: new, project-specific.
- No `product.md` existed. The create-next-app README was discarded in favor of the existing one.

## Checks

| Item | State | Evidence |
|---|---|---|
| `pnpm lint` | Validated | Exit 0, about 23 s |
| `pnpm typecheck` | Validated | Route types generated; `tsc --noEmit` exit 0 |
| `pnpm lint:typed` | Validated | Exit 0, about 26 s |
| `pnpm lint:rules` | Validated | `max-lines`, `no-direct-console`, `no-direct-data-access`: ok |
| `pnpm test` | Validated | 2 files, 3 tests passed |
| `pnpm build` with `PAGES_BASE_PATH=/liquid-glass-design` | Validated | Routes `/` and `/_not-found` prerendered; `out/index.html` references `/liquid-glass-design/_next/` |
| HTTP on a free port | Validated | `next dev --port 3107`: HTTP 200, `<title>Liquid Glass Design</title>`; server stopped afterwards |
| `pnpm audit --prod` / `pnpm audit` | Validated | No known vulnerabilities in either (2026-12-09) |
| Peer dependencies | Known warning | `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react` (via `eslint-config-next` 16.5.1) declare ESLint ≤ 9; ESLint 10 installed by the scaffold. Not forced |
| skills.sh discovery of the distributed skill | Validated | `npx skills add . --list` finds exactly 1 skill (`liquid-glass-design`) before and after installing the 14 project skills |
| `skills/` untouched | Validated | `git status` shows no changes under `skills/` |
| Project skill discovery in a new Claude Code session | Pending | Requires opening Claude Code at the repository root; this session started in the parent folder |
| SQL generation / database | Not applicable | No persistence |

Temporary resources: toolkit checkout and scaffold directories in the session scratchpad; the dev server process was stopped. No Git hooks, remotes or pushes were added; the clone's push URL remains disabled.

## Memory and harness evidence

- Memory: canonical index is `AGENTS.md`, loaded by Claude Code through `CLAUDE.md` (`@AGENTS.md`) when a session opens at the repository root; details live in `PRODUCT.md` and `docs/`. Claude Code's native auto memory (user scope, outside the repository) is optional and holds no project facts from this setup. Convention: durable entries cite their source document, last verification date and invalidation trigger; conflicts are rechecked against code and these documents.
- Clean-context retrieval smoke (native method adaptation, prompt 15 / harness evaluation guide): a fresh read-only Claude Haiku subagent answered seven questions from repository files only: canonical check, primitives vs. composites placement, skill boundary, paired UI skills order, persistence, next delivery and Pages build. Result: 7/7 correct with file:line citations. Observed failures: `docs/quality.md` and `docs/setup.md` did not exist yet (written afterwards), and a comment in `next.config.ts` referred to a nonexistent deploy workflow (corrected). This was a fresh subagent context, not a restarted client session; not run: boundary-fix, stale-handoff, read-only-review and other fixture cases (no material harness risk beyond documentation).
- Security review prompt adopted by reference with pinned revision (`docs/quality.md`); reports stay private outside the repository.

## Pending work and next delivery

- Deploy: `.github/workflows/deploy-website.yml` builds with `PAGES_BASE_PATH=/liquid-glass-design`, runs `pnpm check`, validates `out/` and publishes it with the official Pages actions on every push to `main`. Public URL: https://raulscoelho.github.io/liquid-glass-design/. Requires GitHub Pages source set to GitHub Actions.
- Open decision: whether to use a custom domain (would change `PAGES_BASE_PATH`).
- Machine preparation: install `agent-browser` 0.31.1+ (`npm i -g agent-browser`, then `agent-browser install`) to enable the `next-dev-loop` browser step.
- Open Claude Code at the repository root to confirm project skill discovery.
- Website implemented (2026-12-09, after Checkpoint 3 approval): Home, Components (27 recipes), Playground, Docs (11 pages) and Performance, built on the skill's engine imported in place. `pnpm typecheck`, `pnpm lint`, `pnpm lint:typed`, `pnpm lint:rules`, `pnpm test` and `pnpm build` (with `PAGES_BASE_PATH=/liquid-glass-design`) pass; the export was served under the base path and checked in headless Chrome. Not yet done: Impeccable critique/audit/polish pass, Playwright checks of keyboard, reduced motion, forced colours and the mobile menu, a contrast audit of glass text in the dark theme, and any check outside Chromium.
- Engine ownership (2026-12-10): the website stopped importing the skill's `assets/vanilla/` engine. It now owns a TypeScript port in `src/lib/liquid-glass/` (same behaviour, Tailwind classes instead of `components.css`, optics CSS in `src/app/glass.css`), as an agent following the skill would generate for a Next.js + shadcn/ui project. Reason: the skill guides agents to adapt glass to each project; the site demonstrates that outcome. The skill's own playground is still copied as-is into `out/skill/` at build.

### Next steps (handoff, 2026-12-10)

State: shadcn/ui rebuild, own engine port, docs navigation and the interaction fixes of this session are in the working tree, uncommitted (the owner commits from another machine). `pnpm check` and the skill's 14 tests pass. Verified only in headless/automated Chrome on Windows. The steps below can run in any order, except the last one.

- **Interface review:** `web-design-guidelines` pass over every page and recipe; fix findings or record why not.
- **Modern platform review:** `modern-web-guidance` searches for each pattern in use (popovers and dialogs, sticky columns and scroll spy, scroll fades, scrollbars, sliders/switches, reduced motion and forced colours) and a check of the implementation against the retrieved guides and their fallbacks.
- **Independent code review:** a reviewer that did not write the code reads the whole diff (engine port, adapters, recipes, docs), with connected callers and tests; findings resolved or dispositioned.
- **Independent browser review with real input:** drive a real, headed browser with OS-level mouse and keyboard (or an equivalent that produces trusted events with real timing, not `element.click()` and not synthetic events dispatched in one task). Cover: dragging every tab list (site bar, Components family index, demo navbar, tabs, segmented controls, toolbar) and releasing on another item, then clicking again; dragging and clicking the switch; dragging sliders past both ends in a single stroke, horizontal and vertical; opening and closing every popup (menu, popover, tooltip, dialog, toast, mobile menu, docs sheet) repeatedly; scroll spy and TOC clicks on short last sections. Reason: several bugs in this session only appeared with the browser's own click timing.
- **Mobile:** real phone or device emulation with touch: site bar menu, docs sheet and "On this page" disclosure, family index row, horizontal scroll fades, touch drag on tabs, switch and sliders (`touch-action`), safe areas.
- **Dark theme:** every page, popups, sidebar, glass text contrast over refracted backgrounds, ink and colour tokens.
- **Other browsers:** Safari (WebKit) and Firefox, including the scroll-fade fallback (no fade without scroll-driven animations) and the blur fallback of the glass.
- **Accessibility pass:** keyboard order and focus rings, `prefers-reduced-motion`, `prefers-reduced-transparency`, forced colours.
- **Deploy check:** after commit, build with `PAGES_BASE_PATH=/liquid-glass-design`, serve `out/` under the base path, check assets, the copied skill playground and the live Pages URL.
- **Last: full skill review.** Review `skills/liquid-glass-design/` (SKILL.md, references, `assets/vanilla`, playground, scripts) so an agent adapts glass to any project's stack and does not repeat any mistake found in this session. Every item below must be either prevented by the engine or stated in the guidance, with a test where one is practical:
  - Adapting to the project: the agent must generate the engine in the project's language and styling system (TypeScript, Tailwind/CVA, CSS Modules) instead of importing the vanilla files, keep only the optics layer as custom CSS, and never let the app import from the skill folder.
  - Component libraries: glass decorates the library's own parts (shadcn/Base UI thumb, tabs list, popup); state, ARIA, keys and focus stay with the library; do not hand-build controls the library ships. Use the project's motion and drag libraries when present.
  - React and other frameworks rewrite a lone text child through `textContent`, wiping the engine's decorator layers (the morph lost its glass when its label changed): changing text must live in its own element.
  - `scene` refracts only the plate image: thumbs over a live track must not use a scene (switch and slider thumbs looked wrong).
  - Popups: opacity < 1 on an ancestor creates a Backdrop Root and the glass vanishes during fades (popover flicker on close). Animate transform only, fade the children, and keep a freshly mounted popup hidden until the surface leaves the blur fallback (two to three fallback frames showed on every open).
  - Tabs: the indicator must drag along the list's axis (vertical lists did nothing); link items start a native drag-and-drop and text selection (block both); after a drag the browser's own click can arrive a task or more after `pointerup`, so the release click is swallowed until it arrives, the next press or a short timeout, never a zero timeout (site bar went back then forward, family index and demo navbar returned to the original item).
  - `follow` mode: when a library owns selection, the indicator reads `aria-selected`/`aria-checked`/`aria-pressed`/`aria-current` and a drag release clicks the nearest item.
  - Switch: drag support, the same release-click swallow, and clamped colour mixes (spring overshoot outside 0–100% made `color-mix` invalid and the track blinked at the end of the transition).
  - Slider thumbs: never scale the element the library measures. Base UI sizes the travel with `getBoundingClientRect()` (transforms included), so a press-scaled thumb stopped short of both ends; scale only the glass layer. Keep the track visible under a clear thumb as intended: the fill ends a little past the thumb's centre at every value, and the track ends hide under the thumb at the extremes (horizontal and vertical).
  - Fusion (`glassGroup`): the hard union clip on the GPU path cut the bridges between members.
  - `glassMorph` synced scenes twice per frame.
  - Theme variables must inherit from the nearest `data-theme` scope, not only `:root`.
  - Playground: scene sync in its own frame loop, text in elements, no `color: inherit` overriding ink, per-pane theme from the plate, sidebar overflow.
  - Layout around glass: sticky columns must not jump when they stick, should rise to an ideal offset below floating chrome, keep room at the end of short pages (sticky boxes are limited by the parent's content box, padding does not count), and use scroll fades (mask) on glass-adjacent overflow rather than masks on ancestors of glass.
  - Scroll spy: a clicked target must win until the reader scrolls by hand, since short last sections never reach the spy line.
