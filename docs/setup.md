# Setup and evidence

## Base UI slider patch

pnpm applies a version-specific patch to Base UI 1.9.0. The slider tracks the pointer and touch that started each drag, so a second contact cannot move or finish it. Recheck the patch on Base UI upgrades and remove it when the upstream implementation passes the multi-touch regression in `scripts/website-check.mjs`. See the [P6 evidence](tasks/liquid-glass-hardening/result.md#retomada-p6--inputs-surfaces-e-overlays) and the [pnpm patch documentation](https://pnpm.io/cli/patch).

## Bootstrap evidence (2026-12-09)

### Source and context

- Verification date: 2026-12-09.
- Toolkit: Vibe Coding Toolkit, single revision `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f`, read from a temporary checkout outside the repository; recipe `docs/prompts/11-next-project-bootstrap.md`, guides `docs/04-project-bootstrap.md`, `docs/06-project-defaults.md`, `docs/tools/README.md`, `docs/tools/16-vercel-skills.md`, `docs/tools/17-nextjs-runtime-and-performance.md`, `docs/tools/21-shadcn-ui.md`, `docs/tools/23-harness2.md`, `docs/07-harness-evaluation.md`, `templates/README.md` and the project-docs manifest.
- Product: Liquid Glass Design website (`PRODUCT.md`).
- Client: Claude Code desktop app on Windows 11; main model Claude Opus 5.5, session authentication unchanged. Subagents used: one read-only clean-context agent on Claude Haiku (smoke case) and one web-reading agent.
- Runtime: Node.js 24.21.0, pnpm 12.16.1, Git 2.56.

### Decisions and sources

| Decision | Reason | Source (2026-12-09) |
|---|---|---|
| Foundation at the repository root, next to `skills/`; scaffold generated in a temporary directory and merged without overwriting | Prompt 11: destination is the current directory; non-empty destination uses a temporary scaffold. `README.md` and `.gitignore` already existed and were merged, not replaced | Prompt 11 step 4 |
| `create-next-app@16.5.1` (registry `latest`; `rc`/`canary` ignored) with `--typescript --tailwind --eslint --app --src-dir --import-alias '@/*' --use-pnpm --disable-git --no-react-compiler --no-cache-components --no-agent-feedback --agents-md` | Toolkit default flags checked against `create-next-app --help` | npm registry dist-tags; CLI help |
| `output: 'export'`, `basePath` from `PAGES_BASE_PATH` | GitHub Pages hosts static files under `/<repo>` | Bundled `next/dist/docs/app/guides/static-exports.md` |
| No Drizzle/PostgreSQL; lightweight ESLint profile; DB templates and scripts omitted; `env`/`logger` adapted without database variables | Static export without a database or request-time server (`PRODUCT.md`) | Toolkit defaults |
| Zod, `server-only`, Pino, Vitest, `@next/env@16.5.1`, `@types/node@^24` installed | Default core; used at build time | Prompt 11 step 5 |
| `clsx` and `tailwind-merge` installed, then removed | shadcn 4.24.1 init replaced `cn` with its `cn` package (maintainer shadcn, repo `shadcn-ui/cn`, MIT), leaving both unused | npm registry metadata |
| shadcn/ui `init -d` (style `base-nova`, base Base UI, lucide), `aliases.ui` set to `@/components/primitives`; `src/components/composites/` created | User requirement for component directories | Context7 `/shadcn-ui/ui` (components.json `aliases.ui`), `shadcn info --json` |
| Root layout font variable renamed to `--font-sans` | shadcn's `globals.css` maps `--font-sans` to itself; the scaffold defined `--font-geist-sans`, leaving the font unset | Observed in generated files |
| `start` script removed | `next start` does not serve a static export | Static exports guide |
| Lint, TypeScript and Vitest exclude `skills/` | The skill has its own runners and must stay untouched | User requirement |
| GitHub Pages workflow not added | Deployment configuration and publishing are a separate MVP task; the bootstrap does not publish | Prompt 11 limits |

### Components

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
| `next-dev-loop`, `next-bundle-optimizer` (`vercel/next.js`, `canary` branch source; app stays on stable) | Installed; Git `core.longpaths` set only for the installer process | Project | Files present. Next.js MCP endpoint validated: `/_next/mcp` lists `get_compilation_issues` and `get_routes` (dev server, 2026-12-09). Browser step was pending at bootstrap. See the [later local preflight](#local-browser-preflight-2026-12-11). Analyzer audit not run |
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

### Documentation created

- `PRODUCT.md`: new, written first from the product description.
- `README.md`: existing skill README preserved; a Website section with commands and the document map was added.
- `AGENTS.md`: merged with the Next.js-generated blocks (kept verbatim with their markers); adds the skill boundary and component rules.
- `CLAUDE.md`: one-line `@AGENTS.md` import.
- `docs/architecture.md`, `docs/design.md`, `docs/onboarding.md`, `docs/quality.md`, `docs/setup.md`: new, project-specific.
- No `product.md` existed. The create-next-app README was discarded in favor of the existing one.

### Checks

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

### Memory and harness evidence

- Memory: canonical index is `AGENTS.md`, loaded by Claude Code through `CLAUDE.md` (`@AGENTS.md`) when a session opens at the repository root; details live in `PRODUCT.md` and `docs/`. Claude Code's native auto memory (user scope, outside the repository) is optional and holds no project facts from this setup. Convention: durable entries cite their source document, last verification date and invalidation trigger; conflicts are rechecked against code and these documents.
- Clean-context retrieval smoke (native method adaptation, prompt 15 / harness evaluation guide): a fresh read-only Claude Haiku subagent answered seven questions from repository files only: canonical check, primitives vs. composites placement, skill boundary, paired UI skills order, persistence, next delivery and Pages build. Result: 7/7 correct with file:line citations. Observed failures: `docs/quality.md` and `docs/setup.md` did not exist yet (written afterwards), and a comment in `next.config.ts` referred to a nonexistent deploy workflow (corrected). This was a fresh subagent context, not a restarted client session; not run: boundary-fix, stale-handoff, read-only-review and other fixture cases (no material harness risk beyond documentation).
- Security review prompt adopted by reference with pinned revision (`docs/quality.md`); reports stay private outside the repository.

## Website baseline and next delivery

- The initial site (2026-12-09) included Home, Components, Playground, Docs and Performance. It used an in-place import of the skill’s engine. Website checks and a headless Chromium preview under the Pages base path were reported for that revision.
- By `d1653b6592244256ab63b6e99e50b5d6ae3d0663` (verified locally 2026-12-10), the website owned its TypeScript port and used the shadcn rebuild and docs navigation. That baseline website build copied part of the Vanilla directory tree to `out/skill/`. See [findings](tasks/liquid-glass-hardening/findings.md) for the baseline gaps and [architecture](architecture.md#boundaries-and-flow) for the current Pages assembly.
- The [Pages workflow](../.github/workflows/deploy-website.yml) shares `PAGES_BASE_PATH` across build and verification using the output of `configure-pages`. It is configured for pushes to `main` and manual runs. The [skill workflow](../.github/workflows/publish-skill.yml) records remote discovery/install. Their definitions establish the configured behavior. Current run results require execution evidence.
- Clean-context documentation smoke (2026-12-10): a fresh read-only reviewer recovered the checks, component organization, project boundary, review tools, data policy, authorization, execution order and acceptance gates from the repository. The review prompted clarifications about browser-local preferences, one optical engine per project and the B2-to-B5 dependency for packaging. This was a retrieval check for the plan, separate from implementation acceptance and runtime validation.
- Before introducing Motion or evaluating a dnd-kit candidate, check the current references and available features in [architecture](architecture.md#required-target-architecture). Record selected versions, official sources, access date, reasons, measurements and outcomes here when implemented.
- [LGD-HARDENING-01](tasks/liquid-glass-hardening/README.md) closed on 2026-12-18 as technically approved at `5bb37d9`. Its [execution record](tasks/liquid-glass-hardening/result.md) holds the evidence and the hosted runs. Hosted candidate validation runs Chrome with `--no-sandbox` in `browser-check` and runs `gpu-check` under `xvfb-run`, because GPU-less runners lack a display for Firefox WebGL. The next delivery is to be defined. The historical checks above describe the revisions and environments that produced them.

## Local browser preflight (2026-12-11)

Verified at `c0dfab85f36fc89d87066ffbb341b6d69a4f3073` on Ubuntu 24.04.5 LTS. The shell defaults to Node 26.13.0. The preflight used Node 24.22.2 through `fnm`, with pnpm 12.16.1 and Next.js 16.5.1 (Turbopack).

- Playwright 1.66.0 is installed at `~/.local/share/liquid-glass-design/playwright/node_modules/playwright`, outside the repo. Use the [activation instructions](onboarding.md#optional-browser-tools) to expose it to the standalone skill runners through `LG_PLAYWRIGHT`.
- Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2 each opened the home page headlessly with HTTP 200, the expected title and visible main content. The smoke captured no uncaught page errors.
- `agent-browser` 0.41.2 opened the home page with React DevTools enabled, using the installed Chromium. The local `/_next/mcp` endpoint listed its tools, `get_compilation_issues` returned an empty list and `get_routes` returned the route map.
- Next.js emitted an aspect-ratio warning for the dark-theme logo (`horizontal-color-reversed.svg`). The temporary server was shut down after the smoke.

This preflight verifies the tools on this machine. Recheck it when the runtime, packages or browsers change. This preflight preceded the execution of LGD-HARDENING-01. See the [execution record](tasks/liquid-glass-hardening/result.md) for later suites.
