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
| `pnpm check` | Runs the site boundary guard, then the lint, type, test and build commands above in order |

Run a scoped test with `pnpm test src/lib/env.test.ts`. Use `pnpm check` for website implementation and integration. For a documentation-only review or edit, verify links, commands, consistency, scope and the diff. Keep the same `PAGES_BASE_PATH` for both build and structural verification. See [onboarding](onboarding.md#first-run) for the preview commands.

The skill's own checks (`skills/liquid-glass-design/scripts/`, for example `features.test.mjs`, `optics.test.mjs`, browser and benchmark runners) are separate. Run them for skill work; cross-project changes require both independent suites plus integration validation. Website checks alone do not approve the skill. The active hardening task specifies the full [validation matrix](tasks/liquid-glass-hardening/validation.md). CI must test the actual revision/artefact, not treat discovery/install as proof of optical or functional correctness.

## Baseline rules

- Strict TypeScript and official framework presets.
- A 350-line limit and organization proportional to behavior.
- Server-only logging through Pino at build time; no Pino or environment access from Client Components.
- Environment validation with Zod; errors name the variable without echoing its value.
- No database or server persistence. The lightweight profile leaves the Drizzle guards and data-boundary rule disabled. The `quality/no-direct-console` and `quality/no-direct-data-access` rules ship in `eslint-rules/` for later use.

## Testing strategy

Baseline source inspection (2026-12-10): website unit tests include environment/logger, glass target selection, optics, motion, playground config and docs navigation. Skill has separate unit and browser/feature/GPU/pages runners and historical benchmark evidence. The website deployment workflow exists and runs `pnpm check` plus export verification; the skill workflow checks discovery/install from the remote repository. The runtime suites must run and validate the exact candidate locally or in CI before publication. These are source observations, not fresh passing results. Browser/E2E coverage of all real website interactions, frame-level optical evidence and isolated distribution must be established by the hardening task.

The [candidate workflow](../.github/workflows/validate-skill-candidate.yml) installs the packed skill independently and runs the browser suites without publishing it. The Pages workflow checks the digest before assembly. For a served website export use `node scripts/website-check.mjs <base-url> standalone|assembled` with `LG_PLAYWRIGHT`. It also runs the engine regressions in `scripts/website-regressions.mjs`: velocity of a released drag, worker failure, exit from the GPU, and lens pixels at 125% and 150%.

UI checks for each interface change: desktop/mobile and relevant breakpoints, light/dark/system themes, keyboard/touch, visible focus, contrast over the effective background, reduced motion, reduced transparency, forced colors, failure and the fallback with optics unavailable. Use `modern-web-guidance` before/during HTML/CSS/JS work, shadcn registry and React/composition guidance while building, then `web-design-guidelines` plus `impeccable` critique before completion. Use real browser interaction and pixels (including sequences during motion); computed styles, UA and `CSS.supports` are not optical proof. Validate the playground(s), lifecycle and teardown, regressions and actual target contexts.

For all glass work, require zero known unresolved defects in scope, actively investigate undocumented risks, and record tests, baseline/candidate metrics, evidence, coverage and limitations. Do not hide bugs by weakening tests or optics. No absolute bug-free claim. Audit architecture and dependency boundaries and record the shadcn candidate/composition decision per relevant component; verify the Motion lazy path and drag decision for website changes. For a full cross-project delivery, require independent review of both projects and their integration; if unavailable, record it as an unmet gate, not a pass.

Typed lint: two focused async rules at `error`, command `pnpm lint:typed`. Measured on this Windows runner (2026-12-09): about 26 s wall time for the repository, versus about 23 s for `pnpm lint`; no compatibility limit observed.

Not applicable: SQL/migration checks (no database), Sentry evidence (not adopted). Workflow existence is not run evidence. Recheck actual CI runs and `next-dev-loop` preflight / `next-bundle-optimizer` audit status (see `docs/setup.md`); record new evidence only when executed.

Harness: the default Harness2-inspired native method adaptation applies (toolkit prompt 15, `docs/prompts/15-harness-improvement.md` at the toolkit revision in `docs/setup.md`). Re-run the clean-context retrieval smoke case after changing `AGENTS.md`, the docs, skills or memory: give a fresh read-only agent questions about commands, component placement, the skill boundary, the review skills, persistence, the next delivery and the Pages build, and require answers cited from repository files. Initial result and the one documentation fix it triggered are in `docs/setup.md`. A passing smoke case is not a reliability guarantee.

## Review after implementation or fixes

Select review scope by risk and the actual diff. Use independent review for nontrivial work when available; for LGD-HARDENING-01 it is an explicit acceptance gate. Record the reviewed candidate revision, connected callers, contracts, tests, findings and coverage. If a later correction changes the evidence, behavior or contract reviewed, repeat the affected checks and obtain an updated independent review when it is an acceptance gate.

Finish when relevant findings are corrected and regression-tested or shown not applicable with evidence, affected checks pass, and integrated verification and residual risks are recorded. Fixes do not reset an agreed count. Missing required independent review or blocked checks remain explicit unmet gates. A known defect in scope is not closed by disposition alone; any proposed exception requires owner decision.

For website-only changes, confirm `git status skills/` shows no changes (accounting for pre-existing user changes). For skill-only changes verify the website is untouched. For an explicitly cross-project task, review separate diffs, validate each in isolation and verify the final distribution without code dependencies across the boundary.

## Security review

Reusable prompt: the self-contained "Prompt" block of `docs/prompts/13-security-review.md` in the Vibe Coding Toolkit, revision `7ef68dd7b00ddfc5cd464458855e4ab66dd2128f`. Invocation, pasted into the agent at the repository root:

```text
Read https://raw.githubusercontent.com/soumatheusgomes/vibe-coding-toolkit/7ef68dd7b00ddfc5cd464458855e4ab66dd2128f/docs/prompts/13-security-review.md and execute the entire "Prompt" block in this repository. Use repository mode, preserve my current client/model/authentication, and save a redacted report outside the repository.
```

For a change, replace repository mode with `Use diff mode, base=<ref>, head=<ref>, comparison=endpoint or merge-base, dirty=exclude or include.` To update, review the prompt at a newer toolkit revision and replace the pinned revision here.

The review is read-only, traces entry points through validation to sensitive operations, keeps reports private outside the repository, and separates confirmed findings from hypotheses. The `differential-review` skill is not installed; the prompt falls back to manual tracing. Relevant surfaces for this site: build-time environment, third-party scripts and assets, the playground served as static files, permissions and artefact boundaries in the Pages and skill GitHub Actions workflows, and dependency supply chain. No findings never means the project is secure.

## Dependencies and delivery

Check `pnpm audit --prod` and `pnpm audit`. Investigate advisories and record known risk and available fixes. Passing lint/build does not mean a clean audit. Latest result is in `docs/setup.md`.

Checks are explicit commands. Git hooks, push blockers, and branch requirements are not defaults. Update this document together with scripts and rules that change.
