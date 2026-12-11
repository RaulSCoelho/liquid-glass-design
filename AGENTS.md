<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Liquid Glass Design

This repository holds two things:

- **The skill** in `skills/liquid-glass-design/`: an MIT-licensed agent skill distributed through skills.sh. Its own contract is `skills/liquid-glass-design/SKILL.md`.
- **The website** at the repository root (`src/`, `public/`, configuration files): the skill's official site, a Next.js static export for GitHub Pages.

## Product and stack

- Product and scope: `PRODUCT.md`.
- Stack: Next.js 16.5.1 (App Router, Turbopack, `output: 'export'`), React 19.3, TypeScript 5.9 strict, Tailwind CSS 4.3, shadcn/ui (`base-nova` style on Base UI), Class Variance Authority, Vitest 5, ESLint 10; Node.js 24; pnpm 12.
- Setup and validations: `docs/setup.md`.

## Canonical commands

- Install: `pnpm install`
- Develop: `pnpm dev`
- Lint: `pnpm lint`
- Types: `pnpm typecheck`
- Typed async lint: `pnpm lint:typed`
- Local lint rules: `pnpm lint:rules`
- Tests: `pnpm test` (watch: `pnpm test:watch`)
- Build (static export to `out/`): `pnpm build`; GitHub Pages path: set `PAGES_BASE_PATH=/liquid-glass-design`
- Verify foundation: `pnpm check`

The skill keeps its own validation runners in `skills/liquid-glass-design/scripts/`; they are not part of `pnpm check`. For a task touching both projects, run both independent validation suites and the integrated delivery gates in `docs/quality.md`.

## Skill boundary (non-negotiable)

- The skill is the primary product: autonomous, stack-adaptive, dependency-free at runtime, with its own contract, reference implementation, playground, tests and documentation. Website work never edits `skills/` unless the task explicitly includes skill work; skill-only work never changes the website. A cross-project task validates each separately.
- The website owns its glass implementation in `src/lib/liquid-glass/` (entry `src/lib/glass.ts`), adapted by the agent from the skill's guidance to this project's stack. Never import, alias, link, generate or copy skill code/assets/tests into the site's UI/runtime. Do not introduce website dependencies into the skill. The site must build, develop and test without `skills/`; a separate optional distribution/assembly of the unchanged, independently validated skill playground may be linked but is not a website build/runtime dependency.
- The skill teaches adaptation, not blind copying; preserve existing libraries, language, style system, architecture and semantics in consumers. Read `skills/liquid-glass-design/SKILL.md` and its `references/contrato-qualidade.md` when implementing glass. Never mandate website-specific libraries in the skill.
- One optical engine per project; one owner of semantic state per control. Keep content outside the filtered layer. Stable initial presentation and fallback are mandatory; optical mode requires real-pixel verification in context. Prefer live DOM backdrop for DOM refraction; explicit controlled sources are a separate rendering path.
- Zero known defects open in the authorized scope; actively investigate undiscovered defects, add regressions and verify relevant visual/functional/performance behavior. No claim of absolute bug freedom or untested browser support. Do not hide failures with timeouts, extra blur, removed functionality or weakened checks.

## Active delivery

- Current delivery plan (implement only when explicitly requested): `docs/tasks/liquid-glass-hardening/README.md` (LGD-HARDENING-01). Read its `findings.md`, `validation.md` and evidence index before implementation; complete all applicable gates and record actual results. This is a cross-project exception to the usual one-project edit boundary, not permission to push or publish. After completion update the next delivery and archive/close the task with evidence.

## Working agreements

- Read relevant code and instructions before editing. State assumptions that affect behavior or scope.
- Complete the request with the smallest sufficient change. Reuse existing patterns, components, and dependencies.
- Preserve local changes, validation, error handling, security, accessibility, and explicit requirements.
- Do not create abstractions, architecture, options, dependencies, or features for unrequested needs.
- Run appropriate checks. Test relevant logic and regressions; trivial changes do not need tests that merely mirror the implementation.
- Do not turn assumptions into facts or pending integrations into simulated results.
- Continue authorized work. Ask only for essential information or actions outside the authorization.
- Publishing, pushing, messaging third parties, costs, and destructive actions require relevant authorization. Installing tools does not grant it.

## Execution continuity

- During authorized work, answer status questions and resume the remaining actions. Stop if the user asks to pause, cancels, or changes the objective. Without ongoing execution, an informational request ends with the answer.
- A blocker stops only dependent tasks. Complete independent tasks that remain safe and authorized; before stopping, check for executable actions still in scope.
- If an agent fails or its state becomes uncertain, confirm it has stopped before taking over its files. Inspect partial changes and resume from a verified point, without concurrent writers.
- Do not repeat an identical attempt without new evidence. Respect cost, time, and retry limits, explicit gates, and denials; earlier decisions do not expand authorization.
- When resuming from a handoff, check actual files, Git state, checks, and processes. Claim background execution only when an active process, agent, or automation can be verified.
- For unfinished multi-session work, keep a short handoff in the existing plan/task record: objective, verified state, checks, pending work, blockers, owned resources, and next action. Do not turn temporary progress into permanent memory.
- Without a safe alternative, report the blocker, completed work, and what is needed to resume; do not present pending work as results or promise automatic continuation.

## Standards and documentation

- The site is static and has no database or server-side persistence. Keep existing browser-local UI preferences. Adding application data storage requires a product decision. See `PRODUCT.md` and `docs/architecture.md`.
- Server-side code runs only at build time. Validate environment with Zod (`src/lib/env.ts`); log with Pino (`src/lib/logger.ts`) only from server code, never from Client Components, without secrets.
- UI: always check installed primitives and the official shadcn/ui registry (including partial components/composition) before creating or refactoring any component. Keep the configured Base UI style. Original shadcn/ui components go in `src/components/primitives/` (the CLI's `ui` alias); reusable derivatives/composites go in `src/components/composites/`. Record a reason for custom controls where the registry cannot meet the need. Use CVA for meaningful variants and Tailwind utilities/tokens for layout and states; add custom CSS only when technically necessary, notably the optics layer. Merge classes with `cn` from `@/lib/utils`. Native semantic hosts are valid where no suitable library component is needed.
- Glass components: centralize each reusable component family's glass mounting, updates, cleanup, variants, visual states and interaction adapters; recipes/pages consume these APIs rather than assembling bespoke surfaces. Centralize optical algorithms, materials, geometry, readiness and resources in the shared engine; keep state/ARIA/keyboard/focus with the owning component library/router. Do not create duplicated engines or wrappers without a concrete need.
- Website animation: use `m` from `motion/react-m` under `LazyMotion` with `strict`, the smallest appropriate feature bundle and deliberate async loading; avoid full `motion` components. Preserve reduced motion, initial rendering and optical sync; measure initial and deferred chunks. Evaluate the current dnd-kit React API, legacy packages and alternatives by gesture; adopt only where it fits and avoids duplicate gesture ownership, never force sortable onto navigation selection. See `docs/architecture.md` for targets and official sources.
- Static export limits apply: no request-time server features (route handlers that read the request, cookies, headers, rewrites, redirects, server actions, default image optimization). Browser APIs run only in client effects.
- Consult current official sources and stable channels before changing stack/APIs. Apply compatible improvements within authorized scope; record source, reason, and outcome in `docs/setup.md`. Do not automatically migrate major versions or services.
- `PRODUCT.md` owns scope; `docs/architecture.md`, structure and decisions; `docs/design.md`, interface; `docs/onboarding.md`, preparation; `docs/quality.md`, checks. Update the responsible document with each change without duplicating rules.
- Memory: this file and the documents above are the canonical index; details are retrieved on demand. Durable memories carry their source, last verification, and invalidation trigger. Recheck conflicts against current code and authoritative decisions; update or retire superseded entries. See `docs/setup.md`.

## Tools and style

- **Ponytail:** installed plugin at `full` intensity for coding. `stop ponytail` disables the mode.
- **Caveman:** concise conversation in the user's language, preserving clarity and full explanations when requested. Code, documentation, and commits use normal wording. `stop caveman` disables the style.
- **Superpowers:** use relevant skills and scale the workflow to scope. Explicit instructions and already authorized execution take precedence over repeated approvals.
- **Context7:** query current documentation for APIs, libraries, and setup. Resolve the identifier and query one concept at a time. Never send secrets or private code. If unavailable, use official sources and record the limitation.
- **RTK:** use supported commands. With an active native hook, avoid double wrapping; without a hook, prefix supported commands. Use `rtk proxy <command>` for original output.
- **Graphify:** use an existing graph when useful for structural questions. Record outdated/incomplete evidence; do not invent relationships. Exclude secrets, dependencies, vendored skills, and generated files.
- **LLMs:** preserve the authorized native client, main model, and authentication, including Graphify and Caveman. Without an authorized selection policy, subagents use the session model. Specify model and effort in supported controls. Do not silently change providers or enable paid APIs or proxies.

Verify installation and discovery before relying on a tool. An absence requires a record or an officially supported alternative; a written preference does not install a plugin.

## Skills for this website

Project skills live in `.claude/skills/` (copies tracked by `skills-lock.json`).

- `impeccable`: design direction, critique and polish for every interface change; reads `PRODUCT.md` and an optional `DESIGN.md`.
- `modern-web-guidance`: search current web-platform practice at the start of HTML/CSS/client-side JS work (dialogs, forms, layout, motion, accessibility, performance). Use it together with `web-design-guidelines`: guidance first while building, guidelines review before completing UI changes.
- `web-design-guidelines`: interface and accessibility review.
- `shadcn`: inspect `components.json`, base library, tokens and existing primitives before adding or changing components; preserve customizations and accessibility.
- `vercel-react-best-practices`: when writing/reviewing React/Next.js, data, and performance.
- `vercel-composition-patterns`: for concrete composition and component API decisions.
- `writing-guidelines`: documentation and prose review.
- `vercel-react-view-transitions`: requested transitions compatible with the versions in use; respect reduced motion.
- `next-dev-loop`: runtime and browser feedback after Next.js changes, after checking its preflight (Next.js 16.3+, Turbopack, `agent-browser` on PATH, endpoint tools).
- `next-bundle-optimizer`: evidence-based bundle audit; apply fixes only within the authorized request.
- `find-skills`: discovery when a concrete capability is missing.
- `vercel-optimize`, `deploy-to-vercel`, `vercel-cli-with-tokens`: installed per the catalog; they apply only if the project adopts Vercel. The chosen host is GitHub Pages.

Installing skills does not execute their actions. Do not force animations, caching, deployment, or architecture changes just because a skill is available.

## Project capabilities

- Security review: use the reusable prompt recorded in `docs/quality.md` for repository baselines or precise diffs. Keep review read-only and reports private by default; trace reachable trust boundaries, redact evidence, and distinguish confirmed findings from hypotheses. No findings is not a security guarantee.
- Not adopted (reasons in `docs/setup.md`): PostgreSQL guidance, `gh-fix-ci`, `differential-review`, Sentry MCP.

Distinguish configured files, client discovery, and successful live execution. Tool availability does not authorize publishing, external messages, issue mutations, or account changes.

## Git and collaboration

- Do not push. Do not add push blockers on `main`, branch/worktree requirements, or `pre-commit`/`pre-push` hooks by default.
- Lint, types, tests, and builds are explicit checks; additional Git settings are added when requested.
- Delegate when requested or through a relevant, supported workflow. Parallel tasks require distinct files and independence within the same wave.
- Use actual host tools; illustrative agent names are not installed capabilities.

## Delegation and review

- Delegate only when context isolation, specialization, or independent parallelism justify coordination; prefer deterministic tools or direct execution for simple tasks.
- Each task receives an objective, minimal context, permitted files, dependencies, mutable resources, acceptance criteria, and checks. One writer per file; the coordinator owns lockfiles, shared configuration, and integration. Isolate or serialize shared ports, build output and services. Parallel reviewers are read-only.
- Check diffs and checks before accepting a worker's result. Respect finite retry, time, and resource limits. Do not estimate savings without measurement.
- Scope review to risk and actual changes. For nontrivial work, use an independent review when available; inspect the exact revision/working tree and connected callers, contracts, and tests. Stop when relevant findings are resolved or explicitly dispositioned, affected checks pass, and coverage and residual risks are recorded.

## Conventions and context

- Imports use `@/*` for `src/*`. Components reach the glass engine only through `@/lib/glass` (`loadGlass`) and `@/hooks/use-glass`.
- Keep files under 350 lines (`quality/max-lines`).
- Pages are Server Components by default; client boundaries stay small and own engine mounting/cleanup.
