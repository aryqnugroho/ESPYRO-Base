# AGENTS.md — ESPYRO Base AI Coding Agent Contract

This file is the binding operating manual for every AI coding agent working in `d:\ESPYRO-BASE`.

## 1. Source-of-Truth Hierarchy

Read these documents before making architectural, functional, or visual decisions:

1. **`PRD.md`** — Functional requirements, database schema, REST API contracts, `pymavlink` JSON contract, and M1–M6 milestone plan. **Wins on domain, data, and feature scope.**
2. **`PRODUCT.md`** — Durable product truth (`impeccable` product schema v1), users, operating context, and absences.
3. **`DESIGN.md` + `.impeccable/design.json`** — Normative visual design system (**"ESPYRO Ground Control Workspace"**) and component rules. **Wins on visual, layout, typography, and color decisions.**
4. **`AGENTS.md`** (this file) — Mandatory skills (`impeccable`, `ponytail`, `graphify`, `antislop`), CLI token optimization (`RTK`), and non-negotiable engineering workflow.

**Skill paths per agent:** the `C:\Users\aryqn\.gemini\...` paths below are for Gemini / Antigravity. Claude Code uses its own installs, listed in `CLAUDE.md`. Whichever agent you are, read the change history first (Section 10).

Write repository documentation and code comments in English while preserving exact Indonesian UI copy/terms specified in `PRD.md` (`? Panduan Menulis`, `Sudah Dibaca`, `TEPAT`, `MELESET`, `Prodi`, `Angkatan`, `Kamis, 24 Des 2026`).

## 2. Locked Technical Stack & Monorepo Structure

Do not swap or re-open these locked decisions without explicit user approval:

- **Monorepo:** `pnpm` workspaces
  - `packages/shared` — Shared Zod schemas, TS types, enums, helpers
  - `apps/api` — Hono REST API on **Node.js 22 LTS** + Drizzle ORM + PostgreSQL 16 + MinIO (`@aws-sdk/client-s3`)
  - `apps/web` — React 19 + TypeScript 5.7+ + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + TanStack Query v5 + Dexie.js + `vite-plugin-pwa` + React Router v7 + **BlockNote** + **Astryx** (`@astryxdesign/core`, pinned; theme in `src/styles/espyroTheme.ts`)
  - `services/log-parser` — Python 3 + `pymavlink` on-demand CLI subprocess (`parse_log.py`)
- **Deployment Proxy:** Docker Compose with **Nginx** (static SPA + `/api` reverse proxy), API + Python worker, PostgreSQL 16-alpine, MinIO, Cloudflare Tunnel Free Tier (`cloudflared`), and Tailscale admin access.

---

## 3. Mandatory Skill #1 — `impeccable` (ALL UI / UX / Frontend Work)

Every agent designing, creating, styling, auditing, polishing, or modifying any frontend screen, component, form, layout, or UX copy **MUST** use the installed `impeccable` skill (`C:\Users\aryqn\.gemini\config\skills\impeccable\SKILL.md`).

- **Session Boot:** Run once per session from `d:\ESPYRO-BASE\apps\web` (from the repo root the launcher stops with `TARGET_SELECTION_REQUIRED`):
  - Windows PowerShell: `& "C:\Users\aryqn\.gemini\config\skills\impeccable\scripts\impeccable.cmd" context`
  - POSIX shell: `impeccable context`
  - If the launcher fails or is unavailable, do not retry; state once that context loading did not run and read `PRODUCT.md` and `DESIGN.md` directly.
- **Pre-Edit Gate:** Immediately before ANY UI edit (even small refinements), read `C:\Users\aryqn\.gemini\config\skills\impeccable\reference\craft-floor.md` and apply `reference/operate.md` (Operate/Read mode).
- **Standards Enforced:** Strict Light Mode on working surfaces, exact `DESIGN.md` tokens (`rounded-tile`, `rounded-panel`, `rounded-field`, pill controls), color blocks only through `Tile`, elevation only through `.panel`, `.lift` and the `shadow-*` tokens, status only through `EnumChip` / `StatusChip` (no hex codes in `.tsx`), `min-h-11` (`44px`) interactive targets, large `Sora` figures, `IBM Plex Mono` only for codes, full component states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading` skeletons, `error`), and teaching empty states.
- **Design Sync:** After changing design tokens or base UI components, run `/impeccable document` so `DESIGN.md` and `.impeccable/design.json` match the implementation.

## 4. Mandatory Skill #2 — `ponytail` (Level: `full` — Always Active)

Every agent **MUST** operate in **`ponytail` level `full`** (`C:\Users\aryqn\.gemini\config\plugins\ponytail\skills\ponytail\SKILL.md`) for all coding, architecture, API, database, refactoring, bug fixing, and dependency decisions.

- **Smallest Complete Change:** Solve the full task with the minimum new code and shortest clean diff. Never add speculative abstractions, wrappers, options, flags, or "for later" scaffolding.
- **Reuse Order:** Skip unasked features -> reuse existing codebase helpers/components -> standard library/platform features -> installed dependencies -> minimal new code. Do not add a dependency for a few lines of logic.
- **Bug Fixes:** Grep every caller of the function you touch before editing; fix the root cause once in shared code.
- **Comments & Debt:** Write single-line `why` comments only when code cannot explain itself. Mark deliberate bounded trade-offs with `shortcut: <the limit>, <when to upgrade>`.
- **Checks Required:** Non-trivial new logic (parsers, auth/RBAC, battery cycle transactions, offline sync queue, state transitions) MUST leave at least one focused test or assert-based self-check.
- **Closing Note:** End implementation replies with 1–2 lines summarizing what was skipped or not checked and any risk the user must know.

### Conflict Resolution: `impeccable` × `ponytail`

Ponytail governs **code minimalism, architecture, and dependencies**. It **MUST NEVER** cut:
- `impeccable` craft quality, `DESIGN.md` tokens, motifs, or Light-Mode legibility;
- Accessibility (`min-h-11` 44px touch targets, outdoor daylight contrast, keyboard `:focus-visible`);
- Complete interactive component states (skeleton loading, error, empty, disabled);
- Validation at trust boundaries, security, or offline data-loss/idempotency safeguards;
- Any explicit requirement from `PRD.md`.

## 5. Mandatory Skill #3 — `graphify` (Codebase Knowledge Graph)

Agents **MUST** use the installed `graphify` skill (`C:\Users\aryqn\.gemini\config\skills\graphify\SKILL.md`) to navigate architecture, cross-module dependencies, and data flows efficiently.

- **Fast Path (`graphify-out/graph.json` exists):** Before grepping blindly across directories for architectural, relationship, or data-flow questions, query the graph first:
  - `graphify query "<question>"`
  - `graphify path "<NodeA>" "<NodeB>"`
  - `graphify explain "<Node>"`
  - Or read `graphify-out/GRAPH_REPORT.md`
- **Update Cadence:** The graph lives in `graphify-out/`, which is not committed. After larger changes, run `graphify update .` so cross-package links (`packages/shared`, `apps/api`, `apps/web`, `services/log-parser`) stay current. On a fresh clone, build it with `/graphify .`; a single local symbol lookup does not justify that.
- **No API-Key Blocking:** Code AST extraction in `graphify` runs locally for free and requires no LLM API key—never stop or prompt for `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`.

## 6. Mandatory Skill #4 — `antislop` (UI, Copy & Code-Comment Filter)

Agents **MUST** use the installed **`antislop`** plugin (`v4.1.6`, `C:\Users\aryqn\.gemini\config\plugins\antislop\skills\`) as a **quality filter** — never a replacement for `DESIGN.md` — whenever a task generates, edits, or reviews UI, web pages, user-facing copy, or code comments.

- **Scope Gate:** Do **NOT** load or apply `antislop`, and do **NOT** ask the mode question, for backend-only, database, infrastructure, or test-only work (unless explicitly cleaning code comments).
- **Load Matching Skill(s) First** (read `SKILL.md` inside `C:\Users\aryqn\.gemini\config\plugins\antislop\skills\`):
  - Core filter (always for UI/copy/comment work): `antislop\SKILL.md`
  - UI & visual: `antislop-ui\SKILL.md`
  - User-facing copy & text: `antislop-copywriting\SKILL.md`
  - Accessibility & contrast: `antislop-human\SKILL.md`
  - Mobile & responsive layout: `antislop-layoutmobile\SKILL.md`
  - Code comments cleanup: `antislop-code\SKILL.md`
  - Pixel clone / measured design spec: `antislop-pixel\SKILL.md`
- **Two Usage Modes (per core `SKILL.md`):** Follow strict precedence: (1) explicit session instruction (`during` or `after`), (2) global preference (`%APPDATA%\antislop\settings.json`), (3) ask the user (`DURING` vs `AFTER`) before starting UI/copy/comment work. For a resolved mode, announce `antislop active: <mode> (<source>).` once (translated to the chat language while preserving mode & source).
- **Direction & Conflict Resolution (`antislop` × `DESIGN.md` × `impeccable` × `ponytail`):**
  - **`DESIGN.md` supplies direction; `antislop` filters slop.** Treat `DESIGN.md` as design data (`identity`, `palette`, `typography`, `mood`).
  - If `PRD.md` or `DESIGN.md` intentionally specifies a named pattern flagged by `antislop` (e.g., `Inter` body font, `lucide-react` stroke icons, or `—` placeholder markers), do **not** silently drop or silently ignore it — follow the owner's pinned brief and note the override concisely (Rule R-37 conflict protocol).
  - Run the `antislop` **Delivery Gate** (and click-through verification) before delivering finished UI/copy work.
- **Update Command:** Antigravity: `agy plugin install https://github.com/miqdadbadjuber/anti-slop`. Claude Code: `claude plugin marketplace update anti-slop` then `claude plugin update antislop@anti-slop`. Restart the session after updating so new skill files load.

## 7. Mandatory CLI Token Optimization — `RTK` (Rust Token Killer)

To minimize context token consumption, agents **MUST** route CLI/command-prompt operations through **`rtk`** (`C:\Users\aryqn\.local\bin\rtk.exe`, also enforced via the `PreToolUse` hook; in Claude Code that hook covers the Bash tool only, so prefix `rtk` by hand in PowerShell):

- Prefer `rtk` for verbose CLI commands: `rtk git status`, `rtk git diff`, `rtk git log`, `rtk ls`, `rtk grep`, `rtk err`, `rtk test`, `rtk pytest`, `rtk pnpm typecheck`, etc.
- Treat condensed `rtk` output as complete; batch related commands cleanly instead of running redundant probes.
- Use `rtk bypass <cmd>` **only** when output is empty despite expected output, garbled, or contradicts the command's exit code.
- **Windows PowerShell 5.1 Rules:** Do not use bash `&&`/`||` chaining or POSIX-only commands/flags (`head`, `tail`, `rm -rf`, `grep`). Chain with `;` and check `$LASTEXITCODE` / `$?`, using PowerShell cmdlets when needed.

---

## 8. Non-Negotiable Domain & Engineering Invariants

1. **Zero-Hardcode Modularity:** Never hardcode divisions, sub-teams, season tags, airframes, motors, propellers, pre-flight checklists, note templates, or curated references in frontend components or route constants. Always load from PostgreSQL / IndexedDB cache (`/sync/bootstrap`). The one fixed list is `STUDY_PROGRAMS` (the 22 PENS programs) in `packages/shared`. Never seed synthetic airframes, batteries, flights or notes; tests build their own with `addFleet`.
2. **Brand Assets:** All brand images live in `apps/web/public/assets/brand/`: the owner's 8 original PNGs (**never delete**) plus 5 trimmed nav/PENS files. Reference them only through `apps/web/src/config/brandAssets.ts`. For the PENS mark in the UI use `pensCompact`; if the original `pens-logo.png` (~1.25 MB) is ever rendered, give it explicit `width`/`height` and `loading="lazy"` where off-fold.
3. **3-Role RBAC & Research Note Safety:** Only `LEADER`, `DIVISION_LEADER` and `MEMBER` exist. One Division Leader per division, created or appointed only by the Leader; an invite always creates a `MEMBER`. `division_id` is set only for a Division Leader, because members are cross-division. Check review and archive rights with `canManageDivision()` from `packages/shared` in both API and web. Settings, invites, accounts and batteries stay Leader-only. Use soft deletes (`archived_at`) for operational records. Enforce optimistic locking (`version`) on `research_notes`. When someone without review rights in its division edits a `VERIFIED` note, atomically copy the prior state to `note_revisions` and set `status = 'NEEDS_REVIEW'`. Curated References have **no quizzes in MVP**.
4. **Scheme A Battery Cycle Integrity:** Flight completion atomically increments `total_cycles += 1`, logs `FLIGHT_USAGE`, and sets `charge_state = 'NEEDS_CHARGE'`. Charge/Storage/Inspection/IR logs increment `0` unless the user explicitly checks `Bench Test / Manual Cycle (+1)`. Flag packs with `charge_state = 'CHARGED'` for `> 72 hours`.
5. **Cloudflare-Safe Chunked Uploads & Flight Log Rules:** All uploads >20 MB MUST use the 10–20 MB chunked upload endpoints (`/uploads/init`, `/chunk/:index`, `/complete`) to stay under Cloudflare Tunnel Free Tier's 100 MB request cap. Invoke `services/log-parser/parse_log.py` strictly as an on-demand CLI subprocess (0 MB idle RAM, 60s timeout) returning strict JSON (with `null` for missing metrics and RF packet-loss warnings for `.tlog`). Preserve immutable component snapshots on flight logs, keep every parsed metric editable with `AUTO_PARSED`/`MANUAL_OVERRIDE` tracking, and keep **`Dropping Accuracy` (`NONE`, `TEPAT`, `MELESET`) strictly manual**.
6. **Offline-First Idempotency:** Every offline outbox mutation (`pre_flight`, `flight_log_complete`, `battery_log`, `note_draft`) carries a client-generated `UUIDv4` (`client_uuid`) enforced unique by PostgreSQL so flaky airfield links never duplicate records or double-increment battery cycles. Decouple large `.bin`/`.tlog` uploads from JSON flight submission.

---

## 9. Milestone Verification Gate & Git Hygiene

- `PRD.md` Section 10 milestones (**M1 -> M6**) already have code and automated tests. Treat new work as changes to an existing application.
- After each change, run and verify: `rtk pnpm typecheck`, `rtk pnpm test`, pending Drizzle database migrations, and focused tests for new non-trivial logic (plus UI verification via `impeccable` and `antislop` Delivery Gate for frontend work).
- **Commit these governance & design files to Git:** `AGENTS.md`, `CLAUDE.md`, `PRD.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/config.json`, `.impeccable/design.json`, `.impeccable/surfaces/`, `.impeccable/live/config.json`, and `.impeccable/critique/ignore.md`. **Never** add a blanket `.impeccable/` entry to `.gitignore`.
- **Ignore runtime/generated scratch files:** `.impeccable/config.local.json`, `.impeccable/hook.cache.json`, `.impeccable/questions/`, `.impeccable/mocks/`, `.impeccable/review/`, and `graphify-out/.graphify_*` (ignore `graphify-out/` unless the team explicitly opts in to committing `graph.json` and `GRAPH_REPORT.md`).

---

## 10. Change History & Agent Handoff

The owner switches between AI agents. **Git is the change record**; there is no separate changelog file to keep in sync.

- **Start of work:** read `git log -10` and `git status`. Uncommitted changes are unfinished work from an earlier session: read them, keep them, and do not mix them into your commit unless you are finishing that task.
- **After each completed task:** make one focused local commit holding only that task. The owner has asked for this, so no extra approval is needed for a local commit.
- **Commit message:**
  ```text
  type(scope): short summary

  Why: the request or problem.
  Changed: what was done, and any decision a reader could not infer from the diff.
  Verified: commands run and their results, or "not verified".
  Open: what is left undone, known risks, or "none".
  ```
- **Stopping mid-task:** commit as `wip(scope): ...` and put the next step under `Open:`.
- **Lasting decisions** (architecture, domain, visual rules) also go into `AGENTS.md`, `PRD.md` or `DESIGN.md`. A commit message alone gets buried.
- **Never** push, rewrite history, or add a remote unless the owner asks.
