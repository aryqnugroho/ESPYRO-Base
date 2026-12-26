---
name: "ESPYRO Base"
description: "ESPYRO Ground Control Workspace: a rounded bento in ESPYRO navy, hangar and signal yellow. Flat colour tiles, notched corners, pill controls, large Sora numerals, and white panels for every working surface."
dial: "ENERGY 3 / RHYTHM 3 / MOTION 2"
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
  figure-lg:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 600
    lineHeight: 1.0
    letterSpacing: "-0.04em"
  figure:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.0
    letterSpacing: "-0.035em"
  display:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  section:
    fontFamily: "Sora, Inter, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.02em"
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
    fontFamily: "Inter, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  status:
    fontFamily: "Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.667
    letterSpacing: "0em"
  code:
    fontFamily: "IBM Plex Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
    fontFeature: '"tnum" 1'
rounded:
  mark: "8px"
  field: "14px"
  panel: "22px"
  tile: "28px"
  pill: "999px"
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
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.hangar}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  status-tag:
    backgroundColor: "{colors.strip}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "3px 10px 3px 4px"
    typography: "{typography.status}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 14px"
    height: "48px"
  card-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "20px"
  tile-signal:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "24px"
  tile-hangar:
    backgroundColor: "{colors.hangar}"
    textColor: "{colors.surface}"
    rounded: "{rounded.tile}"
    padding: "24px"
  tile-navy:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.tile}"
    padding: "24px"
  tile-haze:
    backgroundColor: "{colors.haze}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "24px"
---

# Design System: ESPYRO Base

## Overview

**Creative North Star: "ESPYRO Ground Control Workspace"**

**Dial:** `ENERGY 3 / RHYTHM 3 / MOTION 2`

ESPYRO Base is the team's daily tool, so it should feel like something you want to open. The screen is a bento of flat colour tiles in the ESPYRO palette, with large numerals, round controls and generous corners. Everything a person has to read closely or fill in (tables, forms, the note editor) sits on a white panel, because the app is used outdoors in direct sunlight.

The palette, the logo and the yellow four-point star are the identity and do not change. The shapes no longer copy the landing page (`https://espyro.vercel.app/`), which keeps its sharp chart look.

**Owner decision (2026-12-25):** bento layout, pill buttons and rounded corners are a direct request, based on four reference images. They are not defaults to be filtered out.

**Component library:** Astryx (`@astryxdesign/core`, pinned, beta). Every color, radius and shadow value lives once, in `@theme` of `apps/web/src/styles/index.css`. `espyroTheme.ts` points the Astryx tokens at those variables. Change a value there, never on a page: a hex code in a `.tsx` file is a bug.

## Color Tokens

- **Primary:** Aviation Navy (`#16497b`), Hangar Deep (`#0a1e33`)
- **Accent:** Signal Yellow (`#f2c900`), Signal Hover (`#ffe254`), Signal Edge (`#d4b000`), Signal Ink (`#886d00`, yellow marks on white).
- **Neutrals (navy-tinted):** Chart Paper (`#f5f7fa`), Instrument White (`#ffffff`), Telemetry Strip (`#eaf0f6`), Chart Hairline (`#c9d4e0`), Cockpit Ink (`#0e1621`), Logbook Body (`#273e55`), Muted Slate (`#4a6684`), Haze (`#b9cde0`)
- **Text per tile (WCAG AA verified):**

  | Tile | Main text | Second text | Main button |
  | :--- | :--- | :--- | :--- |
  | `signal` | `ink` `11.36:1` | `ink`. `muted` fails here. | `hangar` |
  | `hangar` | white `16.85:1` | `haze` `10.33:1` | `signal` |
  | `navy` | white `9.24:1` | `haze` `5.66:1` | `signal` |
  | `haze` | `ink` | `body` | `hangar` |
  | white panel | `ink` | `muted` `5.96:1` | `signal` |

- **Where yellow goes:** at most one yellow tile per screen. Beyond that, yellow is the main action, the active marker and the star.
- **Status colors:** one value per status, used for the status mark, text and fill. White on it always passes AA. On `paper` or `strip` use `warn` for marks only: its text drops to `4.09:1` there.
  - `ready` `#1c7a50`: done, healthy, charged, verified.
  - `warn` `#c2510c`: someone has to act. Never for a state that is simply in progress.
  - `danger` `#b42318`: failed, retired, missed.
  - `navy` `#16497b`: running or stored (`In Progress`, `In Flight`, `Storage`).
  - `neutral` `#4a6684`: draft, inactive, expired.
- **Live dot:** only for the real connection state (`Online` / `Offline`).

## Typography

- **Figures:** `Sora` `600` at `40px` to `56px` for the number a tile is about. The unit follows at `16px` in the tile's second text color. `mm:ss` and SI units keep their case (`mΩ`, `mAh`).
- **Headings:** `Sora` `600`. Page title `36px` (`28px` on phones), section `20px`, note body levels `24px`, `20px`, `17px`.
- **Body and controls:** `Inter`, sentence case, for navigation, buttons, labels, table headers (`13px` `500`) and note prose (`65` to `75ch`).
- **Codes:** `IBM Plex Mono` only for things a person copies or matches character by character: flight codes, pack codes, NRP, `@username`, links and file names. A number in a table is `Inter` with `tabular-nums`.
- **Status text:** `Inter` `12px` `600`, Title Case (`Needs Review`), through `enumLabel` in `packages/shared`. Never show a raw enum.
- **No small label above a heading.** The heading says it.

## Geometry & Elevation

- **Container:** `max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8`. The note sheet uses `max-w-[880px]`.
- **Radius means role:**

  | Token | Value | Used for |
  | :--- | :--- | :--- |
  | `rounded-tile` | `28px` | Colour tiles, dialogs, the auth sheet |
  | `rounded-panel` | `22px` | White panels, menus, banners |
  | `rounded-field` | `14px` | Inputs, selects, blocks inside a panel, images |
  | `rounded-mark` | `8px` | Small marks, skeleton bars, tooltips |
  | `rounded-full` | pill | Buttons, chips, segmented controls, navigation |

- **Colour separates, shadow lifts.** A tile is flat: no border and no shadow. A white panel has `shadow-rest`. `shadow-raised` is for a hovered clickable card and `shadow-overlay` for anything floating. Shadows are navy (`rgb(10 30 51)`), never black.
- **No tile in a tile, no panel in a panel.** A block inside a panel is `bg-paper` with `rounded-field`, without a border.
- **No glass:** nothing uses `backdrop-filter`.
- **Page ground (`.chart-ground`):** plain `paper` with a few four-point stars (`chart-stars.svg`), one of them large and yellow. On route and tab changes (`chartGround.ts`) the stars pan along a short arc (`560ms`), and they drift at 15% of the scroll speed. Contour lines do not appear here. They live inside colour tiles. A star can drift behind text, so text that sits directly on the ground is `body`, `navy` or `hangar`: `muted` on yellow is only `3.72:1`.

## Signature

- **Notched tile (`.notch`):** a tile whose top right corner is cut out in a smooth curve, with a round arrow button in the gap. It means "this whole card opens something", so only a link gets it. The cut is a CSS mask, so it works on any ground and in any tile color.
- **Star:** the yellow four-point star from the logo. It marks the active navigation item, sits on the ground, and appears once, large, on the auth panel and the Dashboard hero.
- **Contours:** topographic lines at `0.1` to `0.2` opacity, bleeding off one corner of a colour tile. At most one or two tiles per screen carry them. They stay faint enough that text on top keeps AA.
- **Brand files:** referenced through `apps/web/src/config/brandAssets.ts`. Navbar `nav-mark.png` + `nav-word-navy.png`, auth panel the white pair (`fetchPriority="high"`), QR stickers `espyro-logo-full-original-black.png`, PENS `pens-compact.png`.

## Core Components

- **`Tile` (`ui/Tile.tsx`):** a colour block with a tone (`signal`, `hangar`, `navy`, `haze`, `surface`), and an optional label, figure and unit. With `to` it becomes a link with the notch. With `contours` it carries the line decoration.
- **Navigation (`AppShell`):** on desktop a solid white sticky bar with the links in one `strip` pill. The active link is a hangar pill and the yellow star slides to it. On phones the header keeps the logo, sync state and menu. Below, a floating hangar bar holds four links and a yellow `+` in the middle, which opens a dialog with three shortcuts to existing pages (Pre-Flight, new note, scan a battery). `StatusStrip` lives inside the sticky header. `--strip-h` holds its height and any other sticky element adds it to its own `top`. Keep `overflow-x: clip` on `html` and `body`: `hidden` breaks sticky. `main` reserves the height of the floating bar plus `env(safe-area-inset-bottom)`.
- **`PageHeader`:** optional `PageBreadcrumb`, title, description, actions on the right. No underline and no ornament.
- **Dashboard:** a yellow hero that greets the person and says in one sentence what needs attention, a tall hangar tile with total air time and one bar per recent flight, then three equal white tiles. Yellow and hangar are the only colour blocks and only the hangar tile carries contours (owner, 2026-12-26: five colours read as noise). On phones the hero controls stack at one width. Below come attention, review queue, recent flights and recent notes. Bars show only real flights and are hidden when there are fewer than two. Each bar is a trail that climbs from a thin runway line, `navy` at the ground to `haze` at the tip (the one gradient on a tile, it shows direction). A yellow star with the time sits on the longest flight only, and moves to the bar under the pointer or focus, which turns yellow.
- **Filter bars:** Astryx `SegmentedControl` (hangar pill for the choice) for the main category, `Selector` for secondary filters, `TextInput` for search. All are pills, and `Tabs` is a pill strip. Wrap every `SegmentedControl` in `FilterScroller`, or a filter wider than the phone cannot be swiped. On phones search, tabs, segmented filter and selectors share both edges: one control per row, or two equal selectors side by side.
- **Dropdowns:** one look everywhere. A filter is an Astryx `Selector` (pill) with `placement="below"`, so the list never covers its trigger. A form field is `Select` in `ui/Input.tsx`, a native `<select>` styled through `appearance: base-select` (`.select-chevron`). Both open a white `rounded-panel` list with `44px` rows, a `strip` fill and a check on the choice. Browsers without `base-select` show their system list. Never write a bare `<select>` without `.select-chevron`.
- **`Button`:** Astryx `Button` as a pill, `44px` high. `primary` (yellow) is the one main action of a group, `secondary` (hangar) the main action on a yellow tile, `ghost` (outline) the second, `subtle` the rest, `danger` for destructive actions. A round icon button is `44px` or larger. `buttonClass()` gives the same look to a link or a file input label.
- **`StatusChip` / `EnumChip`:** a `strip` pill with a round colored mark. Each tone has its own glyph, so status never depends on color alone: check (`ready`), exclamation mark (`warn`), cross (`danger`), play (`navy`), ring (`neutral`). It keeps the `strip` fill on colour tiles. Use `EnumChip status={...}` for any status from the API. A tag is for state that changes. Sub-team, category, role and event type are plain text, and `ActiveState` tags only `Inactive`.
- **`Banner`:** a white or `strip` panel with the round mark, for success, warning and error messages. `err` announces as `alert`, the others as `status`.
- **`Logbook`:** a white panel with quiet `Inter` headers, hairlines between rows and a hover fill. Below `768px` each row becomes a card. `DataPlate` is a label and value grid.
- **Batteries:** a card per pack with a charge mark, cycles as the figure and the same actions as before.
- **Knowledge notes:** notched white cards grouped by division: sub-team and status, title as focal point, then author and last editor. No excerpt.
- **`CrewCard`:** round monogram, name, role, then NRP, Angkatan and Prodi.
- **`ActionIconGroup`:** row actions as `44px` round icon buttons in one pill, with a sliding highlight and one clamped tooltip.
- **`NoteEditorPage`:** a white sheet (`max-w-[880px]`), a borderless title that wraps, aligned properties and a BlockNote editor with `overflow: visible`.
  - *Desktop:* `72px` gutter with the side menu centered on the first line of a block. The breadcrumb and Save row sticks below the navbar.
  - *Mobile:* `16px` gutter, no side menu. A white pill floating above the navigation holds `Tambah Blok` and Save. Tables with four or more columns scroll inside their own wrapper.
  - *Review actions:* `Set Draft` and `Set In Progress` are `subtle`, `Set Needs Review` `ghost`, `Set Verified` `primary`. On phones they form a 2 by 2 grid.
  - *Files:* images and attachments need a Bearer token. Load them through `resolveFileUrl` and `downloadFile`, never with a direct `/api` link.
- **Dialog and drawer:** native `<dialog>` with `.espyro-dialog` and `showModal()`, which brings the focus trap, `Escape` and focus return. Every confirmation uses `ConfirmDialog` (`ui/ConfirmDialog.tsx`), never `window.confirm`. Its confirm button names the action, and is `danger` for archiving and deleting.
- **Skeletons (`ui/Skeletons.tsx`):** each one mirrors the layout it replaces and is wrapped in `Loading`. On hangar or navy add `.skeleton-dark`. Never show a placeholder `0`, never delay data, and keep the previous list while a filter changes.
- **`EmptyState`:** says what is missing and offers one next step. A failed request says so and offers `Coba Lagi`, never "belum ada data".
- **`AuthFrame`:** the hangar panel with logo, large star and contours beside a white form, shared by Login and Register.
- **`Profile`:** the identity sits on a hangar tile beside the white form.

## Motion

- **Route change:** a single `.page-enter` (`220ms`, `8px` rise and fade). Navigation and ground stay live. `scrollbar-gutter: stable` prevents sideways shifts.
Motion follows the star of the logo: it takes off, flies an arc and lands (owner, 2026-12-26). `--ease-spring` overshoots once by a few percent and is only for things the hand sets in motion. Everything else uses `--ease-out`.

- **Data arriving (`.content-enter`):** `280ms`, opacity only. Card grids use `.stagger` instead: first to last, `35ms` apart, all in place within `0.5s`.
- **Flight bars (`.flight-trail`):** climb from the runway line in `520ms`, oldest first and `60ms` apart. The star fades in on the longest one at the end.
- **Sliding mark (`useSlidingMark`):** a short wind-up, a stretch at full speed, a squash on landing (`360ms`) in the desktop nav, the phone bar and `Tabs`. In the phone bar it hops in an arc behind the yellow plus. In the desktop nav its star swings past and settles last. The new label changes color as the mark arrives.
- **Clickable card (`.lift`):** rises `3px` in `200ms`, its arrow follows `40ms` later. Pressing shrinks it to `0.985`.
- **Press (`.key`):** squashes to `1.01 × 0.94` in `90ms` and springs back in `320ms`. A checkbox dips to `0.8` the same way.
- **Dropdown and account menu:** unfold from their trigger in `240ms` and close in `120ms`.
- **Shortcuts sheet (`.quick-sheet`):** grows out of the yellow plus in `360ms` while the page dims, and its three rows swing up one after the other.
- **Pre-Flight complete (`.star-land`):** when the last item is checked the star flies onto the checklist tile (`620ms`). This is the one celebration in the app.
- **Dialog and drawer:** `220ms` in and out over a dimmed hangar backdrop.
- **No permanent transform** on the page wrapper or an ancestor of a sticky element: it breaks the note toolbar.
- **Reduced motion:** transitions, delays, shimmer, arcs and slides stop under `prefers-reduced-motion: reduce`.
- No scroll hijacking, no 3D canvas, no endless loops.

## Do's and Don'ts

- **Do** give each screen one focal point: the yellow tile, or the largest figure.
- **Do** vary tile widths by importance. Four equal tiles in a row is a scorecard, not a bento.
- **Do** keep tables, forms, the editor and dialogs white.
- **Do** keep `min-h-11` touch targets, `cursor: pointer`, visible `:focus-visible` and zero horizontal scroll at `390px`.
- **Do** keep UI copy free of em dashes, markdown backticks and buzzwords.
- **Don't** add a color outside the token list, a gradient, a glow or a glass surface.
- **Don't** put `muted` text on yellow, or `warn` text on `strip`.
- **Don't** turn everything into a pill: fields and panels keep their own radius.
- **Don't** use mono for numbers, headings or table headers.
- **Don't** tint a card by status, use colored side stripes, or tell states apart by color alone.
