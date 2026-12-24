---
name: "ESPYRO Base"
description: "ESPYRO Ground Control Workspace design system synced with espyro-website-main: sharp aviation geometry, Hangar contrast accents, light-mode operational precision, and Notion-style technical documentation."
dial: "ENERGY 2 / RHYTHM 2 / MOTION 2"
colors:
  navy: "#16497b"
  hangar: "#0a1e33"
  signal: "#f2c900"
  signal-hover: "#ffe254"
  paper: "#f5f7fa"
  surface: "#ffffff"
  strip: "#eaf0f6"
  chart: "#c9d4e0"
  ink: "#0e1621"
  body: "#273e55"
  muted: "#4a6684"
  ready: "#2bb673"
  warn: "#ff6b1a"
  danger: "#c53030"
typography:
  display:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  section:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Inter, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.1em"
    fontFeature: '"tnum" 1'
  status:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.667
    letterSpacing: "0em"
  telemetry:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.01em"
    fontFeature: '"tnum" 1'
  telemetry-lg:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "2.25rem"
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: "-0.02em"
    fontFeature: '"tnum" 1'
rounded:
  card: "0px"
  button: "3px"
  input: "2px"
  tag: "2px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  touch: "44px"
components:
  button-primary:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 16px"
    height: "44px"
  status-tag:
    rounded: "{rounded.pill}"
    padding: "2px 10px"
    typography: "{typography.status}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.input}"
    padding: "0 12px"
    height: "44px"
  card-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: ESPYRO Base

## Overview

**Creative North Star: "ESPYRO Ground Control Workspace"**

**Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 2`

ESPYRO Base is the internal operational companion to `espyro-website-main` (`https://espyro.vercel.app/`). It inherits the exact visual DNA of the landing page: Aviation Navy (`#16497b`), Hangar Deep (`#0a1e33`), Signal Yellow (`#f2c900`), Chart Strip (`#eaf0f6`), sharp hairline borders (`#c9d4e0`), signature aviation motifs (`Star`, `Feathers`, `Corners`, `Contours`), and snappy operational transitions (`150ms` to `260ms`).

All working surfaces (tables, forms, registries, BlockNote document editor, and mobile drawer) stay **strictly Light Mode** for outdoor airfield legibility. Hangar Deep (`#0a1e33`) is applied deliberately as a high-contrast anchor on the Login/Register identity panel and the Dashboard scorecard.

**Component library:** Astryx (`@astryxdesign/core`, pinned, beta). Its tokens are overridden in `apps/web/src/styles/espyroTheme.ts`, so change colors, radius, control height or button look there, not on a page. Page layouts start from Astryx templates (`astryx template --list`) with their demo data removed.

## Color Tokens

- **Primary:** Aviation Navy (`#16497b`), Hangar Deep (`#0a1e33`)
- **Accent:** Signal Yellow (`#f2c900`), Signal Hover (`#ffe254`)
- **Neutrals (Navy-tinted):** Chart Paper (`#f5f7fa`), Instrument White (`#ffffff`), Telemetry Strip (`#eaf0f6`), Chart Hairline (`#c9d4e0`), Cockpit Ink (`#0e1621`), Logbook Body (`#273e55`), Muted Slate (`#4a6684`)
- **On-Hangar Text (WCAG AA verified):** `#ffffff` (`16.85:1`), `#f2c900` (`10.53:1`), `#d2deec` (`12.36:1`), `#b9cde0` (`10.33:1`), `#8fa7bf` (`6.78:1`)
- **Semantic tones (AA verified):** each tone is a soft fill, a darker ink of the same hue, and a 1px tonal border. Status pills, feedback banners and alert panels share them.
  - `ready`: `#e6f6ee` fill / `#13653f` ink (`6.34:1`)
  - `warn`: `#fef3e6` fill / `#9a3d0a` ink (`6.30:1`)
  - `danger`: `#fdecec` fill / `#9b1c1c` ink (`7.14:1`)
  - `navy`: `#e8f0f8` fill / `#16497b` ink (`8.03:1`)
  - `neutral`: `#eaf0f6` fill / `#334155` ink (`9.02:1`)
- **Live Indicator Dots:** Rendered strictly for the live connection state (`Online` / `Offline`).

## Typography

- **Display:** `Sora` (`600`/`700`, tight tracking `-0.02em` to `-0.03em`) for page titles and section headings.
- **Body & UI Controls:** `Inter` (sentence-case) for navigation links, buttons, form labels, and BlockNote research prose (`65–75ch`).
- **Status text:** `Inter` `12px` `600`, Title Case (`Needs Review`), through `enumLabel` in `packages/shared`. Never show a raw enum or uppercase mono.
- **Note body headings:** `Sora` at `24px`, `20px` and `17px` for levels 1 to 3, below the `28px` note title.
- **Telemetry & Module Codes:** `IBM Plex Mono` (`tabular-nums`) for strip headers (`ESPYRO / CREW ID`), flight codes, voltages, cycles, durations, NRP, and `@username`. Always preserve `normal-case` for SI units (`mΩ`, `mAh`, `mm:ss`).

## Geometry, Container & Elevation

- **Container:** `max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8` (Note Editor sheet uses `max-w-[880px]` for optimal reading comfort).
- **Sharp Aviation Radii:** Tables and native panels `0px`, Astryx cards `3px`, buttons `3px` (`rounded-[3px]`), inputs/selects `2px` (`rounded-[2px]`). The one round shape is the status and category pill.
- **Flat-by-Default Elevation:** Resting panels use `1px solid #c9d4e0` borders and tonal contrast (`#f5f7fa` / `#ffffff` / `#eaf0f6` / `#0a1e33`), never blurred card shadows. Shadows (`shadow-sheet`, `shadow-popover`) appear strictly on floating overlays and the centered auth sheet.
- **Glass Dose Cap (R-10):** blur on two surfaces only: the sticky top navbar and the backdrop of an open `<dialog>`.

## Signature Brand Assets & Motifs

- **Brand Lockup (`espyro-website-main/public/brand/`):**
  - Sticky Top Navbar (light): `nav-mark.png` (`h-8`) + `nav-word-navy.png` (`h-[22px]`)
  - Login/Register Hangar Hero (dark): `nav-mark-white.png` + `nav-word-white.png` (`fetchPriority="high"`)
  - Printable QR stickers: trimmed `espyro-logo-full-original-black.png`
  - PENS attribution: lightweight `pens-compact.png` (`162×150` transparent PNG)
- **Shared SVG Motifs (`AviationMotifs.tsx`):**
  - `Star`: 4-point compass spark marking active navbar link (`#886d00`, `4.96:1` on white), strip headers, and list anchors.
  - `Feathers`: `61×9` 3-slash wing bar accent below `PageHeader` titles and hero headers. It is the header's only ornament.
  - `Corners` / `Reticle`: 4 L-shaped corner brackets snapping inward on hover/focus-within (`150ms`).
  - `Contours`: Low-opacity (`0.06` to `0.12`) topographic contours on the Login Hangar panel and `EmptyState`.

## Core Components

- **Top Navbar (`AppShell`):** `64px` desktop / `56px` mobile bar (`bg-white/95 backdrop-blur-md`) that stays visible on every page while scrolling. The sync `StatusStrip` lives inside the same sticky header, above the bar, so it never covers the navigation. `--strip-h` holds its height (`0rem` or `2.25rem`); any other sticky element adds it to its own `top`. Keep `overflow-x: clip` on `html` and `body`: `hidden` creates a scroll container and breaks sticky. Also: active link marked with bold navy + `<Star/>` underneath, live sync button, account popover (`EL` + `pensCompact`), and Light-Mode mobile drawer (`role="dialog"`, `aria-modal="true"`, `Escape`). The drawer scrolls as one panel with its header pinned, so Logout stays reachable on short and landscape screens. `main` and the drawer add `env(safe-area-inset-bottom)` to their bottom padding.
- **`PageHeader`:** no band and no module code: optional `PageBreadcrumb`, `Sora` title (`28px`, `32px` from `sm`) + `<Feathers/>`, description, actions on the right, and a hairline underneath.
- **Dashboard scorecard:** four Hangar Deep cells (`gap-px bg-[#294666]`), sentence-case label, mono `tabular-nums` value and unit. No gauge: there is no target to measure against. Below it, a main column (attention, recent flights) and a side rail (review queue, recent notes) of Astryx `Card` + `List`.
- **Filter bars:** Astryx `SegmentedControl` (`size="lg"`) for the main category, `Selector` for secondary filters, `TextInput` for search. Form fields stay native (`ui/Input`), because Astryx has no number or date input.
- **`StatusChip` / `NoteStatusChip`:** One pill for status and category labels: the same size and padding everywhere, a soft tonal fill, darker ink and a 1px tonal border. Status adds a `12px` SVG mark. Each tone has its own shape, so status never depends on color alone: filled check circle (`ready`), triangle (`warn`), cross (`danger`), half-filled circle (`navy`), dashed circle (`neutral`). Note statuses map to `Draft` neutral, `In Progress` navy, `Verified` ready, `Needs Review` warn. Plain labels such as `Mechanical` or `Leader` carry no mark.
- **`Button`:** renders Astryx `Button`; all sizes are `44px` high with `16px` side padding. `primary` (Signal) is the one main action of a group, `ghost` (outline) the second, `subtle` (text only, fill on hover) the rest. `secondary` (navy) and `danger` stay for their existing uses. `buttonClass()` gives the same look to a file input label.
- **Knowledge note list:** cards grouped by division under an `h2` with a count, in 1, 2 (`md`) or 3 (`xl`) columns. A card is one link: sub-team pill and status pill, the title as focal point, then original author with creation date and last editor with update date and version (PRD metadata). Hover lifts it `2px` and snaps the `Reticle` corners in. No excerpt.
- **`CrewCard`:** `Reticle` wrapper + `#eaf0f6` header strip (`ESPYRO / CREW ID` + `<Star/>`) + framed `56px` square monogram with `<Corners/>` + metadata grid.
- **`Logbook` & `DataPlate`:** `Logbook` keeps its sharp `#eaf0f6` header strip, hover rows and **Mobile Card List** below `768px`; `DataPlate` is an Astryx `MetadataList` in columns inside a `Card`.
- **Notion-Style `NoteEditorPage`:** Unified `#ffffff` document sheet (`max-w-[880px]`, sharp `0px`) crowned by `#eaf0f6` strip header (`KNOWLEDGE / RESEARCH NOTE`), borderless title that wraps and grows, aligned label/value properties, a `Perlu ditinjau` banner with the review note, and `overflow: visible` BlockNote editor.
  - *Desktop:* `72px` gutter with the add/drag side menu centered on the first line of a block. The breadcrumb and Save row sticks below the navbar.
  - *Mobile:* `16px` gutter, no side menu. A fixed bar above the bottom navigation holds `Tambah Blok` and Save (`44px` each). Tables use `14px` text and scroll sideways inside their own wrapper when they have four or more columns.
  - *Review actions:* `Set Draft` and `Set In Progress` are `subtle`, `Set Needs Review` `ghost`, `Set Verified` `primary`. On phones they form a 2x2 grid; from `sm` the last two sit on the right.
  - *Panduan Menulis:* a centered `<dialog>` sized to its content (`34rem` wide at most), with a scrolling body on short screens. It closes with `Escape`, the close button or a click on the backdrop.
  - *Files:* images and attachments need a Bearer token. Load them through `resolveFileUrl` and `downloadFile` in `lib/api.ts`, never with a direct `/api` link.
- **Modal / Drawer, Toast, Skeleton, EmptyState:** New modals use a native `<dialog>` with `.espyro-dialog` and `showModal()`, which brings the focus trap, `Escape` and focus return. Sharp `border-chart` chrome, `Escape` support, `.skeleton-shimmer` (`#eaf0f6` / `#f5f7fa`), and `Reticle`-framed `EmptyState` with single actionable CTA.

## Operational Motion Standards

- **Route enter (`.page-enter`):** `opacity 0 -> 1`, `translateY(6px -> 0)`, `220ms cubic-bezier(.22, 1, .36, 1)`.
- **Reticle hover/focus snap:** `Corners` inset & opacity transition `150ms`. Note cards also lift `2px` over `200ms`.
- **Dialog:** fades and rises `8px` over `180ms ease-out` while the backdrop blurs to `4px`, on open and on close.
- **Interactive feedback:** Buttons `active:scale-[0.985]` `150ms`; expandable chevron/plus `rotate-45` `180ms`.
- **Reduced motion:** All transitions and shimmers halt cleanly under `@media (prefers-reduced-motion: reduce)`.
- **Excluded marketing overhead:** No `lenis` smooth-scroll hijacking, no `three.js` 3D canvases, and no slow `800ms` scroll reveals.

## Do's and Don'ts

- **Do** title panels and page sections with a sentence-case `Sora` heading. The mono uppercase strip header is reserved for the Crew ID cards and the note sheet.
- **Do** reuse `AviationMotifs` (`Star`, `Feathers`, `Corners`, `Contours`, `PageHeader`) so every operational page unmistakably belongs to ESPYRO.
- **Do** reserve Hangar Deep (`#0a1e33`) for high-contrast anchor zones (Login hero & Dashboard scorecard) and keep working tables/forms/editors Light Mode.
- **Do** keep UI copy free of em dashes (`—`), literal markdown backticks, and buzzwords; keep SI units (`mΩ`) `normal-case`.
- **Do** maintain `min-h-11` (`44px`) touch targets, `cursor: pointer`, visible `:focus-visible`, and zero horizontal scroll at `390px`.
- **Don't** fall back to generic rounded-xl SaaS cards, blanket drop shadows, glass soup, or unstyled empty states.
- **Don't** use pills for anything but status and category chips, set status in uppercase mono, or tell states apart by color alone.
- **Don't** add endless pulsing loops or decorative dots on static labels.
