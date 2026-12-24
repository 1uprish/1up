# 1UP Games mobile + desktop smoothness audit

Date: 2026-12-24 · Local `dist/` build v1.5.8 · 107 games + site shell · Read-only audit (no source changes)
Devices: Mobile 390×844, DPR 3, touch, CPU throttled 4×; Desktop 1280×800, CPU throttle 1–2×.

## How this was measured

- Playwright + Chrome 159, local `scripts/serve.mjs`, service workers blocked.
- Metrics: Long Animation Frames (LoAF) with script attribution, `longtask`, Event Timing handler duration, CDP `Performance.getMetrics` (Task/Script/Layout/RecalcStyle), rAF gap checks, layout-shift/CLS, DOM/SVG counts, resource weight, plus real touch/mouse/keyboard play.
- Headless Chrome here caps rAF at ~30 Hz, so **no raw FPS claims** are made. A separate `--disable-frame-rate-limit` run was used only as a per-frame main-thread JS cost diagnostic.
- Audio numbers are inflated by the headless test machine having no normal audio device and by shared load. The **existence and location** of the first-tap stall is confirmed by code, by A/B sound-off tests, and by direct timing; the exact millisecond cost on a real phone needs a physical device recording.
- Render-only LoAF entries from the software rasterizer during scrolling were excluded from game verdicts.
- Real-device validation is still required on a mid-range iPhone and Android (Bluetooth audio on/off).

## Verdict counts (per game)

- **PASS: 31** (no game-specific smoothness issue beyond shared site-wide items)
- **MINOR: 48**
- **MAJOR: 28**
- Most MAJOR verdicts are caused by a small number of **shared** defects (cold AudioContext, clipped result cards, always-on loops), not by different bugs in each game.

---

## Fix implementation status (v1.6.0)

The following issues from this audit have been implemented and verified against the local build/tests:

- Pre-warmed shared `AudioContext` at idle/first capture gesture; `UP.ensureAudio()` shared with Simon Says (no cold first-tap block).
- `UP.result` now renders in a top-layer popover positioned over its stage mount, so cards are not clipped by short stages; click-through from the triggering gesture is guarded; result actions remain in the normal DOM/root for tests.
- Anagrams rack bank precomputed into `assets/data/anagrams-racks.json` (1,000 racks scored by common words); boot no longer runs `buildRacks()`/`dictWordsFor()` over the dictionary.
- Quordle `:has()` result rule removed and `finish()` no longer rebuilds all four boards; result-space class toggled via MutationObserver.
- Global mobile primitives: transparent tap highlight, `touch-action: manipulation` for buttons/links/controls, 16px form controls on coarse pointers, safe-area gutters, `100svh` sizing (replacing `100vh`), and theme-color meta updates on manual theme toggle.
- Fullscreen button is visible from first paint when supported (`has-fs` set inline in head) so the desktop action row no longer grows after load; desktop fullscreen scales from the left so controls do not overlap the HUD; game play area top-aligns to avoid panel hops.
- Falling Blocks/Merge Drop idle-loop gating + cached layout rects; Sudoku/Killer Sudoku pre-generated async puzzle cache; Traffic Jam transform positioning.
- Arcade loops gated to active play with cached palettes/metrics; Blade Duel ready state; Memory Match incremental cards; Jigsaw/Memory Match throttled saves; Flap Run pause/visibility.
- Racing/sports loops gated, palettes cached, HUD/localStorage writes throttled, Drag Race replay reset/softlock fixed, Pool/Mini Golf rAF-coalesced aiming + cached course layer, Darts static board layer.
- Chess/Othello Hard AI time-sliced; wall-go/tokens/hints transform-based; Mahjong box-shadow pulse removed; Bingo/Golf/Spider/Yacht/Rummy preserve nodes/focus; Mancala timings cut to under ~1s + incremental pit paint; World Conquest dirty territory paint + stable message bar; Spades/Hearts/Rummy action rows reserved.
- Word Search mobile fit/touch-action; Alphabet Drill 7-column mobile keyboard; Word Hunt cached missed-words + ticker stop; Spelling Bee rank bar transform + ResizeObserver guard; Wordle/Quordle reveal lock 740ms; Word Scramble key buffering; Word Ladder deferred/cached offsets; Connections banner reuse/stable rows; Crossword Reveal opens upward; Typing Race transform/scaleX; Typing timers pause hidden.
- Stats preview iframe trims catalog to first viewport cards and caches preview HTML.
- Test suites updated for async puzzle generation, persisted undo quota (reset explicitly where a fresh budget is needed), mobile Mahjong fit, popover overlay behavior, and replay coverage.

Follow-up fixes from the verification pass:
- Dash Runner no longer lands the opening jump on a zero-delta first animation frame; landing requires a descending vertical speed.
- Darts power sweep now starts at the outer ring so rapid double-Space/tap no longer auto-scores inner bull; tests time the sweep deterministically via a small state hook.
- Hill Racer flushes the live best distance/coins on finish and skips live-best updates after the run is over; tests accept the persisted live coin maximum.
- Kart Sprint refreshes the HUD immediately when Space starts the countdown (Pause enables on the same tick).
- Dots & Boxes expanded line hit areas reduced to 36px so 7x7 mobile targets no longer cover each other's centres.
- Ludo shared safe-cell chips use a 0.64-cell diameter so two colours fit distinctly; Wild Cards' wrapped mobile hand is asserted for visibility instead of stale horizontal scrolling.
- Codenames' full-screen mobile result sheet is closed before the header theme toggle is used; Table Tennis deuce checks follow the fixed alternating-server parity (AI serves at 11-10); Air Hockey and Wall Jumper checks wait for real events instead of short fixed timers.

Remaining device-dependent items (need physical phone validation): first-tap audio cost on specific hardware/Bluetooth, GPU raster cost of home/catalog SVG density, and all touch-target geometry that was left unchanged (Mahjong 22×33 tiles, Backgammon points, Battleship cells, etc.).

---

## P0 — fix these first (highest impact on "phone feels laggy")

### 1. First tap/keypress creates `AudioContext` inside the gesture (all pages + all games)

**Where:** `assets/js/site.js:89-107` (`UP.sfx()` → `ac = new AC()` at line 97). Also `assets/js/games/simon-says.js:21-22` creates its own second `AudioContext`.

**Evidence:**
- First game tap measured **0.2–0.9 s** on 4× mobile in cold browser sessions, and **50–450 ms** on desktop; every later tap is 0–7 ms.
- Direct `new AudioContext()` cold: 230–590 ms headless; warm: 2–15 ms. A/B with `1up:sound=false` or a stub context: first click 2–9 ms, zero long tasks.
- Theme toggle on the home page spent **506 ms in script** and produced a **597 ms long task** on its first press because it calls `sfx('tap')`.
- Strategy batch: first Go tap produced a 5.8 s LoAF once under load; first Highway Rush swipe: 246 ms LoAF, 196 ms blocking; Snake froze 2–4 moves on first dot; Blade Duel's AI impact creates it inside the rAF loop for a 403–415 ms freeze.

**Fix:** Create the AudioContext + gain/filter graph once during idle/load (allowed to start `suspended`) or in a passive capture-phase `pointerdown`/`keydown` listener at startup; inside `sfx()` only `resume()` and schedule oscillators. Make Simon Says reuse `UP.sfx`/the shared context.

**Why:** removes a universal first-interaction freeze across all 107 games and the whole shell.

---

### 2. Result overlays clip their own buttons, and can "ghost click" through

**Where:**
- Shared clip: `assets/css/site.css:2897-2898` (`.result`, `.result__panel` max-height + overflow).
- Stage-sized overlays: `flow-free.css:12`, `water-sort.css:11`, `traffic-jam.css:123`, `loop-logic.css:130`, `nonogram.css:357`, `kakuro.css:20`, plus racing/sports canvases.
- Ghost click: `UP.result()` mounts buttons synchronously in `site.js:166-250`; games win on `pointerup`/`pointerdown` (`nonogram.js:388-403`, `flow-free.js:109-139`).

**Evidence:**
- Racing/sports: **10/11 mobile and 5/11 desktop** games hide primary/secondary actions: Drag Race, Drift Circuit, Hill Racer, Kart Sprint, 8-Ball Pool, Mini Golf, Basketball Shootout, Darts, Air Hockey, Table Tennis; Highway Rush clips "View road".
- Puzzle 2: Flow Free clips on **mobile and desktop**; Water Sort, Loop Logic, Traffic Jam hide actions on mobile; Kakuro/Nonogram clip secondary on mobile and desktop.
- Nonogram/Flow Free: finishing a puzzle with a tap in the lower rows mounts the card under the finger, then the same tap's `click` (~29 ms later) presses "Next puzzle"/"New puzzle" — card flashes and the next puzzle loads/reshuffles.

**Fix:**
1. Do not cap `.result`/`.result__panel` to the short stage height. For short stages, use the viewport-fixed overlay pattern already used by Mastermind (`.ms-overlay:not(:empty){position:fixed;inset:0;z-index:70}`) or compact cards (2-column stats grid, tighter padding/title) so the card fits ~250 px.
2. Guard result actions against the triggering tap: capture `pointerdown` inside the overlay to arm buttons, ignore action `click` unless armed or keyboard (`e.detail===0`), or mount after a short delay.

**Why:** restores visible, hittable actions and stops winning taps from skipping the result card.

---

### 3. Anagrams blocks the page for 3–7.6 s on every load

**Where:** `assets/js/games/anagrams.js:149-155` (`buildRacks()` runs `dictWordsFor()` over every 7-letter dictionary word to score 1,000 racks), called at boot `:294` before `load()` restores saved state.

**Evidence:** mobile 4× CPU: FCP ~80 ms, then one long task **3.0–7.6 s** (`dictWordsFor` self 5.1 s); desktop 1.1–1.6 s. Even the 1× quick scan saw 664–725 ms. Gameplay after load is fine.

**Fix:** Precompute the rack bank at build time (e.g. `assets/data/anagrams-racks.json` with base + total/common word count) and only compute `validWordsFor()` for today's rack (127 masks, ~1 ms). At minimum cache `buildRacks()` and never run it before restoring saved state.

---

### 4. Always-on animation loops and per-frame churn drain phones

These keep running while the user is reading, paused, on the result screen, or the game is untouched. They heat the phone and leave no headroom for input lag.

| Game / area | Measured / cause | Fix |
|---|---|---|
| **Arcade: all 12 canvas games** | Full-scene redraw every rAF while ready/paused/over; idle 0.1–1.3 ms/frame at 4× CPU; 8/12 don't cancel on `visibilitychange` | Standard `kick()/stop()` loop; redraw only when active/changed; cancel on hide |
| **Tower Defense** | Idle/paused/ended still redraws; `pal()` calls `getComputedStyle` every frame | Gate loop on active wave/effects; cache palette |
| **Basketball Shootout** | Idle 4×: **477 ms task / 3 s** (~16% of a core), 138 layouts/3 s, `bestFor()` reads+parses localStorage per frame | Schedule rAF only during flight/wait/time running; update HUD on second change |
| **Drag Race / Drift / Kart / Hill Racer** | Idle draws ~30/s, 417 `getComputedStyle`/s, 90 `setAttr`/s; keep running under result overlay (Hill also when paused with `msgT>0`) | Gate on active state, cache palette, stop under overlay, dirty-check HUD |
| **Falling Blocks** | Redraws 3 canvases + 3× `getBoundingClientRect` every rAF; 4×: ~5.3 ms/frame, 2,229 layouts/2,326 frames | Cache rects; redraw only while piece/flash changes |
| **Merge Drop** | Full canvas + O(n²) physics redraw at rest | Settled state wakes only on input/merge/cooldown |
| **Highway Rush / Hill Racer** | `localStorage.setItem` per frame while a best grows (20–31/s); HUD rewritten every frame | Save on finish/pause/seconds; update HUD only on change |
| **Word Hunt** | 200 ms interval runs forever; 187KB dictionary decode (~100 ms at 4×); missed-words scan **234 ms** at time-up | Cache prefix set; compute missed words after overlay paints; clear interval when over/hidden |
| **Typing Race** | Every rAF writes 2 `width`, 2 `--p` CSS vars, 4 HUD texts; cars animate `left`; ~6.8 ms/frame at 4× (vs 0.7 for Typing Shooter) | Use transform/scaleX, drop `transition:left`, update HUD only on change |
| **Jigsaw / Memory Match** | `setInterval(…,500)` saves localStorage forever while playing | Save on state change/pagehide |

**Also:** `Tower Defense` runs 32 ms script / 61 rAF callbacks in 2 s paused; `Mahjong` hint uses infinite `box-shadow` animation; `TriPeaks`/`Pyramid` hint `box-shadow` 2×620 ms; `Snake` ticks rAF forever. Fix pattern: **kick on input/state change, stop on pause/over/hidden, use compositor-only properties.**

---

### 5. Heavy synchronous work inside taps / moves

| Game | Freeze at 4× mobile | Cause / fix |
|---|---:|---|
| **Chess Hard** | **189–408 ms every AI reply** (up to 0.9 s budget on slow phones); desktop 2× 93–195 ms | `think()` depth-4 negamax runs synchronously in `setTimeout` (`chess.js:389-425,697`). Move to Worker or yield between root moves (~12 ms slices); taps are dropped while thinking |
| **Quordle result** | **278–1604 ms** when win/lose card opens (desktop 1× fine) | `.qdl__play:has(.qdl__overlay > *)` (`quordle.css:110`) re-styles ~700 tiles + `finish()` rebuilds all boards. Remove `:has()`, toggle a class; update only the new row; deleting `:has()` dropped it to 54–80 ms |
| **Othello Hard** | 54–121 ms block / 67–133 ms rAF gap per reply | Depth-5 synchronous negamax; reduce depth or time-slice |
| **Sudoku / Killer Sudoku** | 100–260 ms on New puzzle / difficulty first time | Puzzle generator synchronous in click (`sudoku.js:114-138`, `killer-sudoku.js:156-174`); pre-generate next puzzle after paint/idle or Worker |
| **Word Hunt time-up** | 234 ms | `missedWords()` synchronous; defer until after result card paints |
| **Word Ladder** | 108–139 ms per New ladder/load | Practice ladders generated synchronously; precompute pool or generate next during idle |
| **Wordle / Quordle input lock** | 1.54 s per guess where typed keys are queued invisibly | Shorten stagger/flip (~760 ms) and/or render next-guess letters immediately while previous row flips |
| **Word Scramble** | 850/900 ms lock drops keys typed for next word | Shorten lock or buffer/preserve keystrokes |
| **Mancala** | Input locked **2.3–3.2 s** per player move | Shorten sow/AI/capture delays; update only two changed pits instead of `paint()` all 14; replace `box-shadow` transition on pits |
| **Memory Match** | 132–140 ms on first mismatch reveal (68 ms desktop; zero script time) | `paint()` rewrites all cards; first paint of `.is-bad`. Update only the two changed cards; pre-render faces |
| **Dominoes** | 198 ms long task on mobile load | Inspect boot/decode/layout; defer non-critical setup and avoid full-board build before first paint |

---

### 6. Theme toggle and Stats page cause visible one-off hitches

- **Catalog `/games/` theme toggle:** 4× mobile **384 ms task**, **192 ms style recalc** across 4,362 DOM nodes / 340 inline SVGs. Home theme toggle: 895 ms task, of which 506 ms was the cold AudioContext; after audio fix still ~300–400 ms. Fix: reduce inline SVG/data node weight (`content-visibility:auto` on below-fold cards or lazy art), consider a single cross-fade overlay during theme change, precompute styles.
- **Stats heatmap page switch:** changing the page selector to All games cost **~700 ms task**, **132–160 ms LoAFs**, 118 ms layout, 209 ms recalc at 4× mobile. It fetches the full 288KB catalog HTML and injects it into an iframe via `srcdoc` (`stats.js:350-360`). Fix: use a lightweight static preview (screenshot/WebP or prebuilt skeleton), not a live full page.
- **Home scroll jump/rendering:** instant scroll to bottom produced a 769 ms render-only LoAF at 4× CPU (software raster). Home has 1,395 nodes and 214 ticker links in a 24,416px masked track; catalog has 4,362 nodes/1,859 SVG children. Add `content-visibility:auto` + `contain-intrinsic-size` for below-fold sections/cards and consider lazy art.

---

## P1 — animation, layout and mobile-platform issues

### 7. Animations violating the "transform/opacity only" rule

| File / game | Before | After | Why |
|---|---|---|---|
| `mahjong.css:73-78` | Infinite `box-shadow` pulse on hint tiles | Static outline + pseudo-element ring animated with `opacity` | Avoid repainting shadows every frame |
| `mahjong.css:167-169`, typing carets | Opacity blink | Keep opacity only | Already compositor-friendly |
| `tripeaks.css:240-244,334-340`, `pyramid.css:196-200,305-310` | Hint `box-shadow` transition/animation | Pseudo-element ring `opacity`/`outline` | Paint-only text/shadow churn on hint |
| `snakes-and-ladders.css:156-157` | `transition:left,top`, `will-change:left,top` | `transform: translate(x,y)` px, `transition: transform` | Layout every frame; `will-change` on left/top cannot composite |
| `traffic-jam.css:98-99`, `wall-go.css:59,74` | `transition:left,top` | `translate`/`transform` | Same; cars/pieces move on a grid |
| `typing-race.css:121-129` + `typing-race.js:174-189` | Car `left`, fill `width`, inherited `--p` each rAF | Wrapper + `translateX`/`scaleX`; no per-frame DOM text writes | Removes layout/style recalc every frame |
| `othello.css:203`, `dots-and-boxes.css:214`, `lights-out.css:134,144`, `spelling-bee.css:297` | `width`/`height` transitions (and rank bar width) | `scaleX`/`scaleY` or pseudo-element transform | Layout animation |
| `bingo.js:49-67`, `golf-solitaire.js:125-160`, `spider-solitaire.js:210`, `yacht-dice.js:42-55`, `rummy.js:68-88` | Full DOM `replaceChildren`/rebuild each action | Reuse nodes, toggle classes/text | Destroys transitions and focus; causes keyboard focus loss, extra work |
| `connections.js:206`, `connections.css:70,75` | Solved banners recreated (`conn-in` replays); grid row height jumps ~30px when 3rd group locks | Reuse banners, animate only new card; reserve row heights | Visual flicker + content jump |

**Reduced motion:** 74/107 game CSS files have no `prefers-reduced-motion` rule, and 42 games have neither CSS nor JS handling (`UP.reducedMotion()` used by 48). 2048/Slide-15 keep tile motion under reduced motion. Add shared rule(s) and cover animated games.

### 8. Desktop layout shift (CLS) on game pages

- Fresh desktop loads show CLS **0.05–0.29** (e.g. Battleship up to 0.29, Yacht Dice 0.21, Bingo 0.22, Solitaire 0.10–0.14, many others 0.05–0.20). Mobile CLS is ~0.
- Causes:
  1. Fullscreen button is rendered `hidden` and unhidden by JS (`site.js:610`), growing `.play-head__act` from 34 to 76 px and pushing `.play` down ~75px.
  2. Deferred game scripts build the board after first paint, growing the panel (e.g. Battleship container height 171→518 px).
  3. `site.js:758` sets `.play { min-height: innerHeight - top }` from a one-off measurement of the pre-script layout.
  4. Font swap re-wraps `.play-head__act`/title in some pages.
- **Fix:** render the Fullscreen slot in flow from the start (`visibility:hidden`/min-height 76px at desktop, reveal via class), give each game panel a CSS min-height/aspect-ratio placeholder, replace JS `fit()` with CSS `min-height: calc(100svh - …)` or a ResizeObserver, and stabilise `.play-head__act` wrapping.
- **In-play mobile jumps:** the shared `body[data-page="game"] .play { align-items:center }` (`site.css:2781`) re-centres the whole panel whenever height changes: Spades bid row → 39px hop (CLS 0.028), Hearts pass bar → 20px hop, Rummy "Next hand" wrapping → 23px hop (CLS 0.017), Dominoes HUD → 10px jitter. Change to `align-items:flex-start` and reserve heights for dynamic rows.

### 9. Mobile-native shell gaps

- **Default tap highlight everywhere:** no global `-webkit-tap-highlight-color: transparent`; computed `rgba(51,181,229,0.4)` on all 119 mobile pages. Add transparent + rely on `:active` states.
- **No global `touch-action: manipulation`:** only 73 game CSS files set it; 8 board/card games (Texas Hold'em, Rummy, Yacht Dice, Bingo, Blackjack, Video Poker, Hearts, Spades) and the shared shell buttons/nav lack it. Add on buttons/links.
- **iOS zoom traps (inputs/selects under 16px):**
  - `.filter-sort select` 13px (`site.css:2587`), `.stats-heat__sel select` 13px (`stats.css:67`).
  - `.cd-sel`, `.tj-sel`, `.ll-sel`, `.tg-sel` 13px; `.gg-input` 15px; `.fc__input` 13px; `.wc-bots` 11px.
  - Fix: `@media (pointer: coarse) { input, select, textarea { font-size: 16px; } }` or component-level 16px.
- **Viewport units:** `100vh` used in mobile board sizing (2048, lights-out, slide-15, tic-tac-toe, othello, ludo, dots-and-boxes, merge-drop, falling-blocks, mahjong, chess, quordle/crossword partly) and `.console__art`; URL bar showing/hiding can resize boards. Use `100svh` for stable layout or `100dvh` for app-like sizing.
- **Safe areas:** `viewport-fit=cover` is set but only `.toasts` uses `env(safe-area-inset-bottom)`. Header/nav/sheets/footer don't pad for notch/home indicator in landscape or standalone.
- **Theme color:** `<meta name="theme-color">` is media-query based only; manual theme toggle doesn't update it, so status bar can mismatch.
- **Touch targets under 44px:** examples: Wordle/Quordle keys 29×40/29×38, Hangman keys 43×38, Kakuro keys 38px, Nerdle keys 43×39, Minesweeper cells 24–34px, Sudoku/Killer cells 36px, Mahjong tiles 22×33, Gomoku intersections 21.9px spacing, Backgammon points 20–22px, Ludo chips 30×30, Battleship cells 32×32, Dots & Boxes lines 35×24, Bingo buttons 28–36, Yacht category 30, Golf mode 34, Hearts/Spades 34–38, Jigsaw/Memory Match chips 30–32×26, Crossword cells 28×28. Raise with invisible bleed or larger layout where possible.
- **Word Search mobile:** `.wsr-grid{touch-action:pan-x pan-y}` cancels drag selection (browser scrolls, `pointercancel`); 543px board in 328px scroller shows only 7/12 columns; bottom row below fold. Fit grid to column width (≈27px cells) and use `touch-action:none` on the grid.
- **Alphabet Drill mobile:** on-screen keyboard is 476px wide inside a 328px scroller; keys `i o p k l ; ⌫` are off-screen/unreachable. Reflow into 78px rows that fit, drop horizontal scroller.
- **Crossword desktop:** Reveal menu opens below 800px viewport (y788–861) so it looks broken until scroll. Open upward or scroll into view.
- **Small layout-specific fixes:** Skyscraper? none; Wordle/Quordle keys width; Tower Defense keyboard focus/space handling (Space on Speed pauses, Enter on Start wave builds); Snakes & Ladders Space triggers focused button instead of ignoring; Blade Duel auto-starts AI attacks before player input (and triggers audio stall mid-fight); Drag Race "Race again" footer/Space softlocks next race (fix reset state in `action()`); Tower Defense idle loop; Connections row jump; Hearts/Rummy/Spades panel hop; Nonogram/Flow Free ghost click; Word Scramble key drop; Spelling Bee ResizeObserver loop error (`layoutStage()` toggles `is-wide` on the observed stage); Word Hunt timer never stops.
- **Desktop Fullscreen overlap still present:** Solitaire, FreeCell, Spider Solitaire, TriPeaks — `.fs-ui` left controls draw over HUD/board under centre-scaled game (`site.css:1977-1990,2754-2755`). Make fullscreen a two-column layout or hide controls when width would collide.

---

## P2 / polish

- Cache palettes via theme MutationObserver instead of `getComputedStyle` per frame in `bubble-shooter`, `breakout`, `flap-run`, `snake`, `drag-race`, `highway-rush`; cache canvas metrics in `ResizeObserver`.
- Cache static canvas layers: Tile/board backgrounds in Darts, Mini Golf, Drift/Kart track, Hill terrain; drawing static layers every frame wastes GPU/battery.
- Coalesce pointermove work into one rAF in 8-Ball Pool and Mini Golf (currently full redraw per pointermove: 58 draws/59 moves, 183 ms task/s at 4× for Pool; Mini Golf 143 ms/s + DOM status write).
- Replace `void e.offsetWidth` forced reflows (TriPeaks/Pyramid wrong-tap shake, Typing Race wrong-letter shake) with a class toggle + double-rAF or WAAPI restart.
- Reduce per-frame DOM attribute writes in `dash-runner.js:173-182` (paintHud every step), `tower-defense`, `world-conquest` (paint rewrites all 12 territories every 650ms; ~675 mutations/AI turn).
- Connections: reuse solved banner nodes; reserve stable row height.
- Word Ladder: pause timer when tab hidden.
- Minesweeper: easy cells 34px, hard 24px with 759px board; consider auto-fit/scroll hint.
- Catalog: the `data-catalog-filter` search input referenced by `catalog.js:15` doesn't exist in the template (dead code) — search is in palette; clean up.
- Home ticker: 24,416px masked track with 214 links and a 291s infinite translate (compositor-only and smooth when idle, but large layer); add `@media (hover:hover)` gate to `.gticker:hover` play-state pause so touch taps don't latch pause.
- Presence: 4s heartbeat / 8s polling; fine while visible but battery/network churn on long sessions.
- All 107 pages: no horizontal overflow except reported in-game scroller cases (Word Search/Alphabet Drill/Mahjong fixed), no page console errors except `ResizeObserver loop completed with undelivered notifications` on Spelling Bee and Word Hunt.

---

## What is already healthy

- Turn-based game engines are fast: steady-state input handlers are typically 1–12 ms at 4× mobile; no dropped frame measured after startup/audio warm.
- Canvas game loops are light per frame (0.1–1.1 ms p50, ≤6.5 ms p99 at 4× mobile; arcade/racing loops 5–6 ms/frame only when uncapped at 4× CPU, still within a 60fps budget).
- All 107 games fit the 390×844 first viewport, use touch + keyboard, and load in ~70–100 KB JS; no third-party scripts or blocking fonts.
- Shared `UP.result` overlay, theme tokens, focus outlines, hover gating in game CSS (173 `:hover` rules all behind `(hover:hover) and (pointer:fine)`) are solid foundations.

---

## Per-game verdicts (all 107)

Format: `slug | VERDICT | key issues`. PASS = no game-specific smoothness issue beyond shared site-wide items (audio cold-start, shell tap highlight/zoom, etc.). MINOR = noticeable issue or smaller UX/perf debt. MAJOR = clear freeze/lag/blocking mobile or desktop bug.

### Puzzle (20)

2048 | PASS | no smoothness issues; tile motion ignores reduced-motion (2048.css:65,88-95).
lights-out | PASS | handler <15ms; size tabs 36px; repaints all 25 cells per press & transitions box-shadow/width (cheap today).
slide-15 | PASS | 100ms translate tween clean; size tabs 36px; 3 localStorage writes per move.
minesweeper | MINOR | mobile cells 34px Easy / 24px Hard, tabs 30px, face 36px; Hard board 759px wide in 328px wrapper.
sudoku | MINOR | synchronous generator freezes 100–255ms on New puzzle/difficulty; mobile cells 36px; reduced-motion gaps.
killer-sudoku | MINOR | synchronous generator 197–237ms first Medium/New; mobile cells 36px; reduced-motion gaps.
nerdle | PASS | clean; keys 43×39, Daily/Practice 30px tall.
block-fit | PASS | clean; optional trim: 64 ghost/cell rewrites + getBoundingClientRect/getComputedStyle per pointermove.
falling-blocks | MINOR | every rAF redraws 3 canvases + 3 getBoundingClientRect; ~5.3ms/frame at 4×; 2,229 layouts/2,326 frames.
merge-drop | MINOR | rAF never idles at rest; full redraw each frame (~0.24–0.38ms/frame); gameplay inputs smooth.

### Puzzle 2 (10)

nonogram | MAJOR | winning tap ghost-clicks "Next puzzle" and skips card (win on pointerup); View picture hidden by clipped card; otherwise fast.
flow-free | MAJOR | win card clipped on mobile+desktop ("New puzzle"/"View board" hidden, clicks miss); 7×7 final tap ghost-clicks Next puzzle and reshuffles; drag fast.
kakuro | MINOR | win card secondary clipped; mobile keys 38px tall; first-tap audio stall.
mastermind | PASS | clean; viewport-fixed result overlay fits; first-tap audio only.
peg-solitaire | PASS | clean; result fits both viewports; first-tap audio only.
water-sort | MAJOR | mobile win card squeezed to 276px stage, primary 8px visible, secondary hidden, overlay stuck if tapping drawn button; engine fast.
calcudoku | PASS | clean, inputs <8ms; result fits; first-tap audio only.
traffic-jam | MAJOR | mobile win card clipped ("Next level" cut, "View board" hidden); cars animate left/top with will-change; inputs fast.
loop-logic | MAJOR | mobile win card clipped, primary button centre misses; edge-play inputs fast.
tangram | PASS | clean after first-sound audio; first drag pointerup hits 341ms cold-audio stall.

### Word (24)

letter-box | PASS | clean; shared cold first-tap audio only.
word-tiles | PASS | clean; 59ms boot decode of word-hunt at 4×; first-tap audio.
wordle | MINOR | 1.54s per-guess input lock with queued letters invisible; mobile keys 29×40; first-tap audio.
quordle | MAJOR | win/lose result freezes 278–1604ms mobile (`:has()` + full board rebuild); 1.54s invisible reveal lock; keys 29×38; first-tap audio.
waffle | PASS | clean; overlay in-flow (far-scrolled win risk); first-tap audio.
word-connect | PASS | clean; first tap 360ms cold audio only.
word-hunt | MINOR | time-up missedWords blocks 234ms; 187KB decode ~100ms at 4×; 200ms interval runs forever.
spelling-bee | MINOR | ResizeObserver loop console error (observes element whose class it toggles); rank bar animates width 260ms; dead is-typing class; first-tap audio.
connections | MINOR | solved banners re-animate on every paint; grid jumps 29–31px when 3rd group locks; result/archive fit.
strands | PASS | 6 drag words smooth, 0 LoAF; first-tap audio only.
mini-crossword | PASS | 24 fast keystrokes all land, 0 LoAF; overlay fits; first-tap audio.
crossword | MINOR | desktop Reveal menu opens below fold (y788–861); cells 28–30px; input/overlay performance clean.

### Word 2 (12)

globe-guess | MINOR | first guess 289–334ms LoAF from cold AudioContext + first `toLocaleString` 38ms; rest smooth, overlay fits.
hangman | MINOR | smooth; on-screen keys 43×38px under 44px; first-tap audio.
anagrams | MAJOR | boot freezes 3.0–7.6s mobile / 1.1–1.6s desktop building 1,000 racks via `dictWordsFor`; gameplay smooth after.
word-scramble | MINOR | 850/900ms advance lock disables input and drops keys typed for next word; no lag.
codenames | PASS | smooth; mobile 25-card reveal rebuild cheap; first-tap audio.
word-search | MAJOR | mobile `touch-action:pan-x pan-y` cancels drag selection; 543px board in 328px scroller hides 5/12 columns; desktop fine.
word-ladder | MINOR | synchronous `ladderFor()` BFS blocks 108–139ms on New ladder/load; timer keeps running in hidden tabs.
typing-test | PASS | 14 words smooth, timer pauses on visibilitychange; first-tap audio only.
alphabet-drill | MAJOR | mobile keyboard 476px in 328px scroller: i,o,p,k,l,;,Backspace unreachable; 31ms interval rewrites timer text; first-tap audio.
typing-race | MINOR | per-frame `paintLive` writes widths/`--p`/HUD + `left` transitions, ~6.8ms/frame at 4×; no dropped input.
typing-shooter | MINOR | first missed key waits cold audio (355ms LoAF); otherwise ~0.73ms/frame, smooth.
falling-words | PASS | smooth (22s play + idle); one 142ms first-Start frame reading layout; ~2.1ms/frame; first-tap audio only.

### Board 1 (14)

wall-go | PASS | 8 placements CPU/PvP smooth; pieces animate left/top (minor); first-tap audio.
tic-tac-toe | PASS | smooth CPU + rapid PvP, 0 long tasks; first-tap audio.
connect-four | PASS | smooth, 0 gaps; Hard AI 11–26ms; disc drop composited; first-tap audio.
othello | MINOR | Hard AI blocks 54–121ms per reply (67–133ms rAF gaps) at 4× mobile; Medium/Easy clean; first-tap audio.
checkers | PASS | 8 CPU moves + Hard clean; first-tap audio.
dots-and-boxes | MINOR | mobile line targets 35×24/24×35px ~11px apart, easy mis-taps; perf clean; first-tap audio.
dominoes | MINOR | HUD jiggles 9–10px when Open Ends value changes digits; perf clean; first-tap audio.
mahjong | MINOR | mobile tiles 22×33px (many wrong taps); hint animation animates box-shadow infinitely; perf clean.
battleship | MINOR | mobile enemy cells 32×32, tabs 34px, difficulty 46×28; perf clean; worst desktop load CLS (0.08–0.29).
backgammon | MINOR | mobile points 20–22px wide, tray/bar narrow, mis-taps; perf clean.
ludo | MINOR | mobile chips 30×30, toggles 26–30×28; tokens teleport (no transition); perf clean.
chess | MAJOR | Hard AI freezes 189–408ms every reply at 4× mobile (up to 0.9s budget on slow phones), drops taps while thinking; Medium/Easy clean.
gomoku | MINOR | 15×15 intersections 21.9px apart (easy neighbour mis-taps, no zoom/confirm); perf + overlay clean.
wild-cards | PASS | 28 bot/human cycles smooth, 0 gaps; hand fits 328px rail; desktop load shift only.

### Board 2 (14)

golf-solitaire | MINOR | every play/draw rebuilds columns+waste (`.gs-face` transition never runs, focus lost to body); mobile mode buttons 34px; first-tap audio; desktop load CLS 0.14.
texas-holdem | PASS | 8 mobile + 3 keyboard hands smooth; first-tap audio only; no touch-action:manipulation.
rummy | MINOR | hand-end "Next hand" wraps row → actions 40→86px, panel jumps 23px (CLS 0.017); clicking card rebuilds 11 cards, focus lost, Space scrolls page; mobile cards 30×44.
solitaire | MINOR | gameplay smooth; desktop Fullscreen `.fs-ui` controls overlap HUD; desktop load CLS 0.10–0.14; first-tap audio.
tripeaks | MINOR | desktop Fullscreen controls overlap HUD; hint animates box-shadow 2×620ms; bad tap forces reflow; otherwise fast.
yacht-dice | MINOR | paintDice rebuilds 5 buttons + 45 pips every roll/hold (focus lost, snap not roll); category buttons 30px; first roll 45ms warm + 62ms LT.
bingo | MINOR | paintCard replaces all 25 cells/listeners on every call/daub → keyboard Space focus lost, next Space calls number; buttons 28–36px; perf otherwise fine.
pyramid | MINOR | hint animates box-shadow 2×620ms; invalid tap forced reflow; fast (4ms median); first-tap audio.
freecell | MINOR | desktop Fullscreen controls overlap HUD; deal input 13px (iOS zoom); board handling fast; first-tap audio.
spider-solitaire | MINOR | every action rebuilds all cards (~77 nodes; 4–10ms/tap) and board resizes 140→144px on deals; desktop Fullscreen overlaps HUD/cards; first-tap audio.
blackjack | PASS | 8 touch + 4 keyboard hands smooth, no shifts; first-tap audio only.
video-poker | PASS | 10 touch + 6 keyboard hands smooth; first-tap audio only.
hearts | MINOR | pass-bar hide changes table 429→389px, panel jumps 20px; gameplay clicks 7ms median; first-tap audio.
spades | MINOR | bid row collapse/re-expand causes 39px panel hop (in-play CLS 0.028 mobile/0.016 desktop) + button sizes 36–38; gameplay fast; first-tap audio.

### Arcade (16)

maze-muncher | MAJOR | first direction input cold AudioContext freezes 493ms mobile / 198ms desktop; steady play light; idle/paused redraws every frame.
snake | MAJOR | first dot eaten creates AudioContext inside rAF: 244ms frame mobile, 212ms desktop; idle redraw + getComputedStyle each step; save per step.
match-3 | MAJOR | first tap 326–358ms in click handler (cold audio); later swaps 1–4ms; mobile board 368px strip in overflow-x scroller.
star-swarm | MAJOR | first Fire tap 504ms pointerdown (458ms LoAF) from cold audio; steady play very light; idle loop.
bubble-shooter | MINOR | first shot cold audio 32–40ms mobile/50ms desktop; `palette()`+clientWidth per frame; draws while paused/over.
road-hopper | MINOR | first hop cold audio 51–63ms mobile; loop/idle; palette cached, pauses on hide.
breakout | MINOR | first launch cold audio 70ms LT mobile/50ms desktop; getComputedStyle each frame; continuous redraw.
flap-run | MINOR | first flap cold audio 39–52ms; no pause control & no visibilitychange; getComputedStyle every frame; draws on game over.
jigsaw | MAJOR | first tile cold audio 281–291ms mobile; size chips 30×26; saves state every 500ms forever while playing.
simon-says | MAJOR | Start click 244–383ms; `tone()` creates a **second** AudioContext (13–25ms) plus shared cold context; uses 233–363ms.
memory-match | MAJOR | first card cold audio 250–271ms mobile/302–352ms desktop; first mismatch reveal 132–140ms mobile (68ms desktop, render-only); size chips 32×26; 500ms save interval forever.
dash-runner | MINOR | first jump cold audio 52–57ms mobile/62ms desktop; `paintHud()` rewrites aria/disabled every step; steady loop light.
cave-flyer | MINOR | first thrust cold audio 57ms mobile/53ms desktop; steady loop light; idle redraw.
jump-quest | MINOR | first jump cold audio 65–88ms; steady loop light; idle redraw.
wall-jumper | MINOR | first jump cold audio 68ms mobile/53ms desktop; steady loop light; idle redraw.
blade-duel | MAJOR | auto-starts at load; AI's first hit creates AudioContext inside rAF → 403–415ms freeze ~3s in, before player input; no ready gate.

### Racing & sports (11)

highway-rush | MINOR | result card clips "View road"; HUD rewritten every frame (60 layouts/s) + localStorage per frame while best grows; idle pre-start redraws + palette getComputedStyle; first swipe 246ms cold audio.
drag-race | MAJOR | "Race again" footer/Space softlocks next race (no state reset); card clips actions on mobile/desktop; idle loop redraws 30/s + 417 getComputedStyle/s even under result; countdown paintHud every frame.
drift-circuit | MAJOR | result card clips both actions mobile+desktop; loop runs 120Hz physics/HUD/render before start and under result (4× idle 462ms task/3s); racing ~5.4ms/frame diagnostic.
hill-racer | MAJOR | result card clips both actions; redraws full canvas + 419 getComputedStyle/s while paused/over if msgT>0; localStorage.setItem per frame while record grows; idle full sim; ~6.1ms/frame.
kart-sprint | MAJOR | result card clips both actions; loop keeps step+paintHud+draw under result; idle full HUD/render churn; ~5.5ms/frame.
8-ball-pool | MAJOR | mobile result clips "Play again"; aiming calls full draw() synchronously per pointermove (58 draws/59 moves; 183ms task/s at 4×); ball loop light.
mini-golf | MAJOR | mobile result clips "New round"; pointermove redraws static course (336 rough ticks etc.) + status DOM write per move (143ms task/s, 60 layouts/s); ball roll fine.
basketball-shootout | MAJOR | mobile result clips "Play again"; rAF never idles while !over even untouched (4× idle 477ms task/3s, 138 layouts/3s); bestFor reads/parses localStorage every frame; flight 4ms/frame.
darts | MAJOR | mobile result clips "New leg"; gameplay smooth (~1.9ms/frame, 12 taps); optional board cache.
air-hockey | MAJOR | mobile result clips "Play again"; gameplay smooth (~1.5ms/frame); first hit sound cold-audio.
table-tennis | MAJOR | mobile result clips "Play again"; gameplay smooth (~1.4ms/frame); first serve sound cold-audio.

### Strategy & trivia (8)

tower-defense | MINOR | active wave smooth (0.07ms/frame JS); rAF/draw + getComputedStyle run idle/paused/ended; keyboard: Space on focused button pauses instead of activating/toggling, Enter activates previous button instead of placing; buttons/keys 1–3 don't focus canvas.
go-9x9 | PASS | tap→AI ~311ms including 300ms delay; aiChoose ≤1.3ms; no long tasks; overlay fits.
world-conquest | PASS | AI turns 3.2–3.9s at 4× with no LoAF; message bar shifts map 2.3px / text 17px (CLS 0.0012); paint rewrites 12 territories (~675 mutations/turn); minor polish.
snakes-and-ladders | MINOR | Space triggers focused button instead of roll (e.g. New game resets instead of rolling); setup buttons 28–32px; tokens animate left/top, 12–36 layouts per roll; rolls lock button 0.84–1.86s.
chinese-checkers | PASS | 4 moves + 6-seat bot turn smooth; controls 44×44; no issues.
mancala | MINOR | input locked 2.3–3.2s per move (sow 0.63–0.87s, AI delay 700ms, capture hold); paint rewrites 14 pits per drop + animated box-shadow; 15–17 layouts/turn; AI search ≤2.4ms.
flag-quiz | PASS | full 10-question run smooth at 4×; double-taps safe; options 328×44; minor 2.8px option shift/0.04 CLS on result.
capital-quiz | PASS | full 10-question run smooth; option shift 0.7px now; overlay/review fit; keyboard fine.

---

## Suggested order of work

1. **One-hour wins with site-wide effect:** prewarm AudioContext + Simon Says reuse; global tap-highlight/touch-action; 16px inputs on coarse pointers; guard result overlay ghost clicks and make short-stage result cards viewport-fixed; precompute Anagrams racks; remove Quordle `:has()`/full board rebuild.
2. **Loop lifecycle sweep:** add kick/stop rAF pattern to arcade/racing/strategy games; cache palettes/layout rects; stop loops on pause/over/hidden; remove per-frame DOM attribute and localStorage writes.
3. **Main-thread work:** move/async Chess and Othello search; pre-generate Sudoku/Killer; defer Word Hunt missed-words; generate Word Ladder during idle; shorten Wordle/Quordle reveal & Mancala delays; replace Typing Race layout animation.
4. **Layout stability:** reserve Fullscreen slot and game-panel height to remove desktop CLS; change `align-items:center` on `.play` to `flex-start` + reserve changing rows to remove in-play hops.
5. **Mobile-native sweep:** `svh`/`dvh`, safe-area insets, theme-color update, fix Word Search grid and Alphabet Drill keyboard, touch target upsizing, reduce-motion coverage, Fullscreen desktop overlap.
6. **Add measurement to CI:** Playwright check for result-card button hit-testing, layout-shift budget on desktop/mobile, a LoAF/longtask budget during first tap with sound on (stub AudioContext or prewarm assertion), and watchdog loops (no rAF/interval after pause/over/hidden).
