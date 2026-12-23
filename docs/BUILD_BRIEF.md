# 1UP — Game Build Brief (for subagents)

You are building one or more games for **1UP** (`/Users/arv/Downloads/1uprish.space`), a lightweight,
offline-capable browser games site with an industrial-monochrome look. Work autonomously; do not ask
the user questions. Your job: research each assigned game's rules, build it properly, test it, look at
it, and report back.

## Read first (in this order)

1. `docs/ui-contract.md` — tokens, type, components, runtime API, game rules, budgets.
2. `assets/js/games/2048.js` + `assets/css/games/2048.css` — the reference implementation.
3. `src/content/2048.mjs` + `src/views/2048.mjs` — content + markup fragments.
4. `scripts/tests/2048.mjs` — test-module contract.
5. `assets/js/site.js` (skim `window.UP`, result overlay, sfx, store, prefs).
6. `scripts/wip.mjs` — your dev harness (read its header + validation rules).

## Files you create (and ONLY these)

For each assigned slug you create up to six files. Never edit shared files (`site.css`, `site.js`,
`templates.mjs`, `site.config.mjs`, `build.mjs`, `test.mjs`, `wip.mjs`, `package.json`, other games).
If you think a shared change is truly needed, say so in your final report instead of making it.

| File | Purpose |
|---|---|
| `src/content/<slug>.mjs` | Default-exported content object (schema below). |
| `src/views/<slug>.mjs` | Default-exported `function view(g)` → HTML string for the stage (inside `.game__panel`). Must contain one root element with `data-game="<slug>"`; no `<script>` tags; no inline event handlers. |
| `assets/js/games/<slug>.js` | All game logic. Plain ES2020 IIFE, no imports, no globals except reading `window.UP`. |
| `assets/css/games/<slug>.css` | Game-scoped CSS. Prefix custom classes with the game slug (e.g. `.ttt-…`). |
| `scripts/tests/<slug>.mjs` | Default-exported `async function ({ page, ok, shot, url, slug }) {}` — real assertions. |
| `assets/data/<slug>.json` (optional) | Only if you need a sizeable data file (word/puzzle lists); keep ≤ 240 KB (larger banks need a shared budget change). Fetch it from the game JS with `fetch('/assets/data/<slug>.json')`; the service worker caches it when the game is opened (and when the user runs "Save all games for offline"). Never rely on network at runtime beyond this local file. |

Do **not** run `npm run build`, `npm run test`, `npm run icons`, `npm install`, or start servers on
port 4173 (the integrator does that). Your only test command is:

```bash
node scripts/wip.mjs <slug>            # validate + serve harness + run your test module + screenshot
node scripts/wip.mjs <slug> --check    # fast validation + size budget check
```

## Content object schema (`src/content/<slug>.mjs`)

```js
export default {
  slug: 'tic-tac-toe',          // must match filename
  status: 'live',
  category: 'board',            // number | word | board | card | typing | arcade | puzzle | racing | action | escape | dungeon | music | tycoon | strategy | sports | idle | trivia
  order: 10,                    // sort order among live games on the same shelf (lower first)
  name: 'Tic-Tac-Toe',          // display name (use the name given in your assignment — trademark-safe)
  tagline: 'X, O, three in a row.',          // one short line shown under the title
  blurb: 'Play a friend or take on a computer that never blinks.', // ≤ 110 chars, 1–2 sentences
  intro: 'Two or three sentences about the game and how it plays here.', // ~45–70 words
  howTo: ['Step 1…', 'Step 2…', 'Step 3…', 'Step 4…'],   // 3–5 concrete steps
  tips: ['Tip 1…', 'Tip 2…', 'Tip 3…'],                   // 3 genuinely useful tips
  faq: [ { q: 'Question?', a: 'Answer (1–2 sentences).' }, /* 3–4 items */ ],
  controls: [ ['Do a thing', ['←', '→'], 'optional note'], /* 1–4 rows; keys are strings shown in <kbd> */ ],
  meta: { players: '1–2 players', time: '1–2 min', offline: true },
  stageMax: '520px',            // max width of your game root (CSS also sets it)
  js: 'games/tic-tac-toe.js',
  css: 'games/tic-tac-toe.css',
};
```

Copy rules: match 1UP's voice (plain, confident, specific; no hype, no "unleash", no exclamation
marks, no emoji). British spelling where natural ("colour", "centre" is fine either way, stay
consistent). No em dashes: use commas, colons or full stops. Sentence case in UI copy. Be accurate
to the rules you implement. Every how-to list must include an explicit `Example:` step. No
placeholder text.

## Page markup you get for free

The real page renders: header, breadcrumb, `<h1>` + tagline + meta, `.game__panel[data-game-panel]`
containing **your view**, then sidebar (How to play / Controls / Tips / Questions), About section,
related games, footer. Your view lives inside `.game__panel` (surface, hairline border, radius 12,
padding 12–16px). The harness replicates this closely.

## Markup + style conventions

- Root: `<div class="game g-<slug>" data-game="<slug>"> … </div>`. Set `width:100%; max-width:var(--
  stage-max, <your width>); margin-inline:auto;` on it in your CSS. The board/stage must be visible
  without scrolling at **1280×800** and **390×844** (keep HUD compact; test it).
- Reuse shared classes from `site.css`: `.hud`, `.hud__stats`, `.hud__act`, `.stat` (with
  `.t-label` + `.stat__v.t-num`), `.btn` (`--primary`, `--secondary`, `--ghost`, `--sm`), `.panel`,
  `.tag`, `.kbd`, `.t-label`, `.t-title`, `.t-num`, `.t-small`, `.t-body`.
- Use CSS variables only for chrome: `--ui-surface`, `--ui-inset`, `--ui-bg`, `--ui-line`,
  `--ui-line-soft`, `--ui-line-strong`, `--ui-text`, `--ui-text-2/3/4`, `--ui-accent` (action/state
  only), `--ui-accent-text`, `--ui-focus`, `--ui-ok`, `--ui-warn`, `--ui-danger`, `--radius-*`,
  `--dur-*`, `--ease-*`, `--font-mono`, `--font-sans`. Raw hex is allowed only inside your own
  **content palette** (game pieces/cards/tiles) defined on your root for light and `.dark`.
- Aesthetic: industrial monochrome, hairlines (1px), flat resting surfaces (no drop shadows except
  overlays), tight radii (4–12px, cards up to 16), monospace for numbers/labels/scores, orange accent
  reserved for primary buttons, selected states, focus and "now". No gradients, no glass, no neon.
  Muted pigments may be used sparingly for game content (see `--pig-number/word/board/card/typing`).
- Icons: inline SVG 24px grid, 1.5px stroke, currentColor. No emoji as UI icons (emoji as card faces
  is fine). No images, no fonts beyond Geist/Geist Mono.
- Give every interactive control an accessible name (`aria-label` or text); mark icon-only buttons.
  Use `aria-pressed` for toggles, `aria-live="polite"` for status messages (visually hidden class —
  define it in your own CSS).

## Runtime API: `window.UP` (always available; loaded before your script)

- `UP.store(slug)` → `{ get(key, fallback), set(key, value) }` — namespaced `localStorage` (JSON).
  Persist best scores / stats here, e.g. `UP.store('snake').set('best', 12)`.
- `UP.sfx(name)` — synthesized sound: `'tap' | 'move' | 'ok' | 'bad' | 'win' | 'lose'`. Respects mute.
  Use sparingly (taps on buttons, win/lose). Never required for correctness.
- `UP.result({ mount, kicker, title, text, stats, actions })` → Promise resolving to the clicked
  action's `id`; renders the standard in-stage result overlay into `mount` (make `mount` cover your
  board, `position:absolute; inset:0; z-index:…`). `stats: [[label, value], …]`,
  `actions: [{ id, label, kind: 'primary' | 'secondary' | 'ghost' }]`. It focuses the first action
  and removes itself on click. Guard against stale promises with a token counter when the player can
  restart underneath (see `2048.js`). Never use `alert()` / `confirm()` / `prompt()`.
- `UP.toast(msg)` — small bottom toast. `UP.fmt.num(n)`, `UP.fmt.time(seconds)` → `m:ss`.
- `UP.reducedMotion()` — true when the user prefers reduced motion; skip/shorten animations and timers
  accordingly (CSS `prefers-reduced-motion` in `site.css` already collapses all durations).
- `UP.prefs` — theme/sound/favorites/recent (you normally don't need it).

## Rules & UX requirements for every game

- **Research first.** Use `websearch`/`webfetch` to confirm the official/standard rules and edge cases
  before coding anything non-trivial (scoring, special moves, draws, multi-jumps, dealer rules, etc.).
  Write a short header comment in the JS listing the rules you implemented and a source URL or two.
  Keep names and art trademark-safe (use the names assigned to you; don't use brand logos or copied
  sprites; original CSS/SVG/canvas art only).
- **Faithful rules**: implement the standard rules properly, including edge cases (draws, blocked
  moves, forced captures, reshuffles, extra turns, ties, etc.). No "half" mechanics: if a special
  rule is part of the standard game, include it or clearly document why it is out of scope (in the
  final report; content FAQ must not lie).
- **Undo limit**: where a game has undo, cap it at 3 per game, round, deal or puzzle, reset on a new
game, and use `UP.undoUi(btn, left, hasHistory, blocked)` so the button shows the remaining count and
disables at 0. Undo history that persists across reloads must persist the remaining count too.
- **Start / restart**: clear start state; a New/Restart button always available (no dead ends).
  Persist best score / stats and, where useful, game in progress; reload restores sanely. For daily
  puzzles, derive the day's seed from the local date so everyone gets the same puzzle; offer practice
  mode where sensible.
- **Input**: full keyboard AND pointer/touch parity. Global key handlers must ignore modifier keys
  (Ctrl/⌘/Alt), form fields and `dialog[open]`, must only act on the relevant keys, and call
  `preventDefault()` for arrows/space so the page does not scroll. Tap targets ≥ 36px (44px where
  possible). Use pointer events; avoid hover-only interactions.
- **End states**: win / lose / draw overlays via `UP.result` with clear next actions (Play again,
  Undo/Continue where it makes sense). Update the HUD (score, best, timer, moves) consistently.
- **Accessibility**: every control reachable by keyboard with visible focus; `aria-live` status text
  for moves/results; colour is never the only cue (add symbols/shapes/text); respect reduced motion;
  both light and dark themes must look right and pass 4.5:1 contrast for text.
- **Performance**: no frameworks, no external requests, no large assets; cap animation work; for
  canvas use `devicePixelRatio`, `ResizeObserver`, reserved `aspect-ratio` (no layout shift) and pause
  timers/rAF when tab hidden (`visibilitychange`). Keep logic deterministic where testable (seeded
  RNG helpers welcome).
- **No memory leaks / stale timers**: cancel timers on restart; guard async callbacks.
- **Safety**: never inject user text with `innerHTML`; build nodes with `textContent`/`createElement`.
- **Size budget** (enforced): game JS + CSS together **≤ 56 KB raw and ≤ 15 KB gzip** (aim under 44 / 12). Check with
  `node scripts/wip.mjs <slug> --check`. Stay well under; write tight code.

## Testing with the WIP harness

`node scripts/wip.mjs <slug>` renders your game inside the real page chrome (fonts, tokens, sidebar),
serves it on a random local port, runs `scripts/tests/<slug>.mjs`, reports console/page errors and
exits non-zero on failure. Inside your test module:

```js
export default async function ({ page, ok, shot }) {
  // page is already loaded on the harness page. Interact like a real player.
  ok(await page.locator('[data-game="my-slug"]').count() === 1, 'root renders');
  await shot('initial');                                 // → docs/screenshots/wip/<slug>-initial.png
  await page.setViewportSize({ width: 390, height: 844 }); // mobile checks
  // dark mode: await page.click('[data-theme-toggle]'); await page.waitForTimeout(200);
}
```

Write meaningful checks: initial state, primary moves, rule edge cases (use crafted saved state via
`localStorage` + `page.reload()` when random deals would make tests flaky, or expose no test hooks —
craft state only through the same `UP.store(slug)` key your game reads), win/lose/draw overlays,
restart, reload persistence, keyboard and pointer input, and one mobile viewport check (no horizontal
overflow: `document.documentElement.scrollWidth <= window.innerWidth`; board fits above the fold:
`.game` bottom ≤ viewport height).

**Look at your screenshots** (use the Read tool on the PNG paths printed by the harness): initial,
mid-game, result overlay, dark mode, mobile. Fix anything ugly, cramped, misaligned or low-contrast
before calling it done. Take dark/mobile screenshots in your test module with `shot('dark')` etc.

## Definition of done (per game)

1. `node scripts/wip.mjs <slug>` exits 0 with all your checks passing and no console errors.
2. Screenshots reviewed by you in light + dark and at 390px width.
3. Rules verified against research; copy accurate; FAQ honest about any deliberate scope choices.
4. Size within budget; no shared files touched; no leftover temp/debug files (remove any scratch
   files you created outside the agreed paths; WIP screenshots in `docs/screenshots/wip/` may stay).
5. Final report (concise): per game — slug, DONE or ISSUES, number of checks passed, notable
   rules/edge cases covered, any known limitations, data files added, and anything the integrator
   must know.
