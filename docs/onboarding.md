# Local preparation

## Prerequisites

- Node.js 24. See [local setup evidence](setup.md#local-browser-preflight-2026-12-11) for the verified version.
- pnpm 12 (the `packageManager` field pins 12.16.1; Corepack or a matching global install).
- Git. No database, accounts or credentials are needed.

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
PAGES_BASE_PATH=/liquid-glass-design node scripts/verify-export.mjs out
```

PowerShell:

```powershell
$previousPagesBasePath = $env:PAGES_BASE_PATH
$env:PAGES_BASE_PATH = '/liquid-glass-design'
try {
    pnpm build
    if ($LASTEXITCODE -eq 0) { node scripts/verify-export.mjs out }
} finally {
    $env:PAGES_BASE_PATH = $previousPagesBasePath
}
```

The result is in `out/`. `next start` does not serve a static export; serve the contents of `out/` at `/liquid-glass-design/` with a static file server to test the base path. See [LGD-HARDENING-01 validation](tasks/liquid-glass-hardening/validation.md#v2--comandos-e-ci-do-website-raiz-do-repo) for the root export, the isolated site and the assembled Pages artefact.

## Database

The site is a static export with no database or server-side persistence. See [browser preferences in the architecture](architecture.md#data-and-migrations).

## Verify

```bash
pnpm check
```

Checks that the website can build independently of the skill. It then runs lint, typecheck, typed async lint, the rule self-check, unit tests and the static build. The build fetches Geist through `next/font/google` and requires network access to Google Fonts.

The skill has separate runners in `skills/liquid-glass-design/scripts/` (see its `references/validacao.md`); they are not part of `pnpm check`.

## Assemble the Pages playground locally

Build the standalone export with `pnpm build`. In dev and this export, the Playground links to the skill’s run instructions.

For the Pages variant, install and test the skill separately. Verify the archive digest and extract the tested artifact into a temporary directory. Use that directory as the assembly input.

```sh
export PAGES_BASE_PATH=/liquid-glass-design
SKILL_PLAYGROUND_URL="$PAGES_BASE_PATH/skill/playground/index.html" pnpm build
node scripts/assemble-skill-playground.mjs /path/to/validated/liquid-glass-design out
node scripts/verify-export.mjs out
```

Serve the export at `$PAGES_BASE_PATH`. Follow the Playground link and select Photo to verify the asset loads. The static browser check accepts the same URL and the variant name `assembled`.

## Optional browser tools

The `next-dev-loop` workflow uses `agent-browser` 0.31.1+ on PATH. The standalone skill browser runners use Playwright through `LG_PLAYWRIGHT` when the package is installed outside the repo. On the configured Ubuntu machine, activate it in each new terminal:

```bash
source ~/.local/share/liquid-glass-design/playwright/env.sh
```

Use Node 24 for CI parity. If the shell defaults to another version, the installed `fnm` runtime can start the site with `fnm exec --using=24.22.2 pnpm dev`. See the [local browser preflight](setup.md#local-browser-preflight-2026-12-11) for verified browser versions and the Next.js MCP result.

## Agents

Read [AGENTS.md](../AGENTS.md). [CLAUDE.md](../CLAUDE.md) imports the same instructions. Consult [setup.md](setup.md) for local skills, integrations, and configured scopes. Project skills are in `.claude/skills/` and load when Claude Code opens at the repository root.

## Known issues

- `pnpm install` reports unmet `eslint` peers: `eslint-plugin-import`, `eslint-plugin-jsx-a11y` and `eslint-plugin-react` (pulled in by `eslint-config-next` 16.5.1) declare support up to ESLint 9 while the scaffold installs ESLint 10. Lint runs and passes; the warning comes from the upstream preset.
