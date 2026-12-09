# Quality

## Commands

| Command | What it proves |
|---|---|
| `pnpm lint` | Official Next.js core-web-vitals and TypeScript presets plus `quality/max-lines` (350) on website code; `skills/`, `.claude/`, `.agents/` and build output are ignored |
| `pnpm typecheck` | `next typegen` generates route types, then `tsc --noEmit` checks strict TypeScript |
| `pnpm lint:typed` | Typed lint of `src/**/*.{ts,tsx}` with `@typescript-eslint/no-floating-promises` and `no-misused-promises` as errors |
| `pnpm lint:rules` | Self-check that the local rules in `eslint-rules/` accept valid and reject invalid samples |
| `pnpm test` | Vitest unit tests in Node for `src/**/*.test.ts` (environment validation, log redaction) |
| `pnpm build` | Static export to `out/` compiles and prerenders every route |
| `pnpm check` | All of the above in that order; run before completing any change |

Run a scoped test with `pnpm test src/lib/env.test.ts`; run `pnpm check` before handing work over. Build for GitHub Pages with `PAGES_BASE_PATH=/liquid-glass-design` to confirm asset paths.

The skill's own checks (`skills/liquid-glass-design/scripts/`, for example `features.test.mjs`, `optics.test.mjs`, browser and benchmark runners) are separate and run only for skill work.

## Baseline rules

- Strict TypeScript and official framework presets.
- A 350-line limit and organization proportional to behavior.
- Server-only logging through Pino at build time; no Pino or environment access from Client Components.
- Environment validation with Zod; errors name the variable without echoing its value.
- No persistence, so the Drizzle guards and data-boundary rule are not enabled (lightweight profile). The `quality/no-direct-console` and `quality/no-direct-data-access` rules ship in `eslint-rules/` for later use.

## Testing strategy

Current tests cover build-time boundaries only: `src/lib/env.test.ts` (default and invalid log level without leaking the value) and `src/lib/logger.test.ts` (structured redaction of tokens, passwords, authorization, cookies and API keys). There are no component, DOM, browser or end-to-end tests yet. Add them with the first interactive flow; glass rendering needs real-pixel checks in a browser, following the skill's `references/validacao.md`, because computed styles and `CSS.supports` do not prove optical output.

UI checks for each interface change: keyboard path and visible focus, contrast over the effective background, reduced motion, reduced transparency, forced colors, and the fallback with optics unavailable. Use `modern-web-guidance` while building and `web-design-guidelines` plus `impeccable` critique before completion.

Typed lint: two focused async rules at `error`, command `pnpm lint:typed`. Measured on this Windows runner (2026-12-09): about 26 s wall time for the repository, versus about 23 s for `pnpm lint`; no compatibility limit observed.

Not applicable yet: SQL/migration checks (no database), CI run evidence (no website workflow), Sentry evidence (not adopted). `next-dev-loop` preflight and `next-bundle-optimizer` audit have not run (see `docs/setup.md`).

Harness: the default Harness2-inspired native method adaptation applies (toolkit prompt 15, `docs/prompts/15-harness-improvement.md` at the toolkit revision in `docs/setup.md`). Re-run the clean-context retrieval smoke case after changing `AGENTS.md`, the docs, skills or memory: give a fresh read-only agent questions about commands, component placement, the skill boundary, the review skills, persistence, the next delivery and the Pages build, and require answers cited from repository files. Initial result and the one documentation fix it triggered are in `docs/setup.md`. A passing smoke case is not a reliability guarantee.

## Review after implementation or fixes

Select review scope by risk and the actual diff. Use independent review for nontrivial work when available. Record the exact target, connected callers/contracts/tests, confirmed findings, and coverage. Add rounds for new evidence or unresolved risk; honor an explicitly requested count without inventing additional cycles.

Finish when relevant findings are resolved or explicitly dispositioned, affected checks pass, and integrated verification and residual risks are recorded. Fixes do not reset an agreed count. Missing independent review or blocked checks remain explicit limitations.

For website changes, also confirm `git status skills/` shows no changes.

## Security review

Reusable prompt: the self-contained "Prompt" block of `docs/prompts/13-security-review.md` in the Vibe Coding Toolkit, revision `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f`. Invocation, pasted into the agent at the repository root:

```text
Read https://raw.githubusercontent.com/soumatheusgomes/vibe-coding-toolkit/7ef68dd7b00ddfc5cd464458855e4ab66dd2128f/docs/prompts/13-security-review.md and execute the entire "Prompt" block in this repository. Use repository mode, preserve my current client/model/authentication, and save a redacted report outside the repository.
```

For a change, replace repository mode with `Use diff mode, base=<ref>, head=<ref>, comparison=endpoint or merge-base, dirty=exclude or include.` To update, review the prompt at a newer toolkit revision and replace the pinned revision here.

The review is read-only, traces entry points through validation to sensitive operations, keeps reports private outside the repository, and separates confirmed findings from hypotheses. The `differential-review` skill is not installed; the prompt falls back to manual tracing. Relevant surfaces for this site: build-time environment, third-party scripts and assets, the playground served as static files, GitHub Actions permissions once a Pages workflow exists, and dependency supply chain. No findings never means the project is secure.

## Dependencies and delivery

Check `pnpm audit --prod` and `pnpm audit`. Investigate advisories and record known risk and available fixes. Passing lint/build does not mean a clean audit. Latest result is in `docs/setup.md`.

Checks are explicit commands. Git hooks, push blockers, and branch requirements are not defaults. Update this document together with scripts and rules that change.
