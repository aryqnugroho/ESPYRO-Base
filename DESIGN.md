---
name: "ESPYRO Base"
description: "ESPYRO Ground Control Workspace design system synced with espyro-website-main: sharp aviation geometry, Hangar contrast accents, light-mode operational precision, and Notion-style technical documentation."
dial: "ENERGY 2 / RHYTHM 2 / MOTION 3"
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
  haze: "#b9cde0"
  signal-edge: "#d4b000"
  signal-ink: "#886d00"
  ready: "#1c7a50"
  warn: "#c2510c"
  danger: "#b42318"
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
    fontSize: "2rem"
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: "-0.02em"
    fontFeature: '"tnum" 1'
rounded:
  base: "3px"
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
    rounded: "{rounded.base}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.base}"
    padding: "0 16px"
    height: "44px"
  status-tag:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "1px 8px"
    typography: "{typography.status}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.base}"
    padding: "0 12px"
    height: "44px"
  card-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "16px"
---

# Design System: ESPYRO Base

## Overview

**Creative North Star: "ESPYRO Ground Control Workspace"**

**Dial:** `ENERGY 2 / RHYTHM 2 / MOTION 3`

ESPYRO Base is the internal operational companion to `espyro-website-main` (`https://espyro.vercel.app/`). It inherits the exact visual DNA of the landing page: Aviation Navy (`#16497b`), Hangar Deep (`#0a1e33`), Signal Yellow (`#f2c900`), Chart Strip (`#eaf0f6`), sharp corners, hairline borders (`#c9d4e0`), layered navy shadows, signature aviation motifs (`Star`, `Feathers`, `Corners`, `Contours`), and short operational transitions (`120ms` to `360ms`).

All working surfaces (tables, forms, registries, BlockNote document editor, and mobile drawer) stay **strictly Light Mode** for outdoor airfield legibility. Hangar Deep (`#0a1e33`) is applied deliberately as a high-contrast anchor on the Login/Register identity panel and the Dashboard scorecard.

**Component library:** Astryx (`@astryxdesign/core`, pinned, beta). Every color and shadow value lives once, in `@theme` of `apps/web/src/styles/index.css`. `espyroTheme.ts` points the Astryx tokens at those variables. Change a value there, never on a page: a hex code in a `.tsx` file is a bug. Page layouts start from Astryx templates (`astryx template --list`) with their demo data removed.

## Color Tokens

- **Primary:** Aviation Navy (`#16497b`), Hangar Deep (`#0a1e33`)
- **Accent:** Signal Yellow (`#f2c900`), Signal Hover (`#ffe254`), Signal Edge (`#d4b000`, the border of a yellow button), Signal Ink (`#886d00`, yellow marks on white). Yellow means the one main action or the active marker, nothing else.
- **Neutrals (Navy-tinted):** Chart Paper (`#f5f7fa`), Instrument White (`#ffffff`), Telemetry Strip (`#eaf0f6`), Chart Hairline (`#c9d4e0`), Cockpit Ink (`#0e1621`), Logbook Body (`#273e55`), Muted Slate (`#4a6684`)
- **On-Hangar Text (WCAG AA verified):** `#ffffff` (`16.85:1`), `#f2c900` (`10.53:1`), Haze `#b9cde0` (`10.33:1`)
- **Status colors:** one value per status, used for the status mark, text and fill. White on it always passes AA. On `paper` or `strip` use it for marks only: `warn` text drops below 4.5:1 there.
  - `ready` `#1c7a50` (`5.32:1`): done, healthy, charged, verified.
  - `warn` `#c2510c` (`4.69:1`): someone has to act. Never for a state that is simply in progress. On `strip` it reaches only `4.09:1`, so set text there in navy.
  - `danger` `#b42318` (`6.57:1`): failed, retired, missed.
  - `navy` `#16497b`: running or stored (`In Progress`, `In Flight`, `Storage`).
  - `neutral` `#4a6684`: draft, inactive, expired.
- **Live Indicator Dots:** Rendered strictly for the live connection state (`Online` / `Offline`).

## Typography

- **Display:** `Sora` (`600`/`700`, tight tracking `-0.02em` to `-0.03em`) for page titles and section headings.
- **Body & UI Controls:** `Inter` (sentence-case) for navigation links, buttons, form labels, and BlockNote research prose (`65–75ch`).
- **Status text:** `Inter` `12px` `600`, Title Case (`Needs Review`), through `enumLabel` in `packages/shared`. Never show a raw enum or uppercase mono.
- **Note body headings:** `Sora` at `24px`, `20px` and `17px` for levels 1 to 3, below the `28px` note title.
- **Telemetry & Module Codes:** `IBM Plex Mono` (`tabular-nums`) for strip headers (`ESPYRO / CREW ID`), flight codes, voltages, cycles, durations, NRP, and `@username`. Always preserve `normal-case` for SI units (`mΩ`, `mAh`, `mm:ss`).

## Geometry, Container & Elevation

- **Container:** `max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8` (Note Editor sheet uses `max-w-[880px]` for optimal reading comfort).
- **Sharp Aviation Radii:** `3px` everywhere: panels, buttons, inputs, tags and dialogs. Nothing is a pill. Small live dots are the only round shape of our own.
- **Elevation:** shadows are navy (`rgb(10 30 51)`), never black, and always mean height. Each level has one job:

  | Token | Used for |
  | :--- | :--- |
  | `shadow-key` | Buttons. They stand proud of the panel and go down when pressed. |
  | `shadow-rest` | `.panel`, Astryx cards, the navbar and standalone banners. |
  | `shadow-raised` | A hovered `.lift` card and the Hangar scorecard. |
  | `shadow-overlay` | Anything floating: account menu, drawer, dialogs, BlockNote menus, the auth sheet. |
  | `inset-shadow-field` | Text inputs, so they read as recessed. |

- **One raised surface:** use the `.panel` class for every block on the paper canvas. A box inside a panel stays flat, with a hairline or `bg-paper`. Never stack a panel in a panel.
- **No glass:** nothing uses `backdrop-filter`. A translucent navbar smeared the content scrolling under it on phones, so the navbar is solid and dialog backdrops only dim.
- **Page ground (`.chart-ground`):** contour lines (`chart-ground.svg`, navy at 12 to 18%) over a `strip` to `paper` gradient, with a few ESPYRO stars (`chart-stars.svg`) sitting on the lines. The stars are scattered by hand in mixed sizes over a 3 by 2 tile area, so about three show on a desktop screen, never in rows or mirrored pairs, and only one is yellow. No grid, crosses or other marks. On route and tab changes (`chartGround.ts`), both layers pan together through CSS `translate` (`560ms` ease-out) along a smooth arc within half a tile, starting immediately on frame 1 while staying anchored to their contour lines. The ground also drifts at 15% of the scroll speed (CSS scroll timeline, no JavaScript). Browsers without scroll timelines and reduced motion get the same ground, still. Every full-screen wrapper (`AppShell`, Login, Register, the reload skeleton) carries this class and no `bg-paper`, which would hide it. Text straight on the ground uses `ink`, `hangar` or `body`; reserve `muted` for short captions.

## Signature Brand Assets & Motifs

- **Brand Lockup (`espyro-website-main/public/brand/`):**
  - Sticky Top Navbar (light): `nav-mark.png` (`h-8`) + `nav-word-navy.png` (`h-[22px]`)
  - Login/Register Hangar Hero (dark): `nav-mark-white.png` + `nav-word-white.png` (`fetchPriority="high"`)
  - Printable QR stickers: trimmed `espyro-logo-full-original-black.png`
  - PENS attribution: lightweight `pens-compact.png` (`162×150` transparent PNG)
- **Shared SVG Motifs (`AviationMotifs.tsx`):**
  - `Star`: 4-point compass spark marking active navbar link (`#886d00`, `4.96:1` on white), strip headers, and list anchors.
  - `Feathers`: `61×9` 3-slash wing bar accent below `PageHeader` titles and hero headers. It is the header's only ornament.
  - `Corners` / `Reticle`: 4 L-shaped corner brackets that lock inward when the parent `.group` link is hovered or focused (`200ms`). Only clickable cards get this response.
  - `Contours`: Low-opacity (`0.06` to `0.12`) topographic contours on the Login Hangar panel and `EmptyState`.

## Core Components

- **Top Navbar (`AppShell`):** `64px` desktop / `56px` mobile bar (solid `bg-surface` with `shadow-rest`) that stays visible on every page while scrolling. The sync `StatusStrip` lives inside the same sticky header, above the bar, so it never covers the navigation. `--strip-h` holds its height (`0rem` or `2.25rem`); any other sticky element adds it to its own `top`. Keep `overflow-x: clip` on `html` and `body`: `hidden` creates a scroll container and breaks sticky. Also: active link marked with bold navy + `<Star/>` underneath, live sync button, account popover (initials + `pensCompact`), and Light-Mode mobile drawer (native `<dialog>`). The drawer scrolls as one panel with its header pinned, so Logout stays reachable on short and landscape screens. `main` and the drawer add `env(safe-area-inset-bottom)` to their bottom padding.
- **`PageHeader`:** no band and no module code: optional `PageBreadcrumb`, `Sora` title (`28px`, `32px` from `sm`) + `<Feathers/>`, description, actions on the right, and a hairline underneath.
- **Dashboard scorecard:** four Hangar Deep cells with navy dividers and `shadow-raised`, sentence-case label, mono `tabular-nums` value and unit. No gauge: there is no target to measure against. Below it, a main column (attention, recent flights) and a side rail (review queue, recent notes) of Astryx `Card` + `List`.
- **Filter bars:** Astryx `SegmentedControl` (`size="lg"`) for the main category, `Selector` for secondary filters, `TextInput` for search. Form fields stay native (`apps/web/src/components/ui/Input.tsx`), because Astryx has no number or date input.
- **`StatusChip` / `EnumChip` (strip label):** Inter `12px` `600` in Hangar on `strip`, a hairline frame, `3px` corners. Only the `11px` mark carries color, and each tone has its own silhouette, so status never depends on color alone: circle with a check (`ready`), triangle (`warn`), square with a cross (`danger`), play triangle (`navy`), open ring (`neutral`).
  - Use `EnumChip status={...}` for any status from the API. It holds the only status-to-tone map in the app.
  - A tag is for state that changes. Sub-team, category, checklist scope, role, data source and event type are plain text.
  - The normal case needs no tag: `ActiveState` prints `Active` as text and tags only `Inactive`.
- **`Banner`:** the same language one size up (`40px` `strip` cell with the mark, white body, ink text) for success, warning and error messages. `err` announces as `alert`, the others as `status`. Add `shadow-rest` when it stands on the canvas, keep it flat inside a panel.
- **Skeletons (`ui/Skeletons.tsx`):** each one mirrors the layout it replaces: `SkeletonRows` (lists and `Logbook`), `CardSkeletons` (notes, crew), `DetailSkeleton` (flight, battery, pre-flight), `PageSkeleton` (route loading) and a shell-shaped one on reload. Wrap them in `Loading`, which announces the wait. On Hangar add `.skeleton-dark`. Never show a placeholder number such as `0` while loading, never delay data to show a skeleton, and keep the previous list on screen while a filter changes (`keepPreviousData`).
- **`Tabs`:** wraps Astryx `TabList` with `role="tablist"` and a linked panel. One indicator slides between tabs, and the content enters from the side of travel. Use it for every tabbed page.
- **`Button`:** renders Astryx `Button`; all sizes are `44px` high with `16px` side padding. `primary` (Signal) is the one main action of a group, `ghost` (outline) the second, `subtle` (text only, fill on hover) the rest. `secondary` (navy) and `danger` stay for their existing uses. `buttonClass()` gives the same look to a link or a file input label. A custom button takes the `.key` class for the same shadow and press.
- **Knowledge note list:** cards grouped by division under an `h2` with a count, in 1, 2 (`md`) or 3 (`xl`) columns. A card is one link: sub-team as text and the status tag, the title as focal point, then original author with creation date and last editor with update date and version (PRD metadata). No excerpt.
- **`CrewCard`:** `.panel` with a `#eaf0f6` header strip (`ESPYRO / CREW ID` + `<Star/>`), a framed `56px` square monogram with `<Corners/>`, then NRP, Angkatan and Prodi. The role line names the division only for a Division Leader.
- **`Logbook` & `DataPlate`:** `Logbook` is a `.panel` with a `#eaf0f6` header strip, hover rows and a **Mobile Card List** below `768px`; `DataPlate` is an Astryx `MetadataList` in columns inside a `Card`.
- **`ActionIconGroup` (`ui/IconActions.tsx`):** compact row-action bar (`44x44px` icon buttons inside a bordered `.key` group) used in Modular Settings. One sliding semantic highlight glides between icons over `200ms`, icons pop/swap via `.icon-swap` (`180ms`), and a single viewport-clamped Hangar tooltip (`role="tooltip"`, portaled to `document.body`) follows hover/focus without clipping inside table wrappers.
- **Notion-Style `NoteEditorPage`:** Unified `#ffffff` document sheet (`max-w-[880px]`, a `.panel`) crowned by `#eaf0f6` strip header (`KNOWLEDGE / RESEARCH NOTE`), borderless title that wraps and grows, aligned label/value properties, a `Perlu ditinjau` banner with the review note, and `overflow: visible` BlockNote editor.
  - *Desktop:* `72px` gutter with the add/drag side menu centered on the first line of a block. The breadcrumb and Save row sticks below the navbar.
  - *Mobile:* `16px` gutter, no side menu. A fixed bar above the bottom navigation holds `Tambah Blok` and Save (`44px` each). Tables use `14px` text and scroll sideways inside their own wrapper when they have four or more columns.
  - *Review actions:* `Set Draft` and `Set In Progress` are `subtle`, `Set Needs Review` `ghost`, `Set Verified` `primary`. On phones they form a 2x2 grid; from `sm` the last two sit on the right.
  - *Panduan Menulis:* a centered `<dialog>` sized to its content (`34rem` wide at most), with a scrolling body on short screens. It closes with `Escape`, the close button or a click on the backdrop.
  - *Files:* images and attachments need a Bearer token. Load them through `resolveFileUrl` and `downloadFile` in `lib/api.ts`, never with a direct `/api` link.
- **Dialog, Drawer, Skeleton, EmptyState:** every modal is a native `<dialog>` with `.espyro-dialog` and `showModal()`, which brings the focus trap, `Escape` and focus return. The mobile drawer adds `.espyro-drawer` and enters from the right. Loading uses the shapes in `ui/Skeletons.tsx` (see Skeletons below); `EmptyState` says what is missing and offers one next step.
- **Form controls:** native `input`, `select` (`.select-chevron`) and `checkbox`, styled in `index.css`. The checkbox check mark grows in; forced-colors mode gets the system control back.

## Operational Motion Standards

- **Route change (`AppRoutes` in `App.tsx`):** direct React Router swap with a single crisp GPU-composited `.page-enter` (`220ms`, `8px` rise + fade) and `scrollbar-gutter: stable` on `html` so short-to-tall page switches never shift horizontally or freeze the compositor (replacing View Transitions). Top navbar, mobile bottom quick nav, and contour ground stay live at all times. `.page-enter` sits inside `Suspense`, so it plays on the page and not on its skeleton. New pages open at the top; going back restores the scroll position. Light routes prefetch during idle time (skipping `NoteEditorPage` and Save-Data connections).
- **Data arriving (`.content-enter`):** `280ms` opacity only, when data replaces its skeleton.
- **Tabs and navbar star (`useSlidingMark`):** the mark plays from the old item to the new one over `260ms` on desktop navbar, mobile bottom quick nav (top rail + Star + icon lift), and in-page `Tabs`; tab content follows with `14px` over `220ms`.
- **Clickable card (`.lift`):** rises `3px` to `shadow-raised` over `200ms` while the `Reticle` corners lock in. The parent link is the hover target and does not move, so the edge never flickers.
- **Dialog and drawer:** `220ms` in and out, while the backdrop dims to Hangar at 50%. The account menu grows from its button in `160ms`.
- **Press (`.key`):** down `1px` with an inset shadow, `120ms`. The checklist bar fills over `200ms`; status blocks change color over `200ms`.
- **No permanent transform** on the page wrapper or any ancestor of a sticky element: it breaks the note toolbar.
- **Reduced motion:** transitions, shimmer and slides stop under `prefers-reduced-motion: reduce`. State still shows through color, mark and shadow.
- **Excluded marketing overhead:** No `lenis` smooth-scroll hijacking, no `three.js` 3D canvases, and no slow `800ms` scroll reveals.

## Do's and Don'ts

- **Do** title panels and page sections with a sentence-case `Sora` heading. The mono uppercase strip header is reserved for the Crew ID cards and the note sheet.
- **Do** reuse `AviationMotifs` (`Star`, `Feathers`, `Corners`, `Contours`, `PageHeader`) so every operational page unmistakably belongs to ESPYRO.
- **Do** reserve Hangar Deep (`#0a1e33`) for high-contrast anchor zones (Login hero & Dashboard scorecard) and keep working tables/forms/editors Light Mode.
- **Do** keep UI copy free of em dashes (`—`), literal markdown backticks, and buzzwords; keep SI units (`mΩ`) `normal-case`.
- **Do** maintain `min-h-11` (`44px`) touch targets, `cursor: pointer`, visible `:focus-visible`, and zero horizontal scroll at `390px`.
- **Don't** fall back to rounded-xl SaaS cards, black or colored glow shadows, glass soup, or unstyled empty states.
- **Don't** use pills, tinted status backgrounds, colored side stripes, or a tag for something that is not a changing state. Don't set status in uppercase mono or tell states apart by color alone.
- **Don't** add endless pulsing loops or decorative dots on static labels.
