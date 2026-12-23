# 1UP UI Contract

Version 1.1 · December 2026 · Applies to every page and game on 1upgames.xyz.

The vibe: **a machine panel, not a toy box.** Bone paper and ink in light, charcoal and bone in dark,
hairlines instead of shadows, mono labels, tight radii, and one signal colour for anything that means
"act" or "now".

## 1. Theme architecture

Three layers:

1. **Seeds** (`--theme-*`): raw palette inputs per theme.
2. **Semantic tokens** (`--ui-*`, radius, motion, elevation, z): derived values components consume.
3. **Components**: consume semantic tokens only. No raw hex outside dedicated game-content palettes.

- Light is default; `:root.dark` activates dark. A tiny inline script in `<head>` applies the stored
  choice (or `prefers-color-scheme`) before first paint.
- **Chrome is monochrome.** Hover, active, selection, borders, menus and cards use neutral
  foreground/background mixes only.
- **Accent = action/state only.** Primary CTA, focus ring, active tab/filter, live markers, streaks.
  Never resting chrome, never decoration.
- **Pigments live in content.** Category pigments tint tags and artwork only. In-game colours live in
  a scoped content palette on the game root.
- No component gets its own light/dark palette. Derived tones use `color-mix()`.

## 2. Colour

### Seeds

| Seed | Light | Dark |
|---|---|---|
| `--theme-fg` | `#121211` | `#f0eee7` |
| `--theme-bg` | `#f2f1ec` | `#0f0f0e` |
| `--theme-surface` | `#fbfaf6` | `#171715` |
| `--theme-inset` | `#e8e6df` | `#1f1f1c` |
| `--theme-accent` | `#ff4d1a` | `#ff5a26` |
| `--pig-number` | `#55702a` | `#9fbe63` |
| `--pig-word` | `#2f5c88` | `#6fa3d6` |
| `--pig-board` | `#8a5f10` | `#d9a642` |
| `--pig-card` | `#a13a26` | `#e07b63` |
| `--pig-typing` | `#256a63` | `#63b3a8` |
| `--pig-arcade` | `#8a3a6a` | `#d58bb8` |
| `--pig-puzzle` | `#5d4b8c` | `#b0a1e6` |
| `--pig-racing` | `#8a3a4a` | `#e08a9a` |
| `--pig-action` | `#8a3a2a` | `#e08c6f` |
| `--pig-escape` | `#3a5a4a` | `#8fbfa8` |
| `--pig-dungeon` | `#5a3a6a` | `#b79ad0` |
| `--pig-music` | `#4a3a7a` | `#a89ae0` |
| `--pig-tycoon` | `#7a5a3a` | `#d8b28a` |
| `--pig-strategy` | `#3f5a6e` | `#86aec9` |
| `--pig-sports` | `#566b1f` | `#a8c95a` |
| `--pig-idle` | `#6e4a52` | `#d09aa6` |
| `--pig-trivia` | `#2f6070` | `#7dbecf` |

### Surfaces, lines, text, state

| Token | Light | Dark |
|---|---|---|
| `--ui-bg` / `--ui-surface` / `--ui-inset` | seeds | seeds |
| `--ui-hover` | fg 6% | fg 7% |
| `--ui-active` | fg 11% | fg 13% |
| `--ui-line` | fg 11% | fg 11% |
| `--ui-line-soft` | fg 6% | fg 6% |
| `--ui-line-strong` | fg 26% | fg 26% |
| `--ui-text` | fg | fg |
| `--ui-text-2` / `-3` / `-4` | fg 72% / 58% / 40% mixed with bg | same recipe |
| `--ui-accent` | `--theme-accent` | `--theme-accent` |
| `--ui-on-accent` | `#121211` | `#121211` |
| `--ui-accent-text` | `#c93a0f` | `#ff6a3d` |
| `--ui-focus` | `--ui-accent-text` | `--ui-accent-text` |
| `--ui-ok` / `--ui-warn` / `--ui-danger` | `#1f8f4e` / `#a96c16` / `#c9352b` | `#3aba74` / `#d9a144` / `#f0604f` |
| selection | bg `--ui-accent`, text `--ui-on-accent` | same |

- Primary button: orange fill + ink text (≈5.7:1). Everything else ink/bone.
- Links: text colour, underline; accent text only for play affordances and active states.
- Focus ring: 2px solid `--ui-focus`, 2px offset.
- No gradients, no glass, no coloured shadows.

### 2048 content palette (scoped to `[data-game="2048"]` and `.art-2048`)

| Tile | Light bg | Text | Dark bg | Text |
|---|---|---|---|---|
| 2 | `#e7e4dc` | ink | `#26251f` | bone |
| 4 | `#dbd6ca` | ink | `#302f28` | bone |
| 8 | `#cbc4b4` | ink | `#3b3931` | bone |
| 16 | `#b8ae9b` | ink | `#48453b` | bone |
| 32 | `#9a8e78` | ink | `#575246` | bone |
| 64 | `#776b57` | bone | `#696353` | bone |
| 128 | `#5f5545` | bone | `#8c836e` | ink |
| 256 | `#494235` | bone | `#a39880` | ink |
| 512 | `#2e2a24` | bone | `#c4b89e` | ink |
| 1024 | `#121211` | bone | `#f0eee7` | ink |
| 2048 | `#ff4d1a` | ink | `#ff5a26` | ink |
| 4096+ | `#121211`, 1.5px accent ring | bone | `#f0eee7` | ink |

## 3. Typography

- Sans: **Geist** variable (latin, 29 KB). Mono: **Geist Mono** variable (latin, 23 KB). Self-hosted,
  `font-display: swap`. System fallbacks only. No third face.
- Base 16px. Body copy 15–16px, UI 13–14px, mono labels 11–12px.

| Class | Size | Weight | Tracking | Leading |
|---|---|---|---|---|
| `.t-display` | `clamp(2.5rem, 1.4rem + 4.4vw, 4.75rem)` | 650 | -0.045em | 0.95 |
| `.t-h2` | `clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem)` | 650 | -0.03em | 1.05 |
| `.t-h3` | 1.25rem | 600 | -0.02em | 1.2 |
| `.t-title` | 1rem | 600 | -0.012em | 1.25 |
| `.t-body` | 0.9375rem | 400 | 0 | 1.55 |
| `.t-small` | 0.8125rem | 400 | 0 | 1.45 |
| `.t-label` | 0.75rem mono | 500 | 0.08em, uppercase | 1.3 |
| `.t-num` | context | 600 mono, tabular | -0.02em | 1 |

Tight tracking for large type, open tracking for small caps labels. Scores, timers, counts and key
glyphs use mono with `tabular-nums`. Sentence case everywhere except mono labels.

## 4. Radius, elevation, borders

- Ladder: 2 · 4 · 6 · 8 · 10 · 12 · 14 · pill. Semantic: tag 3, control 6, cell 6, card 10, panel 12,
  dialog 14, pill 999.
- **Resting surfaces are flat**: 1px hairline border, no shadow. Hover: border → `--ui-line-strong`
  plus subtle neutral fill, gated behind `@media (hover: hover) and (pointer: fine)` so touch never
  latches hover. Pressed: neutral active fill, scale 0.97 (0.94 on small controls).
- Elevation only for floating layers:
  - `--elev-1`: `0 2px 8px -2px rgb(0 0 0 / .08), 0 1px 2px rgb(0 0 0 / .05)`
  - `--elev-2`: `0 10px 22px -6px rgb(0 0 0 / .16), 0 2px 4px rgb(0 0 0 / .06)`
  - `--elev-3`: `0 24px 56px -12px rgb(0 0 0 / .28)`
  - `--scrim`: `rgb(0 0 0 / .48)` light, `rgb(0 0 0 / .62)` dark
- Disabled: 38% opacity, no hover, no elevation.

## 5. Motion

| Token | Value |
|---|---|
| `--dur-1` / `--dur-2` / `--dur-3` | 100ms / 160ms / 240ms |
| `--ease-out` / `--ease-in-out` / `--ease-in` | `cubic-bezier(.22,1,.36,1)` / `cubic-bezier(.65,0,.35,1)` / `cubic-bezier(.4,0,1,1)` |

- Hover/press 100ms; tabs, chips, menus 160ms; overlays and reveals 240ms. Game tile moves ≤ 110ms.
- Animate `transform` / `translate` / `scale` / `opacity` only. Enter and exit both animate (exits
  faster, 120–160ms); palette/result use transitions + `@starting-style`, not keyframes.
- `prefers-reduced-motion: reduce`: movement snaps (0.01ms, no loops); shared colour/opacity fades
  stay at 120ms so state changes remain legible. Games stay fully playable.
- `prefers-reduced-transparency: reduce`: no backdrop filters (the design uses none).
- `prefers-contrast: more`: hairlines → fg 28%, strong lines → fg 45%.

## 6. Layout

- 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96. `rem` throughout. Breakpoints 560 / 860 / 940 / 1100px.
- Container 1200px, gutters 20 / 32px. Header 56px sticky, solid `--ui-bg`, 1px hairline bottom.
- **Game page grid:** desktop `minmax(0,1fr) 300px`, mobile single column, stage first.
  Each game sets `--stage-max` (e.g. 440px for 2048). A game with a narrow stage may tighten the
  play column in its own CSS (2048 uses a centered 488px + 300px pair); wide stages keep the fluid
  left column.
- Board visible without scrolling on 390×844 and 1280×800. Touch targets ≥ 44px in play; on coarse
  pointers chrome hit areas reach 44px (40px visual + 2px bleed in the header, 44px toolbar buttons).

## 7. Components

- **Header:** boxed mono `1UP` wordmark + domain, primary shelf nav (Number, Word, Board, Card, Arcade)
  plus a `More` menu for the remaining shelves (Typing, Puzzle, Racing, Action, Escape, Dungeon,
  Music, Tycoon, Strategy, Sports, Idle, Trivia and any later shelf), search trigger (`⌘K`), theme toggle, sound toggle, Random button, mobile menu toggle.
  Every shelf also appears in the mobile menu, the footer, the home shelf grid and the catalog chips.
- **Buttons:** `.btn` with `--primary` (orange/ink), `--secondary` (hairline strong), `--ghost`, sizes
  `--sm` (34px) / default (40px). `.icon-btn` 36px square.
- **Tags/chips:** mono uppercase 10–11px, radius 3px. Category tags use pigment text + dot + 8% tint.
  Filter chips neutral, active = ink fill + bg text.
- **Game card (`.gcard`):** flat hairline card, 16:10 art well on a clean flat `--ui-inset` (no grid pattern); 2048 uses its CSS mini board, every other live game a generated inline-SVG mini scene (`src/art.mjs`), meta row with pigment
  tag + mono spec, title, blurb, footer. Stretched link covers the card; favorite button sits above it.
  Hover: border strengthens, art shifts up 2px. Queued cards are non-interactive and show a spec
  plate (code + "Queued").
- **Game panel:** hairline frame, radius 12, surface; HUD row = mono stat cells (label over tabular
  value) + actions; play area below. Result overlay lives inside the stage.
- **Result overlay:** scoped overlay, solid surface, 1px strong border, elev-2, mono kicker, title,
  stat rows with hairlines, primary + secondary actions. Rendered by `UP.result()`.
- **Page furniture:** breadcrumb, `NN / LABEL` mono kickers, spec strips, native `<details>` FAQ,
  footer with offline indicator.
- **Floating:** command palette (`<dialog>`, elev-3), mobile nav panel, toast (inverse ink/bg).
- Icons: inline SVG, 1.5px stroke, currentColor, 16–20px. No icon font, no emoji UI icons.

## 8. Game runtime contract (`window.UP`)

Shared in `assets/js/site.js` (~4 KB gzip):

| API | Purpose |
|---|---|
| `UP.prefs` | theme, sound, favorites, recent (`localStorage`, JSON, try/catch) |
| `UP.store(slug)` | namespaced `1up:v1:<slug>:*` get/set |
| `UP.sfx(name)` | WebAudio synth only: `tap, move, ok, bad, win, lose`; respects mute, zero files |
| `UP.result({mount, kicker, title, text, stats, actions, dismissible})` | standard in-stage overlay, resolves action id |
| `UP.fmt.num(n)` / `UP.fmt.time(sec)` | number and `m:ss` formatting |
| `UP.reducedMotion()` | live `prefers-reduced-motion` check |
| `UP.toast(msg)` | bottom toast, `aria-live` polite |
| `UP.UNDO_MAX` | the shared undo limit, `3` |
| `UP.undoUi(btn, left, hasHistory, blocked)` | sets the disabled state, data count and accessible label on an undo button; call it from the game's render function |

Rules for every game:

- One JS file + one CSS file, loaded only on its page. IIFE, ES2020, no imports, no dependencies.
- Scope everything under `.game[data-game="<slug>"]`; never leak globals.
- Ship: restart/new, persisted best score or stats, win/lose/end state, keyboard + touch parity,
  pause where time runs, `aria-live` status, focus-visible styles, reduced-motion path, dark mode.
- Global key handlers ignore modifier keys, form fields and open dialogs, and prevent page scroll on
  arrow/space while in play.
- Canvas: DPR-aware, `ResizeObserver`, pause on `visibilitychange`, reserved `aspect-ratio`, fixed
  logical coordinates.
- No colour-only feedback. No `innerHTML` with user-controlled text. No `confirm()`/`alert()`.

## 9. Budgets (enforced by `scripts/build.mjs`)

| Item | Budget |
|---|---|
| Fonts | 2 woff2 ≤ 60 KB total |
| Shared CSS (minified in dist) | ≤ 64 KB raw / ≤ 13 KB gzip |
| Shared JS | ≤ 34 KB raw / ≤ 10 KB gzip |
| Search index (`games-data.js`) | ≤ 40 KB raw |
| Per-game JS + CSS (CSS minified in dist) | ≤ 56 KB raw / ≤ 15 KB gzip (most stay under 44 / 12) |
| Game page HTML | ≤ 56 KB raw (includes 4 related-game thumbnails) |
| Lazy data (word / puzzle lists) | per page only, ≤ 240 KB raw |
| Third-party requests / raster images / icon fonts | 0 (social card, PWA icons excluded) |
| First-visit core precache (shell, all shelf pages + 2048) | ≤ 1600 KB raw / 340 KB gzip |
| Full offline shelf (Save all games) | ≤ 12 MB raw |
| Lighthouse mobile | Performance ≥ 95, A11y/BP/SEO 100 |
| Vitals | LCP < 1.5s 4G, CLS < 0.02, INP < 100ms |

## 10. Acceptance checklist

- Both themes, both reduced-motion and reduced-transparency paths.
- 390×844 and 1280×800: no horizontal scroll, game visible without scrolling.
- Keyboard-only run-through of every game; visible focus everywhere.
- Offline reload works (service worker) after first visit: the shell and 2048 are precached, other games cache on visit, and "Save all games for offline" stores the full shelf.
- Build budget report passes; no console errors.
