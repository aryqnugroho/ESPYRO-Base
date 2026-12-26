# Product Requirements Document (PRD): ESPYRO Base

| Field | Value |
| :--- | :--- |
| **Product Name** | **ESPYRO Base** |
| **Document Status** | Finalized Specification (Ready for AI Coding Agent Implementation) |
| **Product Type** | Internal Engineering Hub, Knowledge Base & UAV Flight/Asset Operations PWA |
| **Organization** | ESPYRO — UAV Research Team, Politeknik Elektronika Negeri Surabaya (PENS) |
| **Supported Divisions** | Fixed Wing & LELA (Long Endurance Low Altitude) *(extensible via UI)* |
| **Companion Public Site** | `https://espyro.vercel.app/` (public profile & showcase) |
| **Primary UI Language** | Indonesian (guidance, placeholders, descriptions) + English (navigation labels, statuses, aviation/engineering terms) |
| **Target Environment** | Self-hosted Lab PC (Docker Compose + Cloudflare Tunnel Free Tier + Tailscale Dev) |

---

## 1. Executive Summary & Core Objectives

**ESPYRO Base** is a closed, authentication-gated internal engineering web application for the ESPYRO UAV research team. While `espyro.vercel.app` serves as the external showcase, ESPYRO Base acts as the team's single source of truth across academic cohorts to solve two recurring UAV team bottlenecks: **knowledge loss during regeneration** and **fragmented flight/battery telemetry logs**.

### Design Tenets (Non-Negotiable for Implementation)

1. **Zero-Hardcode Modularity:** Divisions, sub-teams, season tags, airframes, motors, propellers, batteries, pre-flight checklists, note templates, and curated references must be database-driven and editable via the web UI without modifying source code.
2. **Low Field Friction, High Technical Depth:** Rich reading and documentation experience on desktop, paired with fast, thumb-friendly (`min-h-11` / 44px touch targets) data entry on mobile devices under direct sunlight.
3. **Offline-First Resilience:** Full Progressive Web App (PWA) support allowing members to complete pre-flight checks, log flights, record battery cycles, and draft notes at remote flying fields without internet connectivity or if the lab server temporarily loses power.
4. **Visual Continuity:** Strictly inherits the light-mode **Aviation Chart & Ground Control Station (GCS)** design system of the existing ESPYRO landing page.

---

## 2. User Roles, Permissions & Authentication

### 2.1 Role-Based Access Control (3-Role Model)

One team Leader, at most one Division Leader per division, and Members. Members belong to no division because they work across divisions. A Division Leader has review and archive rights in their own division only, marked "Own division" below.

| Capability | **Leader** (1 Active Team Leader) | **Division Leader** (Max. 1 per Division) | **Member** (All Active Team Members) |
| :--- | :---: | :---: | :---: |
| View all Research Notes (including `Draft`), References, Flight Logs, Battery Logs | Yes | Yes | Yes |
| Create & Edit Research Notes | Yes | Yes | Yes |
| Archive Research Notes, delete Flight Logs (both Soft Delete) | Yes | Own division | **No** |
| Edit a Flight Log's basics (title, date, voltage, airframe, battery, motor, propeller) | Yes | Own division | Only flights they logged |
| Archive Assets (Airframes, Batteries, Components) | Yes | **No** | **No** |
| Change Research Note Status (`Draft`, `In Progress`, `Verified`, `Needs Review`) | Yes | Own division | **No** *(auto-transitions `Verified` -> `Needs Review` on edit)* |
| Leave Review Comments & Restore Note Revisions | Yes | Own division | No |
| Submit Pre-Flight, Flight Logs, and Battery Charge/Health Logs | Yes | Yes | Yes |
| Generate / Revoke Invite Links & Manage Accounts / Leader Handover | Yes | No | No |
| Create Division Leader Accounts, Appoint or Dismiss Division Leaders | Yes | No | No |
| Manage Modular Master Data (Divisions, Sub-teams, Airframes, Components, Checklists, Templates, References) | Yes | No | No |
| Edit Own Profile (`Prodi`, `Angkatan`, `Password`, etc.; never role or division) | Yes | Yes | Yes |

Editing a `Verified` note triggers the downgrade for everyone without review rights in its division, including a Division Leader of another division. Appointing a Division Leader returns the previous one of that division to Member. The Leader can only step down through a handover.

### 2.2 Invite-Link Onboarding & Offline Session Persistence

* **Closed Portal:** Unauthenticated users can only access `/login` and `/register?token=<invite_token>`.
* **Invite Token Management:** Leader generates single-use or multi-use invite links with configurable expiration (e.g., 24h, 7d, 30d) and immediate revocation.
* **Registration Form Fields:** `Full Name`, `Username` (unique, used for local login), `NRP` (Student ID, unique), `Study Program` (`Prodi`, dropdown of the 22 PENS programs in `STUDY_PROGRAMS`), `Batch/Cohort` (`Angkatan`), and `Password` (`Email` is optional/nullable for local deployment). No division is asked. An invite always creates a `Member`; a Division Leader account is created by the Leader in Crew.
* **Session Strategy:** 30-day persistent session using `HttpOnly`, `SameSite=Lax` refresh cookies paired with short-lived JWT access tokens. Minimal user profile metadata (`id`, `name`, `role`, `division`) is cached in IndexedDB upon login so offline drafts accurately stamp author/reporter attribution.

---

## 3. Functional Requirements & Module Specifications

### 3.1 Dashboard (Operations Home)

The landing screen after login displays real-time operational awareness:

* **Connectivity & Sync Bar (`StatusStrip`):** Persistent top strip (`36px` height) displaying `ONLINE · SYNCED`, `OFFLINE · N DRAFT PENDING`, or `SYNCING...` with a manual **`Sync Now`** trigger.
* **Quick Actions:** Three prominent action buttons: `Start Pre-Flight`, `New Research Note`, and `Log Battery Charge`.
* **Season Telemetry KPI Strip (`Instrument` Tiles):** 4-column metric bar showing Total Flights, Cumulative Time on Air, Max Range Record, and Total `Verified` Notes (filterable by season/division).
* **Battery Alerts Panel:** Automatically highlights packs in `Needs Charge`, packs sitting in `Charged` (full voltage) for **> 3 days** (storage voltage reminder), and packs flagged `Needs Check`.
* **Recent Activity & Leader Review Queue:** Latest 5 Flight Logs, recently updated Research Notes, and—visible to the **Leader** (all divisions) and each **Division Leader** (own division)—a dedicated **Review Queue** listing `Draft` and `Needs Review` notes awaiting validation.

### 3.2 Knowledge Base (`Research Notes` & `References`)

#### A. Research Notes (Internal Documentation & R&D)

* **Editor:** Rich Block Editor (**BlockNote** or **Tiptap**) storing structured JSON in PostgreSQL `JSONB`. Must support `/` slash commands (headings, callouts, parameter tables, code blocks, checklists), direct clipboard image paste (`Ctrl+V` -> auto-upload to MinIO), and file attachments (PDF datasheets, wiring diagrams, CAD/STL, ArduPilot `.param` files).
* **Built-In Writing Guidance & Templates:**
  * Empty-state placeholder hint in Indonesian explaining `/` commands.
  * Persistent **`? Panduan Menulis`** dialog documenting formatting shortcuts and ESPYRO note conventions.
  * **"New Note" Template Picker:** Start blank or pick from UI-editable templates (e.g., *Experiment Log*, *Hardware Wiring & Spec*, *ArduPilot Tuning Note*).
* **Metadata & Taxonomy:** Every note displays **Original Author** + **Day & Date Created** (e.g., *Kamis, 24 Des 2026*), **Last Editor** + **Last Updated Timestamp**, Division, Sub-team (Mechanical, Electrical, Programming, Official), and Season/Project tags.
* **Initial Content:** `db:seed` creates the 19 KRTI 2026 notes with their figures and STL files. It inserts a note only when its `client_uuid` is absent, so team edits survive a re-seed.
* **4-State Status Workflow:**
  1. `Draft` — Default state when created by a Member; captures raw ideas/hypotheses. **Immediately saved and visible to all team members.**
  2. `In Progress` — Approved by a reviewer (Leader, or Division Leader in their division) as an active research track.
  3. `Verified` — Validated by a reviewer as an official team reference.
  4. `Needs Review` — Flagged for revision by a reviewer (with a mandatory review note) **OR triggered automatically by the system** whenever someone without review rights in that division edits a `Verified` note.
* **Automatic Version Snapshots:** Whenever a `Verified` note is edited by someone without review rights in its division, the backend MUST first copy the prior `Verified` JSON content into `note_revisions`, update the note, and set `status = 'NEEDS_REVIEW'`. Reviewers can view revision history and restore prior versions.

#### B. References (Curated External Playbook — No Quizzes in MVP)

* Replaces a rigid "e-learning" LMS with a structured, UI-editable directory of curated external resources—heavily featuring official **ArduPilot documentation** alongside other technical references.
* Organized into customizable **Categories / Reading Tracks** (e.g., *ArduPlane Setup*, *ExpressLRS & RF Link*, *Composite Fabrication*, *Companion Computer & CV*).
* Each reference item contains: Title, External URL, Category, Target Sub-team/Division, Sort Order, and an **ESPYRO Internal Note** block (Markdown/rich text where the team documents airframe-specific caveats, proven parameters, or calibration pitfalls).
* Members can toggle a personal **"Sudah Dibaca" (Read)** indicator per reference to track self-paced onboarding progress.

### 3.3 Modular Flight Log (Pre-Flight -> Post-Flight + Log Parser)

#### Stage 1: Pre-Flight Session (`IN_FLIGHT`)

1. User selects an **Airframe** (e.g., `ESP-LL-26`). System auto-populates its current default **Motor** and **Propeller** configuration (overridable for that specific flight).
2. User selects the installed **Battery Pack** (via dropdown or QR code scan) and records **Pre-Takeoff Voltage (V)**.
3. User checks off the dynamic, division-specific **Pre-Flight Checklist**, shown in numbered groups. Every required item must be checked before the session can start (web button and API both refuse); optional items never block. The form and its ticks are kept on the device per account for 2 hours after the last change, together with the session's `client_uuid`, and are cleared when the session starts. Changing the airframe clears the ticks. The API does not re-match items by label, so an offline record still syncs after the list is edited.
4. Submitting creates a Flight Log record in state `IN_FLIGHT` and marks the battery's operational status as `In Flight`.

#### Stage 2: Post-Flight Completion (`COMPLETED`)

User opens the active `IN_FLIGHT` session (or creates a direct retrospective entry). Airframe, Battery, Motor, Propeller, and Pre-Takeoff Voltage are already filled and stored as **immutable component snapshots** so future hardware swaps never corrupt historical logs. Only an explicit **Edit** of that flight changes its snapshot; a corrected battery, airframe or air time also moves the cycle and flight hours. **Hapus** is a soft delete that keeps the cycle and flight hours, unless the user ticks the option to take them back (test or mistyped flights). Deleting an open session frees its battery as `CHARGED`.

* **Modular Input Modes:**

  * **Auto-fill via `.bin` / `.tlog` Upload:** User uploads an ArduPilot DataFlash `.bin` or MAVLink `.tlog` file. The file is transferred via **chunked upload** (10–20 MB chunks to bypass Cloudflare Free Tier's 100 MB request cap), permanently stored in MinIO under a searchable naming scheme (`YYYY-MM-DD_<AIRFRAME>_FL-<ID>.bin`), and parsed by the Python `pymavlink` CLI worker to populate the form.
  * **Manual Entry & Full Field Override:** Users can submit a complete Flight Log without uploading any log file. Even when a file is parsed, **every auto-filled numeric field remains manually editable**—especially **Power Consumption (`mAh`)**, as onboard power modules frequently require manual correction against charger recharge readings. The system records a per-field/record flag (`AUTO_PARSED` vs. `MANUAL_OVERRIDE`) and log source type (`BIN`, `TLOG`, or `MANUAL`, showing a subtle accuracy disclaimer for `.tlog` due to potential RF packet loss).

* **Flight Log Data Fields:**

| Field | Source | Notes |
| :--- | :--- | :--- |
| Mission Title & Test Objective | Manual | e.g., *Maiden*, *Auto-Tune*, *Range Test*, *Dropping Test* |
| Airframe, Battery Pack, Motor, Propeller | Auto-filled from Pre-Flight | Saved as historical snapshot |
| Pre-Takeoff Voltage & Post-Landing Resting Voltage (`V`) | Pre-Flight + Parser (`BAT`) / Manual | Editable |
| Time on Air (`seconds` / `mm:ss`) | Parser (`EV`/arm-disarm or `GPS` speed) / Manual | Effective flight time, excluding bench/idle time |
| Total Distance (`m` / `km`) | Parser (`GPS` Haversine sum) / Manual | Cumulative ground track |
| Max Range from Home (`m` / `km`) | Parser (`GPS` max distance from Home) / Manual | Key metric for LELA & telemetry evaluation |
| Power Consumption (`mAh`) | Parser (`BAT.CurrTot`) / Manual | **Explicitly editable** to correct power module drift. Left blank with a warning when the log has no current data or the sensor is stuck on one value |
| Max Altitude (`m`), Avg/Max Groundspeed (`m/s`) | Parser (`POS.RelHomeAlt`, `GPS.Spd`) / Manual | Altitude is above home, not sea level |
| Signal Quality (`RSSI` dBm / `LQ` % minimum) | Parser (`RAD` from ELRS MAVLink mode, else `RSSI.RXLQ`) / Manual | Lowest value while flying, bench time excluded; nullable |
| **Dropping Accuracy** | **Strictly Manual** | Enum: `TEPAT`, `MELESET`, or `NONE` (displayed as `-`, default). Never auto-parsed. Optional deviation note |
| Raw Log File (`.bin` / `.tlog`) | Permanent MinIO Storage | Searchable & downloadable by all members |
| Flight Notes / Incident Remarks | Manual | Free text for anomalies, vibration, weather, etc. |

### 3.4 Battery Log & Lifecycle Tracker (Scheme A)

* **Battery Registry:** Tracks both **Li-Ion** (e.g., custom 21700 6S4P packs) and **Li-Po** packs. Each pack displays a `DataPlate` spec sheet: Unique Pack Code (e.g., `LIION-LELA-01`), Chemistry, Cell Configuration (`6S4P`), Rated Capacity (`mAh`), Build/Purchase Date, Total Cycles, Operational Charge State (`CHARGED`, `STORAGE`, `NEEDS_CHARGE`, `IN_FLIGHT`), Health Condition (`HEALTHY`, `PRACTICE_ONLY`, `NEEDS_CHECK`, `RETIRED`), and printable **QR Code** (linking directly to `/batteries/:id/quick-log`).
* **Cycle Counting Logic (Scheme A — Strict Anti-Double-Counting):**
  1. Completing a **Flight Log** automatically increments the battery's `total_cycles += 1`, appends a linked flight event to the battery timeline, and sets charge state to `NEEDS_CHARGE`.
  2. Recording a **Charge / Storage Log** in the Battery Log page updates the pack's state (`CHARGED` or `STORAGE`), final voltage, individual cell voltages (optional), and **Internal Resistance (IR per cell in mOhm)** **WITHOUT** incrementing `total_cycles`.
  3. An explicit checkbox **`Bench Test / Manual Cycle (+1)`** is provided on the Battery Log form solely for non-flight discharge tests so users can intentionally increment `total_cycles` when warranted.
* **Storage Voltage Alerting:** Any battery whose `charge_state === 'CHARGED'` and `last_state_changed_at > 72 hours` triggers an amber alert on the Dashboard and Battery List.
* **Unified Timeline:** Each battery detail page merges all linked Flight Logs and Charge/IR logs chronologically, plus an IR/voltage trend chart.

### 3.5 Modular Settings & Asset Management (Leader Only)

Dedicated `/settings` workspace ensuring zero code edits for ongoing operations:

* **Taxonomy Manager:** CRUD & archive for Divisions, Sub-teams, and Season/Project Tags.
* **Hangar & Component Catalog:** CRUD for Airframes (including default Motor & Propeller selection for pre-flight autofill), Motors, and Propellers.
* **Pre-Flight Checklist Builder:** Create, reorder, toggle active status, and assign checklist items per Division.
* **Note Template & Reference Manager:** Manage reusable Block Editor JSON templates and Reference categories.
* **Crew & Invite Manager:** View `CrewCard` directory, generate/revoke Invite Links, deactivate/archive graduated members, create or appoint Division Leaders, and transfer the `Leader` role cleanly during annual handover.

---

## 4. Offline-First PWA Architecture

| Layer | Implementation Strategy |
| :--- | :--- |
| **App Shell Caching** | Configured via `vite-plugin-pwa` (Workbox `generateSW`). Pre-caches static JS/CSS/HTML/fonts/brand assets so the app opens reliably with zero network. |
| **Local Read Cache (`Dexie.js`)** | Periodically syncs and stores lightweight master tables in IndexedDB: `airframes`, `batteries`, `motors`, `propellers`, `checklists`, `divisions`, `subteams`, and `currentUser`. Dropdowns and forms work identically offline. |
| **Write Outbox (`Dexie.js`)** | Offline mutations (`pre_flight`, `flight_log_complete`, `battery_log`, `note_draft`) are stored locally with a client-generated `UUIDv4`, timestamp, and status (`local_draft` -> `pending_sync` -> `synced` / `failed`). |
| **Idempotent Sync Engine** | Triggers automatically on `window.online` event, periodic `/api/health` heartbeat, or manual `Sync Now` button. Backend enforces uniqueness on `client_uuid` so flaky field cellular links never duplicate Flight Logs or double-increment Battery Cycles. |
| **Deferred Large File Uploads** | `.bin` and `.tlog` files are decoupled from JSON flight summaries. Users submit numeric/text logs immediately on weak connections; raw log files are queued locally or attached later on lab Wi-Fi via resumable chunked upload. |
| **Conflict Resolution** | Flight Logs & Battery Logs are append-only (conflict-free). Research Notes use **optimistic locking** (`version` / `updated_at` check): if a server version is newer on sync, the UI prompts the user with a side-by-side manual resolution modal rather than silently overwriting. |

---

## 5. Design System & Visual Guidelines

ESPYRO Base is **strictly Light Mode** to guarantee readability under direct outdoor sunlight. It keeps the exact color tokens of `espyro.vercel.app` in a rounded bento layout of its own (see `DESIGN.md`), without marketing-only overhead (`lenis`, `three`/`Aircraft3D`, and `.rv` scroll-reveal animations) for instant operational responsiveness.

### 5.1 Design Tokens (Tailwind CSS v4 `@theme`)

```css
@theme {
  /* Core Palette inherited from espyro.vercel.app */
  --color-navy: #16497b;       /* Primary brand, active states, secondary buttons */
  --color-hangar: #0a1e33;     /* Deep hover states, high-contrast headers/sidebars */
  --color-signal: #f2c900;     /* Primary CTA fill (hover: #ffe254), active indicators */
  --color-paper: #f5f7fa;      /* Page canvas background */
  --color-chart: #c9d4e0;      /* 1px structural borders & hairline grid dividers */
  --color-ink: #0e1621;        /* Primary body & heading text */
  --color-ready: #1c7a50;      /* Online status, Verified, Healthy battery */

  /* Extended Operational & Semantic Tokens */
  --color-strip: #eaf0f6;      /* Light tiles, chips, navigation pill, StatusStrip surface */
  --color-muted: #4a6684;      /* Secondary labels, timestamps, dt keys */
  --color-body: #273e55;       /* Reading prose in Knowledge Base */
  --color-warn: #c2510c;       /* Needs Review, Needs Charge, Storage >3d warning */
  --color-danger: #b42318;     /* Retired battery, Failed sync, Destructive actions */

  /* Typography */
  --font-sans: 'Inter', sans-serif;
  --font-display: 'Sora', sans-serif;
  --font-mono: 'IBM Plex Mono', monospace;
}
```

### 5.2 Geometry, Motifs & Component Language

* **Rounded Bento Geometry:** flat color tiles (`28px`), white panels (`22px`), fields (`14px`) and pill buttons, with layered navy shadows by elevation level. `DESIGN.md` holds the values and wins on visual detail.
* **Touch & Typography Standards:** Minimum `min-h-11` (44px) height on all interactive buttons, links, and form inputs. Large figures use `Sora`; numbers in tables use `Inter` with `tabular-nums`; `font-mono` is only for codes a person copies or matches (flight and pack codes, NRP, `@username`).
* **Brand Motifs & Icons:** Use `lucide-react` with inline SVG motifs: **`Star`** (the yellow 4-point star), **`Contours`** (topographic lines inside color tiles) and **`Feathers`** (auth panel). A card that opens something has a notched corner with a round arrow.
* **Adapted Component Patterns:**
  * `StatusStrip` -> Top PWA online/offline & sync bar.
  * `Tile` -> Color tiles with a large figure on Dashboard, Batteries & Flight Log detail.
  * `Logbook` -> Expandable tabular logs for Flight Logs & Battery History.
  * `DataPlate` -> Key-value technical spec sheets for Batteries & Airframes.
  * `CrewCard` -> Member directory cards.

### 5.3 Brand Assets & File Organization

All brand images live in `apps/web/public/assets/brand/`. Milestone M1 moved the owner's 8 original PNGs there from the project root (`Logo-PENS_HD.png` was renamed to `pens-logo.png`); **never delete them**. Five trimmed files taken from the public landing page sit beside them. Components reference these files only through `apps/web/src/config/brandAssets.ts`; the favicon (`index.html`) and the PWA manifest icon (`vite.config.ts`) point at `espyro-logo.png` directly.

| File | Set | Current use |
| :--- | :--- | :--- |
| `espyro-logo.png` | Original | Favicon, PWA manifest icon |
| `espyro-logo-full-original-black.png` | Original | Printable battery QR label |
| `espyro-logo-black.png` | Original | Not used in the UI; kept for monochrome print |
| `espyro-logo-white.png` | Original | Not used in the UI; kept for dark surfaces |
| `espyro-typograph.png` | Original | Not used in the UI; color wordmark |
| `espyro-typograph-black.png` | Original | Not used in the UI; monochrome wordmark |
| `espyro-logo-full-original.png` | Original | Not used in the UI; color lockup |
| `pens-logo.png` | Original | Not used in the UI; full-size PENS badge |
| `nav-mark.png`, `nav-word-navy.png` | Trimmed | Top navbar and mobile menu |
| `nav-mark-white.png`, `nav-word-white.png` | Trimmed | Hangar panel on Login and Register |
| `pens-compact.png` | Trimmed | PENS mark in the app shell, Login and Register |

*Note: `pens-logo.png` is \~1.2 MB. If it is ever rendered, give it explicit `width`/`height` attributes and `loading="lazy"` where appropriate, or use an optimized copy that keeps the aspect ratio.*

---

## 6. Technical Architecture & Monorepo Structure

### 6.1 Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Monorepo Manager** | `pnpm` Workspaces | Fast installs, clean shared workspace packages |
| **Frontend** | React 19, TypeScript 5.7+, Vite, Tailwind CSS v4 (`@tailwindcss/vite`) | Matches existing landing page stack; fast static SPA build (\~0 MB server RAM) |
| **Frontend State & Offline** | TanStack Query v5, Dexie.js (IndexedDB), `vite-plugin-pwa`, React Router v7 | Robust caching, offline outbox queue, clean PWA service worker |
| **Rich Editor & QR** | BlockNote (or Tiptap), `lucide-react`, `qrcode.react`, `html5-qrcode` | Notion-like block writing + mobile QR scanning for batteries |
| **Backend API** | **Hono** (Node.js 22 LTS or Bun) + **Zod** | Ultra-lightweight (<80 MB RAM), end-to-end TypeScript type safety |
| **Database & ORM** | **PostgreSQL 16** + **Drizzle ORM** | Strong relational integrity + `JSONB` for block notes; minimal ORM overhead |
| **Object Storage** | **MinIO** (S3-compatible via `@aws-sdk/client-s3`) | Self-hosted on lab PC disk; drop-in swappable to Cloudflare R2 / Backblaze B2 via `.env` |
| **Log Parser Worker** | **Python 3 + `pymavlink`** (on-demand CLI subprocess) | Official ArduPilot parsing accuracy with **0 MB idle RAM** |

### 6.2 Monorepo Folder Layout

```text
ESPYRO-BASE/
├── PRD.md                          # This specification
├── docker-compose.yml              # Production & dev stack (caddy/nginx, api, postgres, minio)
├── .env.example                    # Environment contract (DB, JWT, MinIO/S3, Cloudflare)
├── package.json                    # pnpm workspace root scripts
├── pnpm-workspace.yaml
├── packages/
│   └── shared/                     # Shared Zod schemas, TS interfaces, enums, status helpers
│       └── src/
│           ├── schemas/            # auth, notes, references, flights, batteries, assets
│           └── constants/          # enums (NoteStatus, BatteryState, DroppingResult)
├── services/
│   └── log-parser/                 # Standalone Python pymavlink CLI worker
│       ├── requirements.txt        # pymavlink
│       ├── parse_log.py            # CLI: python parse_log.py --file <path> -> JSON stdout
│       └── tests/                  # Sample validation tests
├── apps/
│   ├── api/                        # Hono REST API + Drizzle ORM + MinIO chunked uploader
│   │   ├── drizzle/                # SQL migrations
│   │   └── src/
│   │       ├── db/                 # schema.ts, seed.ts, client.ts
│   │       ├── middleware/         # auth, rbac (requireLeader), errorHandler
│   │       ├── modules/            # auth, users, taxonomy, assets, notes, references, flights, batteries, uploads
│   │       └── services/           # minio.ts, chunkUpload.ts, logParserRunner.ts
│   └── web/                        # React 19 + Vite + Tailwind v4 PWA
│       ├── public/assets/brand/    # Organized ESPYRO & PENS brand PNGs
│       └── src/
│           ├── config/             # brandAssets.ts, api.ts
│           ├── offline/            # db.ts (Dexie), syncEngine.ts, useSyncStatus.ts
│           ├── components/         # ui/ (StatusStrip, Tile, DataPlate, Logbook, CrewCard)
│           ├── features/           # auth, dashboard, knowledge-base, flights, batteries, settings
│           └── styles/index.css    # Tailwind v4 @theme tokens
```

---

## 7. Database Schema Specification (PostgreSQL + Drizzle ORM)

All primary keys use `UUID` (`gen_random_uuid()`). Operational tables include `client_uuid` (nullable unique) for offline idempotency and `archived_at` for soft-deletes.

### 7.1 Identity & Taxonomy

* **`users`**: `id`, `email` (unique), `password_hash`, `full_name`, `nrp` (unique), `study_program`, `batch_year`, `division_id` (FK, nullable; set only for a Division Leader, enforced by a check), `role` (`LEADER` | `DIVISION_LEADER` | `MEMBER`; a partial unique index allows one Division Leader per division), `is_active`, `created_at`, `updated_at`.
* **`invite_links`**: `id`, `token` (unique), `created_by` (FK -> `users`), `expires_at`, `max_uses` (nullable), `used_count`, `revoked_at`, `created_at`.
* **`divisions`**: `id`, `name` (seeded: `Fixed Wing`, `LELA`), `code`, `is_active`, `sort_order`.
* **`subteams`**: `id`, `name` (seeded: `Mechanical`, `Electrical`, `Programming` for GCS, telemetry and computer vision, `Official` for reports, branding and sponsorship), `is_active`, `sort_order`.
* **`tags`**: `id`, `name` (e.g., `KRTI 2026`, `Tuning`, `Autopilot`), `category` (`SEASON` | `TOPIC`).

### 7.2 Knowledge Base

* **`note_templates`**: `id`, `name`, `description`, `content_json` (`JSONB`), `is_active`, `created_by`, `updated_at`.
* **`research_notes`**: `id`, `client_uuid` (unique), `title`, `slug`, `content_json` (`JSONB`), `division_id` (FK), `subteam_id` (FK), `status` (`DRAFT` | `IN_PROGRESS` | `VERIFIED` | `NEEDS_REVIEW`), `version` (int, default 1), `author_id` (FK -> `users`), `last_edited_by` (FK -> `users`), `leader_review_note` (text, nullable), `reviewed_by` (FK, nullable), `reviewed_at`, `archived_at`, `created_at`, `updated_at`.
* **`note_tags`**: `note_id` (FK), `tag_id` (FK).
* **`note_revisions`**: `id`, `note_id` (FK), `version`, `previous_status`, `title`, `content_json` (`JSONB`), `edited_by` (FK), `created_at`.
* **`note_attachments`**: `id`, `note_id` (FK), `file_name`, `mime_type`, `file_size_bytes`, `storage_key`, `uploaded_by` (FK), `created_at`.
* **`reference_categories`**: `id`, `name`, `description`, `sort_order`, `is_active`.
* **`references`**: `id`, `category_id` (FK), `division_id` (FK, nullable), `subteam_id` (FK, nullable), `title`, `external_url`, `source_name` (e.g., `ArduPilot Docs`), `internal_notes` (text/JSONB), `sort_order`, `created_by` (FK), `updated_at`.
* **`reference_reads`**: `user_id` (FK), `reference_id` (FK), `read_at` (composite PK).

### 7.3 Assets, Batteries & Flight Operations

* **`motors`**: `id`, `name`, `specs_json` (`JSONB` — KV, max power, weight), `is_active`.
* **`propellers`**: `id`, `name`, `specs_json` (`JSONB` — diameter, pitch, blades), `is_active`.
* **`airframes`**: `id`, `reg_code` (e.g., `ESP-LL-26`), `name`, `division_id` (FK), `default_motor_id` (FK), `default_propeller_id` (FK), `status` (`OPERATIONAL` | `MAINTENANCE` | `RETIRED`), `specs_json` (`JSONB`), `total_flight_seconds` (int).
* **`preflight_checklist_templates`**: `id`, `division_id` (FK, nullable for global), `label`, `section` (group heading), `sort_order`, `is_required`, `is_active`.
* **`batteries`**: `id`, `pack_code` (unique, e.g., `LIION-LELA-01`), `chemistry` (`LI_ION` | `LI_PO`), `cell_config` (e.g., `6S4P`), `rated_capacity_mah`, `purchase_date`, `total_cycles` (int, default 0), `charge_state` (`CHARGED` | `STORAGE` | `NEEDS_CHARGE` | `IN_FLIGHT`), `health_status` (`HEALTHY` | `PRACTICE_ONLY` | `NEEDS_CHECK` | `RETIRED`), `last_ir_mohm_json` (`JSONB` array per cell), `last_state_changed_at`, `notes`, `archived_at`.
* **`battery_logs`**: `id`, `client_uuid` (unique), `battery_id` (FK), `logged_by` (FK -> `users`), `action_type` (`CHARGE_FULL` | `STORAGE_CHARGE` | `DISCHARGE_BENCH` | `INSPECTION` | `FLIGHT_USAGE`), `flight_log_id` (FK, nullable), `cycle_increment` (int: `1` for flight or manual bench toggle, `0` for standard charge), `voltage_end` (numeric), `cell_voltages_json` (`JSONB`), `ir_mohm_json` (`JSONB`), `recharged_mah` (int, nullable), `notes`, `created_at`.
* **`flight_logs`**: `id`, `client_uuid` (unique), `flight_code` (auto-incrementing display code e.g. `FL-2026-042`), `status` (`IN_FLIGHT` | `COMPLETED`), `division_id` (FK), `airframe_id` (FK), `battery_id` (FK), `pilot_or_logger_id` (FK -> `users`), `mission_title`, `flight_date`, `component_snapshot_json` (`JSONB`: `{ airframeName, batteryCode, motorName, propellerName }`), `preflight_checklist_json` (`JSONB`: array of `{ label, checked, required }`), `voltage_pre_takeoff` (numeric), `voltage_post_landing` (numeric, nullable), `time_on_air_sec` (int, nullable), `total_distance_m` (numeric, nullable), `max_range_m` (numeric, nullable), `power_consumed_mah` (int, nullable), `max_altitude_m` (numeric, nullable), `avg_speed_ms` (numeric, nullable), `max_speed_ms` (numeric, nullable), `rssi_min` (numeric, nullable), `lq_min` (numeric, nullable), `dropping_result` (`NONE` | `TEPAT` | `MELESET`, default `NONE`), `dropping_notes` (text, nullable), `data_source` (`MANUAL` | `BIN_PARSED` | `TLOG_PARSED`), `manual_override_fields` (`JSONB` array of field names edited after parse), `raw_log_storage_key` (nullable), `raw_log_filename` (nullable), `raw_log_size_bytes` (bigint, nullable), `parser_warnings_json` (`JSONB`), `flight_notes` (text), `archived_at`, `created_at`, `updated_at`.

---

## 8. Core API & Subprocess Contracts

### 8.1 REST API Endpoints (`/api/v1`)

* **Auth & Crew:**
  * `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
  * `POST /invites` *(Leader)*, `DELETE /invites/:id` *(Leader)*, `GET /invites/:token/validate`, `POST /auth/register`
  * `GET /users`, `POST /users` *(Leader; creates a Division Leader account)*, `PATCH /users/me`, `PATCH /users/:id/role` *(Leader: handover, appoint or dismiss a Division Leader)*
* **Knowledge Base:**
  * `GET /notes` *(filters: division, subteam, status, tag, search)*, `POST /notes`, `GET /notes/:id`, `PATCH /notes/:id` *(enforces `version` optimistic lock + auto-snapshot/downgrade on `VERIFIED` edit without review rights)*
  * `PATCH /notes/:id/status` *(Leader, or Division Leader of the division; updates status & `leader_review_note`)*
  * `GET /notes/:id/revisions`, `POST /notes/:id/revisions/:revId/restore` *(Leader, or Division Leader of the division)*
  * `GET /references`, `POST /references` *(Leader)*, `PATCH /references/:id` *(Leader)*, `POST /references/:id/toggle-read`
* **Flight Logs & Chunked Log Parsing:**
  * `POST /flights/preflight` *(creates `IN_FLIGHT` session + sets battery `IN_FLIGHT`)*
  * `POST /flights/:id/complete` *(completes log + atomically increments battery `total_cycles += 1` + creates `FLIGHT_USAGE` battery log + sets battery `NEEDS_CHARGE`)*
  * `GET /flights`, `GET /flights/:id`, `PATCH /flights/:id`, `DELETE /flights/:id` *(`?undoUsage=true` also takes back the cycle and air time)*, `GET /flights/:id/download-log`
  * **Chunked Upload (Cloudflare <100 MB safe):**
    * `POST /uploads/init` -> returns `uploadId`, `chunkSize` (e.g., 15 MB)
    * `PUT /uploads/:uploadId/chunk/:index` -> streams chunk to temp storage / MinIO multipart
    * `POST /uploads/:uploadId/complete` -> finalizes MinIO object; if `purpose === 'FLIGHT_LOG'`, triggers `parse_log.py` and returns `{ storageKey, fileName, parsedMetrics, warnings }`
* **Battery Log:**
  * `GET /batteries`, `POST /batteries` *(Leader)*, `GET /batteries/:id` *(includes unified timeline)*, `PATCH /batteries/:id`
  * `POST /batteries/:id/logs` *(updates charge state, voltage, IR; only increments cycle if `manual_cycle === true`)*
* **Modular Settings & Sync:**
  * `GET /sync/bootstrap` *(returns all master catalogs for IndexedDB Read Cache in one call)*
  * `GET /health` *(lightweight ping for PWA connectivity detection)*
  * CRUD routes under `/settings/divisions`, `/settings/subteams`, `/settings/tags`, `/settings/airframes`, `/settings/motors`, `/settings/propellers`, `/settings/checklists`, `/settings/templates` *(Leader only for writes)*.

### 8.2 Python `pymavlink` Worker Contract (`services/log-parser/parse_log.py`)

Invoked via `python3 parse_log.py --file /path/to/log.bin` with a strict execution timeout (e.g., 60s) and zero resident memory overhead when idle. Must output strict JSON to `stdout`:

```json
{
  "ok": true,
  "format": "BIN",
  "metrics": {
    "voltage_pre_takeoff": 24.82,
    "voltage_post_landing": 21.45,
    "time_on_air_sec": 1840,
    "total_distance_m": 24350.5,
    "max_range_m": 6820.2,
    "power_consumed_mah": 11420,
    "max_altitude_m": 124.6,
    "avg_speed_ms": 14.8,
    "max_speed_ms": 21.3,
    "rssi_min": -88,
    "lq_min": 85
  },
  "warnings": [
    "mAh berasal dari power module. Cocokkan dengan mAh yang masuk saat charging jika belum dikalibrasi."
  ]
}
```

*If a metric is missing in the log (e.g., no GPS fix or no RSSI telemetry), return `null` for that field rather than failing the parse. For `.tlog` files, always append a warning noting potential RF packet-loss gaps.*

---

## 9. Self-Hosted Deployment & Operational Reliability

* **Containerized Stack (`docker-compose.yml`):** Runs `web` (Nginx/Caddy serving Vite static files + reverse-proxying `/api`), `api` (Node/Bun + Python `pymavlink` bundled in API container image or sidecar volume), `postgres` (16-alpine), `minio` (local disk volume), and `cloudflared` (Cloudflare Tunnel daemon).
* **Network Exposure:**
  * Operational access: Cloudflare Tunnel Free Tier routed to a custom subdomain (e.g., `base.espyro.my.id`). All file uploads >20 MB MUST use the chunked upload endpoints to stay safely below Cloudflare's 100 MB per-request limit.
  * Developer & Admin access: **Tailscale** mesh VPN for direct SSH, Docker logs, PostgreSQL inspection, and MinIO Console access.
* **Lab PC Hardening & Backup:**
  * Configure BIOS `Restore on AC Power Loss: Power On` and Docker `restart: unless-stopped`.
  * Daily automated cron backup script (`pg_dump` + `rclone sync` of MinIO bucket) to the team's Google Drive or Cloudflare R2 to protect against recycled PC disk failure.

---

## 10. Phased Implementation Plan (For AI Coding Agent Execution)

Execute milestones sequentially, verifying TypeScript compilation (`pnpm typecheck`) and database migrations after each milestone:

| Milestone | Scope & Acceptance Criteria |
| :--- | :--- |
| **M1: Monorepo, Asset Migration, Design System & Auth** | Initialize `pnpm` monorepo; **move the 8 existing brand PNG files from the project root into `apps/web/public/assets/brand/` per Section 5.3** and configure `brandAssets.ts` + favicon; set up Docker Compose (`postgres`, `minio`), Drizzle schema + seed script (the real team Leader, divisions, sub-teams, tags, checklists, templates; no sample airframes or batteries), Tailwind v4 `@theme` design tokens + base UI components (`StatusStrip`, `DataPlate`, `Tile`, `CrewCard`), Login, Invite Link generation, and Member Registration. |
| **M2: Modular Settings & Asset Catalog** | Build Leader Settings UI for Divisions, Sub-teams, Tags, Airframes (with default Motor/Prop), Motors, Propellers, Pre-Flight Checklists, and Note Templates. Verify zero hardcoded dropdown lists across the frontend. |
| **M3: Battery Log & QR Workflow** | Build Battery Registry, `DataPlate` detail view, QR code generation + mobile camera scanner, Charge/IR logging (Scheme A rules), unified timeline, and >3-day full-charge alerts. |
| **M4: Modular Flight Log & `pymavlink` Parser** | Build Pre-Flight Session -> Post-Flight workflow, chunked upload endpoints (<100 MB Cloudflare-safe) to MinIO, `parse_log.py` CLI worker integration, editable form fields with `AUTO_PARSED` / `MANUAL_OVERRIDE` indicators, manual Dropping selector, and atomic Battery Cycle `+1` transaction. |
| **M5: Knowledge Base (`Research Notes` & `References`)** | Integrate BlockNote/Tiptap editor with image paste to MinIO, `? Panduan Menulis` dialog, template selector, 4-status workflow (`Draft`, `In Progress`, `Verified`, `Needs Review`), automatic revision snapshots on `Verified` edits, Leader Review Queue, and Curated References directory with read checkboxes. |
| **M6: Dashboard, PWA & Offline Sync** | Assemble Dashboard KPIs/alerts, configure `vite-plugin-pwa`, implement Dexie.js Read Cache + Write Outbox + idempotent sync engine, conflict warning modal for notes, and end-to-end offline testing (create pre-flight & flight log offline -> reconnect -> verify single synced record and single battery cycle increment). |