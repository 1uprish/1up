# Retention plan: Challenge links (#2), Result juice (#4), Seasonal Ladders (#5)

Plan date: 2026-12-25 · Scope: all 107 live games on 1UP Games · Status: #2 and #4 implemented for all game pages; #5 ladder pending

## 0. What the site has today

- 107 static HTML game pages, no accounts, offline PWA, local-only scores/settings in `localStorage`.
- 12 daily seeded games already share `UP.daily` (Wordle, Quordle, Waffle, Connections, Strands, Spelling Bee, Nerdle, Mini Crossword, Crossword, Globe Guess, Anagrams, Word Ladder).
- Sharing exists only in 5 word games (copy grid/text): Wordle, Quordle, Connections, Nerdle, Waffle. No link back, no same-board play, no reply.
- Shared `UP.result({ mount, kicker, title, text, stats, actions })` renders one static result panel. `New personal best` is a small badge. Most games already have a rematch action, usually `Play again`/`Again`.
- `/scores/` shows local time heatmap, records, visit streak and per-game summary. `/stats/` shows aggregate site analytics from Cloudflare D1.
- Cloudflare Pages Functions + D1 already exist for analytics only. No gameplay/leaderboard backend yet.
- Current public traffic is early-stage (440 total recorded plays; top games are 2048, chess, Wordle, Minesweeper, Snake, Highway Rush, Connect Four, Lights Out, Typing Test, Breakout, Blackjack, Drag Race, Hill Racer, Slide-15, Solitaire, Sudoku, Tower Defense, Crossword, Globe Guess, Tangram). Prioritise the top games and daily games first.

## 1. Shared server-free foundation for #2 and #4

### 1.1 Result metadata contract

Extend `UP.result` so every game can pass optional structured metadata (old calls keep working):

```js
UP.result({
  mount, kicker, title, text, stats, actions,
  result: {
    game: '2048',
    outcome: 'win' | 'lose' | 'draw' | 'solved' | 'ended',
    metric: { key: 'score', label: 'Score', value: 2840, unit: '', higherIsBetter: true },
    best: { before: 2100, after: 2840, isNew: true },
    near: { target: 3000, gap: 160 },        // optional, game-specific near-miss
    streak: { current: 3, best: 9 },          // existing per-game streak/win data where available
    seed: '...', config: {...}, seedable: true // for challenge links
  }
})
```

- If `result` is absent, shared UI infers `win/lose` from kicker/title and treats numbers as neutral stats.
- Games remain responsible for rematch/new-game behaviour (`actions` ids unchanged).
- Shared UI only consumes metadata; no game logic in shared files.

### 1.2 Files / code placement

- New `assets/js/challenge.js` (~4–6 KB raw): token encode/decode, banner, compare, share sheet, reply link, nickname remember, challenge mode state.
- New `assets/js/result.js` (or split result rendering out of `site.js`): juice choreography + challenge button; loaded on game pages only. Moving result code out of `site.js` also frees shared-JS budget (currently 36.0/37 KB raw, 10.4/10.5 KB gz).
- New `assets/css/result.css` + challenge sheet styles; move result overlay CSS or raise `site.css` budget deliberately. Current shared CSS is 68.3/74 KB raw but only 13.1/13.5 KB gz, so **do not cram this into site.css blindly**.
- `src/templates.mjs` `pageGame()` loads result/challenge assets before game JS; `UP.daily` already loads for daily games.
- Keep offline: all challenge logic runs client-side for v1; no network request needed to open/play a challenge link.

### 1.3 Budget / test guardrails

- Build budget check must include new files; update README/docs budget table if limits change.
- New shared tests for token fuzz/validation, deterministic seeds, reduced motion and mobile fit. All 107 game tests must still pass.

---

## 2. Plan #2 — “Beat My Score” challenge links

### 2.1 User experience

**Sender**
1. Finishes any supported game.
2. Result panel primary row includes **Challenge** (with play again).
3. First time: name prompt (optional nickname, remembered in `localStorage` as `1up:playerName`; default `A friend`).
4. Share sheet preview: “I scored 2,840 on 2048. Same board — beat me?” with two actions:
   - Native share sheet (`navigator.share`) on supported mobile.
   - Copy link fallback + optional copy spoiler-free result text.
5. Link embeds game + exact seed/config + target metric, never the answer/letters.

**Recipient**
1. Opens link → game page loads normally.
2. Banner at top of game panel: `Alex challenged you · 2048 · Score 2,840 to beat` with **Accept challenge** (prominent) and **Play normal game** (dismiss).
3. Accept starts a fresh challenge state with that exact seed/config; normal saved state is untouched.
4. Banner stays visible during play with target; a “Playing Alex’s challenge” badge.
5. On finish, result panel adds:
   - **You beat Alex by 320** / **Alex still leads by 120** / **Tie**
   - Comparison row: You 2,840 · Alex 2,840
   - **Send score back** (creates reply token with same seed and Sam’s score)
   - **Rematch** / **Try again** (same seed; first completion counts, retries marked practice)
   - **Play normal game**
6. Reply link opens for Alex: “Sam beat your 2,840 with 3,160 — rematch?” Reply links can chain indefinitely.

### 2.2 Token format

Use URL fragment so tokens are not sent to server/logs:

```
/games/2048/#c=v1.<base64url(JSON)>
```

Payload fields:
- `v`: format version (1)
- `g`: slug (validated against live game allowlist)
- `m`: challenge mode — `seed` | `target` | `match`
- `s`: seed string (for seeded games) or puzzle ID + bank/version for fixed-bank games
- `cfg`: small whitelisted config object (difficulty, grid size, rounds, variant)
- `t`: target metric `{ k: 'score'|'time'|'moves'|'guesses'|'win', v: number, hi: 1|0, u: '' }`
- `n`: challenger display name (trimmed, max 12 chars, escaped, no HTML)
- `r`: optional reply-to name/chain info (keep tiny; chain display only)

Rules:
- Token max ~300 chars; reject oversized/malformed.
- No answer, letters, cards or full result grid inside token (no spoilers; base64 is reversible).
- For fixed-bank games, encode explicit puzzle ID/index or bank version **not just date**, because adding bank entries can change `UP.daily.pick(n, key, day)` for past days. Seeded games use stable seed + game RNG version.
- Daily challenge link for a past date keeps that date’s seed/config and loads in challenge mode, not today’s daily.
- Sanitise nickname; whitelist config keys per game; validate numbers; never eval.
- Optional v2: short `/c/<id>` links in D1 for dynamic preview cards/cheat-resistant ranked links; not needed for v1.

### 2.3 Game adapter (seedability)

For each supported game add a small adapter:
```js
UP.challenge.register('2048', {
  version: 1,
  configs: ['classic'],
  defaultConfig: 'classic',
  start(seed, config) { /* initialize game RNG from UP.daily.rng('2048:' + seed) */ },
  metric(result) { /* returns score/win/time metadata */ }
});
```
- Replace gameplay `Math.random` with seeded RNG (`UP.daily.rng` helper) — never seed cosmetic shake/sound randomness.
- Stable data pools: daily/word/crossword/nonogram/puzzle banks must return the same item for a given explicit ID.
- For AI/opponent games (`M`), same config/difficulty is the fair part; optionally seed AI/roll randomness where practical.
- For target games (`T`) with no randomness (chess timing, mini golf, drag race), link carries config + target only; both play same built-in course/board.

### 2.4 Challenge states / edge cases

- Separate state namespace: `1up:v1:<slug>:challenge:<tokenHash>`; never overwrite normal saved state or streaks.
- First finished attempt is the official challenge result; retries are practice unless user sends reply? Clarify in UI (“practice — doesn’t change challenge score”).
- Ties, losses, draws all supported; comparison copy neutral for draw.
- Offline: token + game cached → play works; share/copy works offline; no server call.
- Own-link / already completed link: show “You sent this challenge” or replay as practice.
- Invalid/corrupt token: toast + fall through to normal game; never crash game boot.
- Reduced motion: no confetti/ghost animation; instant compare.
- Existing Wordle/Quordle/Connections/Nerdle/Waffle copy-share: keep old copied-grid option inside new share sheet; new challenge link is second option.

### 2.5 Rollout waves for all 107 games

Wave 1 = top traffic + existing daily/seeded + clean score/time games (35). Wave 2 = remaining seedable/target games (62). Wave 3 = luck-heavy or complex (10) casual-only challenges, not ranked.

- **Wave 1 (35):** 2048, lights-out, slide-15, minesweeper, sudoku, nerdle, tangram, wordle, quordle, waffle, word-hunt, spelling-bee, connections, strands, mini-crossword, crossword, globe-guess, anagrams, word-search, word-ladder, typing-test, tic-tac-toe, connect-four, backgammon, chess, solitaire, blackjack, snake, breakout, highway-rush, drag-race, hill-racer, mini-golf, darts, tower-defense
- **Wave 2 (62):** killer-sudoku, block-fit, falling-blocks, merge-drop, nonogram, flow-free, kakuro, mastermind, peg-solitaire, water-sort, calcudoku, traffic-jam, word-tiles, word-connect, hangman, word-scramble, codenames, alphabet-drill, typing-race, typing-shooter, falling-words, wall-go, othello, checkers, dots-and-boxes, mahjong, battleship, gomoku, wild-cards, golf-solitaire, tripeaks, pyramid, freecell, spider-solitaire, video-poker, hearts, spades, maze-muncher, match-3, star-swarm, bubble-shooter, road-hopper, flap-run, jigsaw, simon-says, memory-match, dash-runner, cave-flyer, jump-quest, wall-jumper, drift-circuit, kart-sprint, 8-ball-pool, basketball-shootout, air-hockey, table-tennis, go-9x9, world-conquest, chinese-checkers, mancala, flag-quiz, capital-quiz
- **Wave 3 (10):** loop-logic, letter-box, dominoes, ludo, texas-holdem, rummy, yacht-dice, bingo, blade-duel, snakes-and-ladders

### 2.6 Metrics / acceptance

- Events (aggregate, privacy-safe): challenge_created, challenge_opened, challenge_accepted, challenge_finished, challenge_replied, challenge_rematch.
- Acceptance: Wave 1 games pass seeded reproducibility test across two fresh page loads; challenge link created/received/replied on desktop + mobile without console errors; no normal-state corruption; no answer spoilers in URL.

---

## 3. Plan #4 — Result juice + “one more” loop

### 3.1 Experience choreography (shared across 107 games)

Finish → short suspense (120–200 ms) → celebratory/consoling burst → animated numbers → headline → action row. Total under ~1.2 s, skippable by tap/key, instant under `prefers-reduced-motion`.

**Outcome variants**
- **Win / solved:** burst/confetti (CSS/canvas lightweight), rising sound already in `UP.sfx('win')`, title pop, streak flame if applicable.
- **Loss / fail:** softer “almost” motion; never hide the loss. Show near-miss copy when data exists:
  - “You were 2 moves from your best”
  - “160 points short of your best”
  - “You cleared 3 more boxes than your average” (if average available locally)
- **New personal best:** larger burst, `New personal best +320`, old best crossed out/fades; stores previous best for delta.
- **Draw:** neutral handshake animation.
- **Continue state (e.g. 2048 keep going):** separate compact “keep going” state; don’t celebrate loss/win prematurely.

**One-more loop**
- Primary action auto-focused and visually strongest: `Play again` / `Rematch` / `Retry same board`.
- Secondary: `Challenge` (if supported).
- Tertiary: `Next game` / `View board`.
- Session streak in memory/localStorage (`1up:session`): “2 wins in a row this visit” / “3 games played today”; resets when session gap > 30 min or new day. This is intentionally **not** a Passport/XP/badge system.
- Near-miss replay: same board/seed retry is offered for puzzles; arcade/luck games get immediate rematch rather than fake “almost” claims.
- Rare surprise: occasional cosmetic “lucky day”/streak bonus only if truthful (not random fake near-miss).

### 3.2 Action/label standardisation across 107 games

Audit current `UP.result` actions and standardize:
- Primary labels: `Play again` (round-based), `Rematch` (opponent games), `Retry` (puzzle), `New deal`/`Ride again` can stay game-flavored if already established.
- Keep game-specific ghost/secondary actions (`View board`, `Review`, `Change vehicle`).
- Shared result injects `Challenge` and handles share sheet without resolving game action.
- Ensure every game has a fast primary restart; if a game currently only has `View board` after loss, add rematch.

### 3.3 Implementation detail

- Extend `UP.result` in `result.js` to accept metadata and render:
  - `result-panel is-win/is-loss/is-best/is-near`
  - animated stat counters (respect reduced motion; final values in DOM immediately for tests/a11y via aria-label or after animation finish? Use `aria-live` final text and visual-only span)
  - `newBest` delta + near-best line
  - session streak chip
  - action order and keyboard shortcuts (avoid conflicts with game keys; only when overlay open; Escape if dismissible).
- Add tiny shared confetti/burst engine using CSS transforms/canvas only for duration; no images; cleanup timer; respect `reducedMotion()`.
- Extend sound cues only using existing `UP.sfx` presets; no new audio files.
- Update tests: result query selectors unchanged; screenshots; animation skip in tests via reduced motion; mobile fit; 107 game tests.

### 3.4 All-game plan (same table in §5)

All 107 get #4 in the shared overlay immediately; waves prioritize giving each game explicit metric/outcome metadata and best/near-history. Games with no overlay or no failure result get a lightweight result hook during their wave.

---

## 4. Plan #5 — Ladder system audit and design

### 4.1 What you asked for

- Show rank in **own country**, **continent/Asia**, **world**, plus **top percentile**.
- People climb: if #50 wants #48, then #46, then #2.
- Separate **friends/family private ladders** so you compete in top 10 with people you know.
- Main risk: backend cost/load/crash if many users.

### 4.2 Geographic ladder design

**Scope hierarchy**
- World → Continent (Asia, Europe, Africa, North America, South America, Oceania) → Country → optional State/Province later.
- User picks country once at season start (no auto-geo; privacy-friendly). Continent derived from country mapping.
- Minimum active players per scope (e.g., 30) before showing a ranked board; below threshold show “India needs 12 more ranked players this week — invite friends” instead of embarrassing #1-of-3.
- Display exactly what the user asked:
  - `#42 in India · Top 8%`
  - `#318 in Asia · Top 4%`
  - `#1,204 in the World · Top 3%`
- Also show **neighborhood around you**:
  - “#48 Ravi · 12 pts ahead — beat them to move up”
  - “#50 You · 18 pts ahead of #51”
  - movement arrows vs yesterday/previous season.
  This “next scalp” is more motivating than a distant #1.
- Percentile definition: top X% = rank / active ranked players in that scope; show both rank and percentile; cap display for small scope.

### 4.3 Scoring model (how to climb)

- Weekly seasons (Mon 00:00 UTC → Sun 23:59 UTC). One main **Overall 1UP Ladder** + optional per-game ladders later.
- Ranked points come only from **Ranked Daily** (2–3 seeded daily games, one ranked attempt each). No grinding; practice unlimited and unranked.
- Points = completion + performance vs par/median normalized per game; cap per day; no pay-to-win; separate luck games excluded (`L` games).
- Example: each daily game gives 0–100 pts; 3 games/day; weekly max 2,100; ties broken by earlier submission or fewer attempts? Use total points then number of days played then earliest submit.
- Weekly reset means everyone starts close again; champions keep permanent trophy + Hall of Fame; “Defend your title” goal.
- Same ranked results feed friend group ladders and country/continent/world scopes automatically.

### 4.4 Friend / family ladders

- Create group: name + optional emoji/avatar; invite via link/room code; 2–20 members (family/friends/class).
- Joining: open link → nickname → add to group (no account; same device profile ID).
- Group weekly ladder uses same ranked points + optional challenge results; shows head-to-head W/L, podium, “next match”.
- Shareable podium card at week end; private by default (invite-only, no public search/chat in v1).
- Family group boards solve the “top 10 with people I know” motivation and work even at low global traffic.

### 4.5 Backend architecture and scale (critical audit)

**Do not use analytics D1 for ladders.** Create a separate D1 `1up-ladder` database (binding `LADDER_DB`) so analytics and gameplay traffic cannot crash each other.

**Core tables**
```sql
players(id TEXT PRIMARY KEY, nickname TEXT, country TEXT, continent TEXT, created_at INTEGER, last_seen INTEGER)
seasons(id INTEGER PRIMARY KEY, starts_at INTEGER, ends_at INTEGER, status TEXT)
ranked_days(day TEXT, game TEXT, season INTEGER, seed_hash TEXT, PRIMARY KEY(day, game))
submissions(season INTEGER, day TEXT, game TEXT, player TEXT, points INTEGER, metric INTEGER, created_at INTEGER,
            PRIMARY KEY(season, day, game, player))
season_totals(season INTEGER, player TEXT, points INTEGER, days INTEGER, country TEXT, continent TEXT, updated_at INTEGER,
              PRIMARY KEY(season, player))
groups(id TEXT PRIMARY KEY, name TEXT, invite_code TEXT UNIQUE, owner TEXT, created_at INTEGER, member_cap INTEGER)
group_members(group_id TEXT, player TEXT, joined_at INTEGER, PRIMARY KEY(group_id, player))
```
Indexes:
- `season_totals(season, points DESC)` for global
- `season_totals(season, continent, points DESC)` for continent
- `season_totals(season, country, points DESC)` for country
- `submissions(player, season)` unique; `groups(invite_code)`

**Hot path**
1. `POST /api/ranked/start`: validates player, returns signed token/seed/config for today’s ranked game. One issue per player/day/game; prevents playing offline and submitting arbitrary seeds.
2. `POST /api/ranked/submit`: idempotent by `(season, day, game, player)`; validates token, timestamps, bounds; inserts `submissions`; upserts `season_totals` (+points, days); returns current ranks/percentiles for world/continent/country/group. One small batch write.
3. `GET /api/ladder?scope=world|continent|country|group&id=...&season=...`: top 100 only + viewer neighborhood + total count cached.

**Why it will not crash at modest scale**
- Rows per season = active ranked players (not every play). 10,000 weekly ranked players × 3 games/day = ~210k submissions/week (~0.35 writes/sec average, bursts manageable). Season totals only 10k rows.
- Never do unbounded `COUNT(*)`/full scans on request. Use indexes, top-100 limit, cached totals/percentile snapshots.
- Check/update rank on submit with indexed comparisons; store personal rank snapshot in localStorage and update lazily.
- Cache top boards/counts in Cloudflare Cache API (30–60s TTL) + KV for national/global snapshots if needed; stale-while-revalidate.
- Rate limit `/api/ranked/*` per IP hash/device; reject >1 ranked attempt per game/day; body size caps; request timeout; D1 retry.
- Idempotency + **client queue**: if submit fails, keep pending result in localStorage and retry; overlay says “Score saved locally — rank will update when online.” Never lose a score.
- Graceful degradation: if D1/API fails, leaderboards show cached snapshot + “updating”; ladder pages still render static shell; game remains fully playable.

**Scale phases**
- **Phase 0 (<5k ranked/week):** Pages Functions + D1 + Cache API; top boards cached; exact rank via indexed count; minimal ops.
- **Phase 1 (~50k/week):** KV snapshots refreshed by cron/worker; Queue for submission aggregation; cache viewer ranks; separate read replica/snapshot table if needed.
- **Phase 2 (500k+/week):** shard leaderboard counters by continent/country (Durable Objects or Redis), async aggregation pipeline, only top-N + rank buckets in hot cache. Do not build this until metrics demand it.

**Anti-cheat & privacy**
- Signed daily tokens; validate game/time bounds with per-game min/max; server records time; reject duplicate/suspicious scores; rate limit; flags for manual review.
- No accounts v1: anonymous random `playerId` in localStorage + nickname; optional recovery/claim later. Country opt-in per season, limited changes; no stored IP (hash/rate limit only).
- Public boards show nickname/rank/points only; private groups invite-only; user can hide from public boards.
- Champion verification: top-10 anomalies checked; titles season-scoped; rematches/challenges don't alter ranked points.

### 4.6 What could go wrong / rules to hold

- **One global board only:** demotivates 99%; must keep country/continent/percentile + neighbor rows + friend groups.
- **Raw score ranking:** grinding easy games wins; use capped Ranked Daily points.
- **Too many scopes on one screen:** show World/Continent/Country compactly + expandable full ladder; friend group separate tab.
- **Empty country boards:** threshold + invite message; never fake bots.
- **Backend overbuild:** ship Phase 0 first; measure weekly ranked players and p95 submit latency before adding queues/shards.
- **Privacy:** no auto location, no public city; opt-in country/nickname.

### 4.7 Rollout phases for #5

1. **Ladder Phase 0 (after #2/#4 Wave 1):** Ranked Daily 2 games, world + country boards, percentiles, neighbor row, one weekly season, cache + pending retry.
2. **Phase 1:** friend/family groups + invite links + weekly podium share; continent boards; country thresholds; champion showcase; anti-cheat review flags.
3. **Phase 2:** state/province, per-game ladders if wanted, KV snapshots/queue if traffic grows, Durable Objects/shards only at real load.

---

## 5. All 107 games matrix (#2 and #4)

Legend:
- **#2 mode:** Same-seed = identical seeded puzzle/deal; Target = same built-in config/course, beat score/time; Beat AI = same difficulty/opponent; Luck casual = same seed allowed for fun but excluded from ranked ladders.
- **Seed work:** already / none / low / med (estimated implementation effort).
- **Ranked:** yes = suitable for Ranked Daily/ladders; later = needs rule balance; no = luck-heavy / casual only.
- **Wave:** W1 = first 35 games, W2 = next 62, W3 = last 10.
- **#4 metric:** what shared result overlay animates/copies/near-best compares.

| Game | Shelf | #2 mode | Seed work | Ranked | Wave | #4 metric / outcome |
|---|---|---|---|---|---|---|
| 2048 (`2048`) | Puzzle | Same-seed | low | yes | W1 | Score / best; win at 2048 or game over |
| Lights Out (`lights-out`) | Puzzle | Same-seed | low | yes | W1 | Moves + time / best moves |
| 15-Puzzle (`slide-15`) | Puzzle | Same-seed | already | yes | W1 | Moves + time / best time |
| Minesweeper (`minesweeper`) | Puzzle | Same-seed | low | yes | W1 | Time / best time by difficulty |
| Sudoku (`sudoku`) | Puzzle | Same-seed | already | yes | W1 | Time + mistakes / best time |
| Killer Sudoku (`killer-sudoku`) | Puzzle | Same-seed | already | yes | W2 | Time + mistakes / best time |
| Nerdle (`nerdle`) | Puzzle | Same-seed | already | yes | W1 | Guesses / solved or missed |
| Block Fit (`block-fit`) | Puzzle | Same-seed | low | yes | W2 | Score / best |
| Falling Blocks (`falling-blocks`) | Puzzle | Same-seed | low | yes | W2 | Score + lines / best |
| Merge Drop (`merge-drop`) | Puzzle | Same-seed | low | yes | W2 | Score + top tier / best |
| Nonogram (`nonogram`) | Puzzle | Same-seed | low | yes | W2 | Time / best time by size |
| Flow Free (`flow-free`) | Puzzle | Same-seed | low | yes | W2 | Time / best time by grid |
| Kakuro (`kakuro`) | Puzzle | Same-seed | low | yes | W2 | Time / best time by grid |
| Mastermind (`mastermind`) | Puzzle | Same-seed | low | yes | W2 | Guesses / best guesses |
| Peg Solitaire (`peg-solitaire`) | Puzzle | Target score/time | none | yes | W2 | Jumps + pegs left / best |
| Water Sort (`water-sort`) | Puzzle | Same-seed | low | yes | W2 | Moves / best |
| Calcudoku (`calcudoku`) | Puzzle | Same-seed | low | yes | W2 | Time / best time |
| Traffic Jam (`traffic-jam`) | Puzzle | Same-seed | low | yes | W2 | Moves + time / best |
| Loop Logic (`loop-logic`) | Puzzle | Same-seed | low | yes | W3 | Time / best time |
| Tangram (`tangram`) | Puzzle | Target score/time | none | yes | W1 | Time + hints / solved |
| Letter Box (`letter-box`) | Word & Typing | Same-seed | med | yes | W3 | Boxes solved + hints / time |
| Word Tiles (`word-tiles`) | Word & Typing | Same-seed | low | yes | W2 | Rounds + best run / total clears |
| Daily Word (`wordle`) | Word & Typing | Same-seed | already | yes | W1 | Guesses + streaks / win or lose |
| Quordle (`quordle`) | Word & Typing | Same-seed | already | yes | W1 | Guesses / solved boards |
| Waffle (`waffle`) | Word & Typing | Same-seed | already | yes | W1 | Swaps + time / stars |
| Word Connect (`word-connect`) | Word & Typing | Same-seed | low | yes | W2 | Score + words / best |
| Word Hunt (`word-hunt`) | Word & Typing | Same-seed | low | yes | W1 | Score + words / longest |
| Spelling Bee (`spelling-bee`) | Word & Typing | Same-seed | already | yes | W1 | Score + rank / genius |
| Connections (`connections`) | Word & Typing | Same-seed | already | yes | W1 | Mistakes + time / solved |
| Strands (`strands`) | Word & Typing | Same-seed | already | yes | W1 | Time + hints + bonus / solved |
| Mini Crossword (`mini-crossword`) | Word & Typing | Same-seed | already | yes | W1 | Time / best time |
| Crossword (`crossword`) | Word & Typing | Same-seed | already | yes | W1 | Time + assists / best time |
| Globe Guess (`globe-guess`) | Word & Typing | Same-seed | already | yes | W1 | Guesses + distance / solved |
| Hangman (`hangman`) | Word & Typing | Same-seed | low | yes | W2 | Guesses + streak / best |
| Anagrams (`anagrams`) | Word & Typing | Same-seed | already | yes | W1 | Score + words found / best |
| Word Scramble (`word-scramble`) | Word & Typing | Same-seed | low | yes | W2 | Time + rounds / best |
| Codenames (`codenames`) | Word & Typing | Same-seed | low | yes | W2 | Win/loss + agents left |
| Word Search (`word-search`) | Word & Typing | Same-seed | low | yes | W1 | Time / best time |
| Word Ladder (`word-ladder`) | Word & Typing | Same-seed | already | yes | W1 | Steps + hints + time |
| Typing Speed Test (`typing-test`) | Word & Typing | Same-seed | low | yes | W1 | WPM + accuracy / best |
| Alphabet Drill (`alphabet-drill`) | Word & Typing | Target score/time | none | yes | W2 | Time + errors / best clean |
| Typing Race (`typing-race`) | Word & Typing | Same-seed | low | yes | W2 | WPM + time / win vs bot |
| Typing Shooter (`typing-shooter`) | Word & Typing | Same-seed | low | yes | W2 | Score + wave / best |
| Falling Words (`falling-words`) | Word & Typing | Same-seed | low | yes | W2 | Score + level + WPM / best |
| Wall Go (`wall-go`) | Board & Card | Beat AI/match | low | yes | W2 | Territory / win vs AI |
| Tic-Tac-Toe (`tic-tac-toe`) | Board & Card | Beat AI/match | none | yes | W1 | Win/loss/draw + moves |
| Connect Four (`connect-four`) | Board & Card | Beat AI/match | none | yes | W1 | Win/loss/draw + moves |
| Othello (`othello`) | Board & Card | Beat AI/match | none | yes | W2 | Disc count / win vs AI |
| Checkers (`checkers`) | Board & Card | Beat AI/match | none | yes | W2 | Win/loss + moves |
| Dots & Boxes (`dots-and-boxes`) | Board & Card | Beat AI/match | low | yes | W2 | Boxes / win vs AI or 2P |
| Dominoes (`dominoes`) | Board & Card | Same-seed | med | later | W3 | Win/loss + pips |
| Mahjong Solitaire (`mahjong`) | Board & Card | Same-seed | low | yes | W2 | Time + moves / best |
| Battleship (`battleship`) | Board & Card | Same-seed | low | yes | W2 | Win/loss + guesses |
| Backgammon (`backgammon`) | Board & Card | Same-seed | med | yes | W1 | Win + checkers off; seeded dice |
| Ludo (`ludo`) | Board & Card | Luck casual only | med | no | W3 | Win + tokens home (casual only) |
| Chess (`chess`) | Board & Card | Beat AI/match | none | yes | W1 | Win/loss + moves + record |
| Gomoku (`gomoku`) | Board & Card | Beat AI/match | none | yes | W2 | Win/loss + moves |
| Wild Cards (`wild-cards`) | Board & Card | Same-seed | med | yes | W2 | Win + cards left / rounds |
| Golf Solitaire (`golf-solitaire`) | Board & Card | Same-seed | already | yes | W2 | Score + deal / best run |
| Texas Hold’em (`texas-holdem`) | Board & Card | Luck casual only | med | no | W3 | Chips + hands (casual only) |
| Rummy (`rummy`) | Board & Card | Same-seed | med | later | W3 | Win/loss + deadwood |
| Solitaire (`solitaire`) | Board & Card | Same-seed | already | yes | W1 | Time + moves / win streak |
| TriPeaks Solitaire (`tripeaks`) | Board & Card | Same-seed | med | yes | W2 | Score + chain / best |
| Yacht Dice (`yacht-dice`) | Board & Card | Luck casual only | low | no | W3 | Total score / best (casual only) |
| Bingo (`bingo`) | Board & Card | Luck casual only | low | no | W3 | Calls / best (casual only) |
| Pyramid Solitaire (`pyramid`) | Board & Card | Same-seed | low | yes | W2 | Score + cleared / best |
| FreeCell (`freecell`) | Board & Card | Same-seed | low | yes | W2 | Time + moves / best time |
| Spider Solitaire (`spider-solitaire`) | Board & Card | Same-seed | low | yes | W2 | Score + time / moves |
| Blackjack (`blackjack`) | Board & Card | Same-seed | already | later | W1 | Chips + hands won (same shoe) |
| Video Poker (`video-poker`) | Board & Card | Same-seed | already | later | W2 | Credits + hands won |
| Hearts (`hearts`) | Board & Card | Same-seed | med | yes | W2 | Score / games won |
| Spades (`spades`) | Board & Card | Same-seed | med | yes | W2 | Match win + score |
| Maze Muncher (`maze-muncher`) | Arcade & Action | Same-seed | med | yes | W2 | Score + level / best |
| Snake (`snake`) | Arcade & Action | Same-seed | low | yes | W1 | Score + length / best |
| Match-3 (`match-3`) | Arcade & Action | Same-seed | low | yes | W2 | Score / best |
| Star Swarm (`star-swarm`) | Arcade & Action | Same-seed | low | yes | W2 | Score + wave / best |
| Bubble Shooter (`bubble-shooter`) | Arcade & Action | Same-seed | low | yes | W2 | Score + shots / best |
| Road Hopper (`road-hopper`) | Arcade & Action | Target score/time | none | yes | W2 | Score / best |
| Breakout (`breakout`) | Arcade & Action | Same-seed | low | yes | W1 | Score + level / best |
| Flap Run (`flap-run`) | Arcade & Action | Same-seed | low | yes | W2 | Score / best |
| Jigsaw (`jigsaw`) | Arcade & Action | Same-seed | low | yes | W2 | Time + moves / best moves |
| Simon Says (`simon-says`) | Arcade & Action | Same-seed | low | yes | W2 | Level + sequence / best |
| Memory Match (`memory-match`) | Arcade & Action | Same-seed | low | yes | W2 | Moves + time / best moves |
| Dash Runner (`dash-runner`) | Arcade & Action | Same-seed | low | yes | W2 | Score + distance / best |
| Cave Flyer (`cave-flyer`) | Arcade & Action | Same-seed | low | yes | W2 | Score + distance / best |
| Jump Quest (`jump-quest`) | Arcade & Action | Target score/time | none | yes | W2 | Time + coins / levels |
| Wall Jumper (`wall-jumper`) | Arcade & Action | Same-seed | low | yes | W2 | Height + kicks / best |
| Blade Duel (`blade-duel`) | Arcade & Action | Same-seed | low | later | W3 | Streak + wins / best |
| Highway Rush (`highway-rush`) | Racing & Sports | Same-seed | low | yes | W1 | Score + distance / best |
| Drag Race (`drag-race`) | Racing & Sports | Target score/time | none | yes | W1 | ET + reaction + win |
| Drift Circuit (`drift-circuit`) | Racing & Sports | Target score/time | none | yes | W2 | Best lap + total time / record |
| Hill Racer (`hill-racer`) | Racing & Sports | Target score/time | none | yes | W1 | Distance + coins / best |
| Kart Sprint (`kart-sprint`) | Racing & Sports | Target score/time | none | yes | W2 | Position + lap time / track best |
| 8-Ball Pool (`8-ball-pool`) | Racing & Sports | Same-seed | med | yes | W2 | Win/loss + wins total |
| Mini Golf (`mini-golf`) | Racing & Sports | Target score/time | none | yes | W1 | Strokes / best round |
| Basketball Shootout (`basketball-shootout`) | Racing & Sports | Target score/time | none | yes | W2 | Score + baskets / best |
| Darts (`darts`) | Racing & Sports | Same-seed | low | yes | W1 | Score + checkout + wins |
| Air Hockey (`air-hockey`) | Racing & Sports | Beat AI/match | low | yes | W2 | Score + win/loss |
| Table Tennis (`table-tennis`) | Racing & Sports | Beat AI/match | low | yes | W2 | Score + win/loss |
| Tower Defense (`tower-defense`) | Strategy & Trivia | Target score/time | none | yes | W1 | Best wave + score / lives |
| Go 9x9 (`go-9x9`) | Strategy & Trivia | Beat AI/match | none | yes | W2 | Win/loss + record |
| World Conquest (`world-conquest`) | Strategy & Trivia | Same-seed | med | yes | W2 | Win + turns + territories |
| Snakes & Ladders (`snakes-and-ladders`) | Strategy & Trivia | Luck casual only | med | no | W3 | Win + rolls (casual only) |
| Chinese Checkers (`chinese-checkers`) | Strategy & Trivia | Beat AI/match | none | yes | W2 | Win/loss + moves |
| Mancala (`mancala`) | Strategy & Trivia | Beat AI/match | none | yes | W2 | Win + store count |
| Flag Quiz (`flag-quiz`) | Strategy & Trivia | Same-seed | low | yes | W2 | Score + best streak |
| Capital Quiz (`capital-quiz`) | Strategy & Trivia | Same-seed | low | yes | W2 | Score + best streak |

Wave counts: W1 = 35, W2 = 62, W3 = 10. Total = 107.
