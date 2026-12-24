@AGENTS.md

# CLAUDE.md: Claude Code notes for ESPYRO Base

The line above imports `AGENTS.md`, the binding contract for every agent. This file only adds what is specific to Claude Code. Put shared rules in `AGENTS.md`, not here.

## Start of every session

1. Run `git log -10` and `git status`. That is the change history and the handoff from the previous agent (`AGENTS.md` §10).
2. Uncommitted changes are someone's unfinished work. Read them before editing and do not discard them.
3. The project owner writes in Indonesian. Reply in Indonesian.

## Project state (2026-12-24)

- The application is built, not a docs-only scaffold: `apps/web`, `apps/api`, `packages/shared`, `services/log-parser`, each with its own tests. `README.md` (Indonesian) describes the features and how to run them.
- Read on demand: `PRD.md` (domain), `PRODUCT.md` (users and context), `DESIGN.md` (visual).
- The current design system name is "ESPYRO Ground Control Workspace" (`DESIGN.md`). "The Daylight Flight Chart" in `AGENTS.md` is an older name; follow `DESIGN.md`.
- `espyro-website-main/` is the public landing page kept as a visual reference. It is not part of the pnpm workspace.
- Docker is not installed on the owner's machine. Run the app with `pnpm dev:api:local` (PGlite) plus `pnpm dev:web`.

## Skills in Claude Code

`AGENTS.md` lists Gemini paths. In Claude Code use these instead, through the Skill tool:

| Need | Skill | Installed at | Note |
| :--- | :--- | :--- | :--- |
| UI, UX, frontend | `impeccable` | `~/.claude/skills/impeccable` | Boot it from `apps/web`, not the repo root (see below). Hooks also check UI files after edits. |
| All coding work | `ponytail` | `~/.claude/skills/ponytail` | Always at level `full`. No hook loads it here, so invoke it before writing code. |
| Architecture questions | `graphify` | `~/.claude/skills/graphify` | Graph already exists in `graphify-out/`. |
| UI, copy, code comments | `antislop:antislop` plus the matching `antislop:antislop-*` | plugin `antislop@anti-slop` | Follow the scope gate in `AGENTS.md` §6. |

`impeccable` boot, from `apps/web`:

```powershell
& "$env:USERPROFILE\.claude\skills\impeccable\scripts\impeccable.cmd" context
```

Its craft floor is `~/.claude/skills/impeccable/reference/craft-floor.md`, and operate mode is `reference/operate.md`.

`graphify` (CLI on PATH):

```powershell
graphify query "<question>"
graphify update .   # re-extract code after larger changes, no API key needed
```

`RTK`: a `PreToolUse` hook rewrites Bash commands automatically. It does not cover the PowerShell tool, so type `rtk` yourself there.

## Commands

```powershell
pnpm install
pnpm --filter @espyro/shared build   # needed before dev or typecheck on a fresh clone
pnpm dev:api:local                   # API on PGlite with demo data
pnpm dev:web                         # http://localhost:5173
pnpm typecheck
pnpm test
python -m unittest discover -s services/log-parser/tests -v
pnpm build
```

## After finishing a task

Commit it as described in `AGENTS.md` §10.
