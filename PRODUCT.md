# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

- **Monorepo:** `pnpm` workspaces (`packages/shared`, `apps/api`, `apps/web`, `services/log-parser`)
- **Frontend:** React 19, TypeScript 5.7+, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), TanStack Query v5, Dexie.js (IndexedDB), `vite-plugin-pwa` (Workbox `generateSW`), React Router v7, **BlockNote** (rich block editor), `lucide-react`, `qrcode.react`, `html5-qrcode`
- **Backend API:** Hono on **Node.js 22 LTS** + Zod validation
- **Database & Storage:** PostgreSQL 16 + Drizzle ORM; MinIO (S3-compatible via `@aws-sdk/client-s3`, drop-in swappable to Cloudflare R2 / Backblaze B2 via `.env`)
- **Log Parser Worker:** Python 3 + `pymavlink`, invoked as an on-demand CLI subprocess (0 MB idle RAM, 60s timeout)
- **Self-Hosted Deployment:** Docker Compose running **Nginx** (static Vite SPA + `/api` reverse proxy), API + Python worker container, PostgreSQL 16-alpine, MinIO, Cloudflare Tunnel Free Tier (`cloudflared`), and Tailscale mesh VPN for developer/admin access

## Users

ESPYRO Base serves the closed, active internal team of **ESPYRO — UAV Research Team, Politeknik Elektronika Negeri Surabaya (PENS)**, spanning two divisions, Fixed Wing and LELA (Long Endurance Low Altitude), plus any divisions added later through the UI. There is no General division: every member reads the research notes of all divisions.

Each division works in four sub-teams:

- **Mechanical:** airframe, aerodynamics, manufacturing, launcher.
- **Electrical:** power, wiring, propulsion, flight controller hardware.
- **Programming:** autopilot, ground control station, telemetry, computer vision.
- **Official:** non-technical work such as team reports, branding and sponsorship.

Access follows a **3-role RBAC model**:

- **Leader (1 active team leader):** Manages invite links, member accounts, Division Leader appointments, annual Leader handover, modular master data (divisions, sub-teams, tags, airframes, motors, propellers, checklists, templates, references), soft deletes (`archived_at`), and research note validation/restoration in every division.
- **Division Leader (at most 1 per division: Fixed Wing and LELA today):** Does everything a Member does, and reviews, restores and archives Research Notes and archives Flight Logs **of their own division only**. No access to Settings, invites, accounts or battery registration. The account is created or appointed by the Leader in Crew, never through an invite link. Appointing a new one returns the previous one to Member.
- **Member (all active team members):** Belongs to no division, because members work across divisions. Views all Research Notes of every division (including `Draft`), References, Flight Logs, and Battery Logs; creates and edits Research Notes; submits Pre-Flight, Post-Flight, and Battery Charge/Health logs; tracks personal Reference read states; edits own profile.

Users operate across two distinct scenes:
- **Lab desktop workstation:** Writing and reviewing BlockNote R&D documentation, analyzing parsed flight logs, inspecting battery timelines, and maintaining modular catalogs.
- **Outdoor airfield mobile device:** Completing pre-flight checklists, scanning battery QR labels, and recording post-flight or charge entries under direct sunlight with flaky or zero internet connectivity.

## Product Purpose

ESPYRO Base is a closed, authentication-gated internal engineering hub, knowledge base, and UAV flight/asset operations Progressive Web App (PWA). It acts as the team's single source of truth across academic cohorts to solve two recurring UAV team bottlenecks:

1. **Knowledge loss during annual regeneration** when senior cohorts graduate.
2. **Fragmented flight and battery telemetry logs** scattered across devices, chats, and unlinked files.

## Positioning

ESPYRO Base is the private operational counterpart to the public showcase site (`https://espyro.vercel.app/`). Unlike generic wiki or spreadsheet tools, it combines zero-hardcode database-driven UAV modularity, offline-first airfield PWA resilience, Cloudflare-safe chunked ArduPilot `.bin`/`.tlog` log parsing with full manual override, Scheme A anti-double-counting battery cycle tracking, and a 4-state peer-visible verified knowledge base tailored specifically to student UAV operations.

## Operating Context

- **Self-hosted infrastructure:** Runs on a recycled lab PC hardened with BIOS `Restore on AC Power Loss: Power On`, Docker `restart: unless-stopped`, and daily automated `pg_dump` + `rclone sync` backups to Google Drive or Cloudflare R2.
- **Network constraints:** Exposed operationally via Cloudflare Tunnel Free Tier (100 MB per-request upload ceiling; all uploads >20 MB must use 10–20 MB chunked endpoints). Developer and admin access (SSH, Docker logs, PostgreSQL, MinIO Console) runs over Tailscale mesh VPN.
- **Field conditions:** Flying fields frequently lack reliable cellular signal, and the lab PC may temporarily lose power. Pre-flight checks, flight logs, battery logs, and note drafts must work offline and sync idempotently on reconnection.
- **Annual handover ritual:** Once per cycle, the outgoing Leader transfers the `LEADER` role cleanly to the incoming Leader and archives graduated accounts without deleting historical attribution.
- **Bilingual UI convention:** Indonesian for guidance, placeholders, descriptions, and operational copy (e.g., `? Panduan Menulis`, `Sudah Dibaca`, `TEPAT`, `MELESET`, `Prodi`, `Angkatan`, `Kamis, 24 Des 2026`), paired with English for navigation labels, statuses, and aviation/engineering terminology.

## Capabilities and Constraints

- **Zero-Hardcode Modularity:** Divisions, sub-teams, season/topic tags, airframes (with default motor and propeller autofill), motors, propellers, division-specific pre-flight checklists, note templates, and curated references are all database-driven and editable via the Leader web UI with no source-code edits required.
- **Invite-Only Auth & Offline Session Persistence:** Unauthenticated users can access only `/login` and `/register?token=<invite_token>`. Leader generates single-use or multi-use invite links with expiration and immediate revocation. Local authentication uses **`username` + `password`** (email is optional/nullable in DB and omitted from registration). Registration captures `Full Name`, unique `Username`, unique `NRP`, study program (`Prodi`, one of 22 PENS programs in a dropdown), `Batch/Cohort` (`Angkatan`), and `Password`. It asks for no division and always creates a `MEMBER`. 30-day persistent sessions use `HttpOnly`, `SameSite=Lax` refresh cookies + short-lived JWT access tokens, with minimal user attribution (`id`, `username`, `fullName`, `role`, `division`) cached in IndexedDB for offline drafts.
- **Dashboard (Operations Home):** Quiet sync state in the top navbar (top banner shown **only** when `OFFLINE`, `SYNCING`, or drafts are pending). A yellow hero greets the member by name and says in one sentence what needs attention, with `Start Pre-Flight` as the main action and `New Note` beside it. Four season figures sit in tiles of different size and color, the largest holding total air time and one bar per recent flight. Below: `Perlu Perhatian` (active flights and battery alerts) + `Penerbangan Terakhir` on the left, and `Menunggu Review` (`Draft` and `Needs Review`; all divisions for the Leader, their own for a Division Leader) + `Catatan Terbaru` on the right.
- **Knowledge Base:**
  - *Research Notes:* BlockNote JSON stored in PostgreSQL `JSONB`, `/` slash commands, clipboard image paste (`Ctrl+V`) auto-uploaded to MinIO, file attachments (PDF, wiring diagrams, CAD/STL, ArduPilot `.param`), persistent `? Panduan Menulis` dialog, a note list shown as cards grouped by division, editable templates, filters by division, sub-team and status, metadata showing Original Author + creation date and Last Editor + updated timestamp. 4-state workflow: `Draft` (immediately visible to all members), `In Progress`, `Verified`, and `Needs Review`. Editing a `Verified` note without review rights in its division automatically snapshots the prior JSON into `note_revisions` and transitions status to `NEEDS_REVIEW`. Offline sync uses optimistic locking (`version`) with a side-by-side manual conflict resolution modal.
  - *Initial content:* the seed ships 19 notes (8 LELA, 11 Fixed Wing) written from the KRTI 2026 progress report and proposals, with 34 figures and 2 STL models. They live in `apps/api/src/db/seedNotesContent.ts` and `apps/api/seed-assets/`, so a new server gets them from `db:seed`. Re-seeding never overwrites a note the team edited or archived. Notes whose sources disagree start as `Needs Review` with the reason.
  - *Initial account and data:* the seed creates the real team Leader account (`SEED_LEADER_*` in `.env`), who is the author of the 19 notes, plus divisions, sub-teams, tags, checklists, templates and 2 official reference links. It creates no airframes, batteries or flights: Hangar and Batteries start empty until the team registers real hardware.
  - *Curated References:* UI-editable external playbook (heavily featuring official ArduPilot docs) organized by customizable categories with ESPYRO internal caveat notes and personal `"Sudah Dibaca"` toggles. **Explicit MVP constraint: no LMS quizzes.**
- **2-Stage Modular Flight Log & `pymavlink` Parser:**
  - *Pre-Flight (`IN_FLIGHT`):* Select airframe (auto-fills default motor/propeller, overridable), select battery (dropdown or QR scan), record pre-takeoff voltage, complete dynamic division checklist; marks battery `IN_FLIGHT`.
  - *Post-Flight (`COMPLETED`):* Stores immutable component snapshots so future hardware swaps never alter historical logs. Supports chunked `.bin`/`.tlog` upload to permanent MinIO storage (`YYYY-MM-DD_<AIRFRAME>_FL-<ID>.bin`) parsed by `parse_log.py`, or manual-only submission. Every parsed metric remains manually editable—especially **Power Consumption (`mAh`)**—recording `AUTO_PARSED` vs. `MANUAL_OVERRIDE` and showing an RF packet-loss accuracy warning for `.tlog`.
  - *Strictly manual field:* **`Dropping Accuracy`** (`NONE` displayed as `-`, `TEPAT`, `MELESET`) is never auto-parsed.
- **Battery Log & Lifecycle Tracker (Scheme A — Anti-Double-Counting):**
  - Registry for Li-Ion (e.g., custom 21700 6S4P) and Li-Po packs with printable QR codes linking to `/batteries/:id/quick-log`.
  - Completing a Flight Log atomically increments `total_cycles += 1`, appends a linked `FLIGHT_USAGE` event, and sets `charge_state = 'NEEDS_CHARGE'`.
  - Standard Charge/Storage/Inspection/IR logs record final voltage, cell voltages, and IR (mOhm) with `cycle_increment = 0`.
  - Explicit `Bench Test / Manual Cycle (+1)` toggle is required to increment cycles outside a flight.
  - Any pack in `CHARGED` state for `> 72 hours` triggers a storage-voltage alert.
- **Offline-First Sync Engine:** App shell cached via `vite-plugin-pwa`; lightweight master catalogs synced to IndexedDB via `GET /sync/bootstrap`; append-only flight/battery mutations and note drafts queued in Dexie.js outbox with client-generated `UUIDv4` (`client_uuid`) enforced unique by the backend. Large `.bin`/`.tlog` uploads are decoupled and deferred until lab Wi-Fi is available.

## Brand Commitments

- **Product name:** ESPYRO Base (ESPYRO, UAV Research Team, PENS).
- **Visual identity:** The palette, the logo and the yellow four-point star are shared with the public site (`https://espyro.vercel.app/`) and fixed. The shapes are the app's own: since 2026-12-25 the owner wants a rounded bento of flat color tiles, notched corners, pill controls and large numerals, because the earlier sharp chart look felt dated in daily use. `DESIGN.md` (**ESPYRO Ground Control Workspace**) holds the rules. Marketing overhead (`lenis` scroll-jacking, `three`/`Aircraft3D`, slow `800ms` reveals) stays excluded.
- **Official brand assets:** All 8 original PNG files remain preserved in `apps/web/public/assets/brand/`, joined by pre-trimmed horizontal lockups and lightweight PENS mark synced from `espyro-website-main/public/brand/` (`nav-mark.png`, `nav-mark-white.png`, `nav-word-navy.png`, `nav-word-white.png`, `pens-compact.png`). Top Navbar uses `nav-mark.png` + `nav-word-navy.png`; Login/Register Hangar hero uses `nav-mark-white.png` + `nav-word-white.png` (`fetchPriority="high"`); printable QR labels use trimmed `espyro-logo-full-original-black.png`.
- **Experience & feedback standards:** Balanced desktop density (`max-w-[1280px]` operational hub; `max-w-[880px]` Notion-style reading sheet), shape-matched shimmer skeletons, non-blocking clear feedback banners, a round arrow in a notched corner on cards that open something, `PageBreadcrumb` (`Kembali` + breadcrumb) on every sub-page, and teaching empty states with a single actionable next step. All core `PRD.md` features (zero-hardcode modularity, username-only local auth, 3-role RBAC, offline-first Dexie outbox idempotency, chunked `.bin`/`.tlog` upload + manual `Dropping Accuracy`, Scheme A battery integrity, and BlockNote 4-status Knowledge Base with no MVP quizzes) remain completely intact.

## Evidence on Hand

- **Authoritative specification:** `PRD.md` at the repository root.
- **Official brand PNG assets currently at `d:\ESPYRO-BASE\`:**
  - `espyro-logo.png` (49 KB)
  - `espyro-logo-black.png` (47 KB)
  - `espyro-logo-white.png` (44 KB)
  - `espyro-typograph.png` (130 KB)
  - `espyro-typograph-black.png` (109 KB)
  - `espyro-logo-full-original.png` (321 KB)
  - `espyro-logo-full-original-black.png` (228 KB)
  - `Logo-PENS_HD.png` (1.25 MB — requires explicit `width`/`height` attributes and `loading="lazy"` or an optimized web copy preserving aspect ratio)
- **Known absences (do not fabricate):** No sample ArduPilot `.bin`/`.tlog` logs, real flight telemetry records, battery cycle histories, production member profiles, or testimonials exist in the repository yet. The seeded Knowledge notes hold design figures and calculator results from the team's own documents, not flight-test data. The original proposals stay out of Git (`docs/sumber-internal/`, git-ignored) because they contain ID card scans and contact details. The seed holds no synthetic operational records; test data belongs in the automated tests. Future work must never invent factual claims or operational records.

## Product Principles

1. **Zero-Hardcode Modularity:** Operational lists, airframes, hardware components, checklists, templates, and references live in PostgreSQL and are maintained through the UI.
2. **Low Field Friction, High Technical Depth:** Fast, thumb-friendly outdoor entry on mobile paired with structured reading and technical analysis on desktop.
3. **Offline-First Without Silent Data Corruption:** Idempotent `client_uuid` sync, immutable flight component snapshots, optimistic locking on notes, and Scheme A cycle integrity protect team records.
4. **Inviting, Then Out of the Way:** Color, large figures and the ESPYRO star make the app pleasant to open every day. Tables, forms and the editor stay white, legible and task-focused.

## Accessibility & Inclusion

- **Outdoor sunlight legibility:** Strictly light-mode surfaces with high foreground-to-background contrast across all operational screens.
- **Gloved & outdoor touch targets:** Minimum `44px` (`min-h-11`) height on all interactive buttons, links, checkboxes, and form inputs.
- **Keyboard & focus operability:** Full keyboard navigation with unmistakable `:focus-visible` outlines.
- **Tabular telemetry scanning:** `tabular-nums` alignment for voltages, cycles, flight durations, distances, and table columns.
- **Bilingual clarity:** Indonesian writing/field guidance paired consistently with standard English aviation and GCS terminology.
