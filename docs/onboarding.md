# Local preparation

## Prerequisites

- Node.js 24 (verified with 24.21.0).
- pnpm 12 (the `packageManager` field pins 12.16.1; Corepack or a matching global install).
- Git. No database, accounts or credentials are needed.
- Optional: `agent-browser` 0.31.1+ on PATH, required only by the `next-dev-loop` skill (`npm i -g agent-browser`, then `agent-browser install`).

## First run

```bash
pnpm install
pnpm dev
```

Open the URL printed by `next dev` (port 3000 by default).

Environment variables (names in `.env.example`; none are secret):

- `LOG_LEVEL`: build-time Pino level, default `info`.
- `PAGES_BASE_PATH`: base path for GitHub Pages builds, for example `/liquid-glass-design`. Leave empty locally.

To preview the GitHub Pages build:

```bash
PAGES_BASE_PATH=/liquid-glass-design pnpm build
```

PowerShell:

```powershell
$env:PAGES_BASE_PATH = '/liquid-glass-design'; pnpm build; Remove-Item env:PAGES_BASE_PATH
```

The result is in `out/`. `next start` does not serve a static export; use any static file server rooted at a folder whose `liquid-glass-design/` subfolder contains `out/` to test the base path.

## Database

None. The site is a static export without persistence (see `PRODUCT.md`).

## Verify

```bash
pnpm check
```

Runs lint, typecheck, typed async lint, the rule self-check, unit tests and the static build. Every step works offline from credentials; `next build` downloads Geist through `next/font/google`, so the build needs network access to Google Fonts.

The skill has separate runners in `skills/liquid-glass-design/scripts/` (see its `references/validacao.md`); they are not part of `pnpm check`.

## Agents

Read [AGENTS.md](../AGENTS.md). [CLAUDE.md](../CLAUDE.md) imports the same instructions. Consult [setup.md](setup.md) for local skills, integrations, and configured scopes. Project skills are in `.claude/skills/` and load when Claude Code opens at the repository root.

## Known issues

- `pnpm install` reports unmet `eslint` peers: `eslint-plugin-import`, `eslint-plugin-jsx-a11y` and `eslint-plugin-react` (pulled in by `eslint-config-next` 16.5.1) declare support up to ESLint 9 while the scaffold installs ESLint 10. Lint runs and passes; the warning comes from the upstream preset.