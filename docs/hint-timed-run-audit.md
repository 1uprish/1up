# 3-Hint + Timed Run audit — all 107 live games

Audit date: 2026-12-26 · version 2.0.0

This is the working rollout ledger for two linked asks: **a 3-hint budget on every game that can meaningfully use one**, and **a shared Timed Run engine with Easy (90s), Medium (60s) and Hard (30s) modes**.

## Unified rules

- **One run = one scored attempt.** A 30-round Word Tiles run, a 10-word Word Scramble run, a single Sudoku puzzle, one Solitaire deal or one quiz round is one run. Hints are a budget of **3 for that run**, never refilled between questions, rounds or items. An undo or reload never refunds hints.

- **Timed Run is for discrete items** (a question, round, word or guess). Easy allows 90 seconds per item, Medium 60 and Hard 30. When the clock reaches zero the item is **nil**, points already earned on it stay, the next item is dealt, and each difficulty is its own score board.

- **Scoring is 1 point per item.** A single-answer item is worth 1 point; a multi-answer item splits that point evenly (two answers = 0.5 each), so every run is scored out of its item count. Word Tiles is the reference implementation: score out of 30.

- **Continuous, real-time and hidden-information games do not get a per-item 30-second clock or automatic hints.** A timer there would fight the game itself (a chess move, a Tetris drop, a poker hand, a 2048 board). Those rows are marked N/A below and keep their existing real-time or optional count-up clocks. Legal-move markers in Othello are an accessibility toggle, not a hint budget.

- **Hint button states are consistent:** `Hint (3)` → `Hint (0)`, disabled at zero, with the count and run scope stated in its accessible label. Spent hints stay spent across reload, new round, undo and mode switch (a new run starts fresh).

## Summary

- **Total live games audited:** 107 (24 Word & typing, 20 Puzzle, 28 Board & card, 16 Arcade & action, 11 Racing & sports, 8 Strategy & trivia).

- **Batch 0 — Timed Run live:** 1 game (Word Tiles).

- **Batch 1 — 3-hint budgets done:** 9 games (Letter Box, Word Connect, Word Ladder, Sudoku and Tangram were already capped; Strands, Mahjong Solitaire, TriPeaks Solitaire and Pyramid Solitaire were capped in 2.0.0).

- **Batch 2 — round-based Timed Run next:** 7 games (Word Scramble, Word Hunt, Anagrams, Hangman, Globe Guess, Flag Quiz, Capital Quiz). Word Scramble's hint budget is already converted from per-word to 3 per run.

- **Batch 4 — add 3 hints to puzzle/word/solitaire/arcade puzzles:** 33 games.

- **Batch 5 — add 3 move hints to turn-based board/AI games:** 21 games.

- **N/A — skill, real-time, random, hidden-info or assist-toggle games where a hint budget does not apply:** 36 games (35 skill/random games plus Othello's separate legal-move toggle).

**3-hint budget now live on 11 games:** Word Tiles, Word Scramble, Strands, Mahjong Solitaire, TriPeaks Solitaire, Pyramid Solitaire, Letter Box, Word Connect, Word Ladder, Sudoku and Tangram. **60 games still have a concrete hint gap:** 6 round-run games missing hints (Word Scramble already has its 3-per-run budget), 33 puzzle/word/solitaire games and 21 turn-based board/AI games.

## Batch order


1. **Batch 0 (shipped in 2.0.0):** shared `assets/js/timed-run.js`, `assets/css/timed-run.css`, and Word Tiles as the reference game: 90/60/30 round modes, nil-on-timeout, 0.5/1 point scoring, 3 hints per 30-round run, per-difficulty bests and leaderboards, pause on hidden tab and reload resume.

2. **Batch 2:** apply the same engine to question/word-round games: Word Scramble, Word Hunt, Anagrams, Globe Guess, Flag Quiz, Capital Quiz; Hangman needs a round format decision first (one word is one run, so its 3 hints apply per word).

3. **Batch 3 (done where hints already existed in 2.0.0):** Strands, Mahjong Solitaire, TriPeaks Solitaire and Pyramid Solitaire are capped at 3; Word Scramble is 3 per run; Othello's toggle stays separate. Next come Batch 4 and Batch 5, group by group, each with its own tests.

4. Before any batch ships, update that game's how-to/FAQ and its test module; add leaderboard variants where modes create separate boards.


## All 107 games

### Word & typing (24)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **Letter Box** (`letter-box`) | 3 / box | Keep 3 per box; optional 90/60/30 per-box timer | Hints ok |
| **Word Tiles** (`word-tiles`) | 3 / run | Shipped: 90/60/30 per round, 3 hints per run, fractional scoring | Live |
| **Daily Word** (`wordle`) | None | Add 3 letter-reveal hints per daily; no per-round clock | Hints |
| **Quordle** (`quordle`) | None | Add 3 letter-reveal hints per daily | Hints |
| **Waffle** (`waffle`) | None | Add 3 swap hints per daily | Hints |
| **Word Connect** (`word-connect`) | 3 / level | Keep 3 per level; optional per-level timer | Hints ok |
| **Word Hunt** (`word-hunt`) | None | Timed Run: 90/60/30 per round, 3 hints per run | Next |
| **Spelling Bee** (`spelling-bee`) | None | Add 3 hints per hive (for example, reveal a word's opening) | Hints |
| **Connections** (`connections`) | None | Add 3 hints per puzzle (category nudge or one group) | Hints |
| **Strands** (`strands`) | 3 / puzzle (capped) | Done: capped at 3, still charged by bonus words; optional daily timer later | Hints ok |
| **Mini Crossword** (`mini-crossword`) | None | Add 3 letter reveals per puzzle | Hints |
| **Crossword** (`crossword`) | None | Add 3 letter reveals per puzzle | Hints |
| **Globe Guess** (`globe-guess`) | None | Add 3 hints + optional per-guess timer | Next |
| **Hangman** (`hangman`) | None | Add 3 letter-reveal hints per word + optional 90/60/30 round | Next |
| **Anagrams** (`anagrams`) | None | Timed Run: 90/60/30 + 3 hints per run | Next |
| **Word Scramble** (`word-scramble`) | 3 / run (converted) | Add 90/60/30 per word in Timed Run; run hint budget done | Next |
| **Codenames** (`codenames`) | None | No auto-hint (clues are spoken); not a timed-run fit | N/A |
| **Word Search** (`word-search`) | None | Add 3 hints (outline one unfound word); optional puzzle timer | Hints |
| **Word Ladder** (`word-ladder`) | 3 / ladder | Keep 3 per ladder; optional 90/60/30 per ladder | Hints ok |
| **Typing Speed Test** (`typing-test`) | None | Skill test; no hints or per-round timer | N/A |
| **Alphabet Drill** (`alphabet-drill`) | None | Skill drill; no hints or per-round timer | N/A |
| **Typing Race** (`typing-race`) | None | Skill race; no hints or per-round timer | N/A |
| **Typing Shooter** (`typing-shooter`) | None | Real-time arcade; no hints | N/A |
| **Falling Words** (`falling-words`) | None | Real-time arcade; no hints | N/A |

### Puzzle (20)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **2048** (`2048`) | None | Add 3 move hints per run (suggest best swipe); no per-round clock | Hints |
| **Lights Out** (`lights-out`) | None | Add 3 hints (auto-press one solving move); optional puzzle timer | Hints |
| **15-Puzzle** (`slide-15`) | None | Add 3 hints (slide one tile toward home); optional puzzle timer | Hints |
| **Minesweeper** (`minesweeper`) | None | Add 3 hints (reveal a safe square or flag a mine) | Hints |
| **Sudoku** (`sudoku`) | 3 / puzzle | Hints done; timed 90/60/30 only if a speed mode is wanted | Hints ok |
| **Killer Sudoku** (`killer-sudoku`) | None | Add 3 cell hints per puzzle | Hints |
| **Nerdle** (`nerdle`) | None | Add 3 hints (reveal one character in place) | Hints |
| **Block Fit** (`block-fit`) | None | Add 3 placement hints per run; no per-round clock | Hints |
| **Falling Blocks** (`falling-blocks`) | None | Real-time stacking; no hints or round clock | N/A |
| **Merge Drop** (`merge-drop`) | None | Real-time physics; optional 3 column hints later | N/A |
| **Nonogram** (`nonogram`) | None | Add 3 cell hints per puzzle | Hints |
| **Flow Free** (`flow-free`) | None | Add 3 path hints per puzzle | Hints |
| **Kakuro** (`kakuro`) | None | Add 3 cell hints per puzzle | Hints |
| **Mastermind** (`mastermind`) | None | Add 3 hints per puzzle (fix one correct peg) | Hints |
| **Peg Solitaire** (`peg-solitaire`) | None | Add 3 hints (show a safe jump) | Hints |
| **Water Sort** (`water-sort`) | None | Add 3 hints (show one useful pour) | Hints |
| **Calcudoku** (`calcudoku`) | None | Add 3 cell hints per puzzle | Hints |
| **Traffic Jam** (`traffic-jam`) | None | Add 3 hints (move one car toward the exit) | Hints |
| **Loop Logic** (`loop-logic`) | None | Add 3 hints (draw one correct edge) | Hints |
| **Tangram** (`tangram`) | 3 / silhouette | Hints done; optional per-silhouette timer | Hints ok |

### Board & card (28)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **Wall Go** (`wall-go`) | None | Add 3 move hints per game | Board |
| **Tic-Tac-Toe** (`tic-tac-toe`) | None | Add 3 move hints per game | Board |
| **Connect Four** (`connect-four`) | None | Add 3 column hints per game | Board |
| **Othello** (`othello`) | Assist toggle | Keep legal-move markers as a separate accessibility toggle, not a 3-hint budget | N/A |
| **Checkers** (`checkers`) | None | Add 3 move hints per game | Board |
| **Dots & Boxes** (`dots-and-boxes`) | None | Add 3 edge hints per game | Board |
| **Dominoes** (`dominoes`) | None | Add 3 tile hints per game | Board |
| **Mahjong Solitaire** (`mahjong`) | 3 / board (capped) | Done: capped at 3 per board; optional timer mode later | Hints ok |
| **Battleship** (`battleship`) | None | Add 3 scan hints per game | Board |
| **Backgammon** (`backgammon`) | None | Add 3 move hints per game | Board |
| **Ludo** (`ludo`) | None | Dice race; no hints or round clock | N/A |
| **Chess** (`chess`) | None | Add 3 move hints per game (later) | Board |
| **Gomoku** (`gomoku`) | None | Add 3 move hints per game | Board |
| **Wild Cards** (`wild-cards`) | None | Add 3 playable-card hints per game | Board |
| **Golf Solitaire** (`golf-solitaire`) | None | Add 3 playable-card hints per deal | Hints |
| **Texas Hold’em** (`texas-holdem`) | None | Hidden-information poker; no solver hints | N/A |
| **Rummy** (`rummy`) | None | Add 3 play/discard hints per game | Board |
| **Solitaire** (`solitaire`) | None | Add 3 playable-move hints per deal | Hints |
| **TriPeaks Solitaire** (`tripeaks`) | 3 / deal (capped) | Done: capped at 3 per deal; optional timer mode later | Hints ok |
| **Yacht Dice** (`yacht-dice`) | None | Add 3 hold hints per game | Board |
| **Bingo** (`bingo`) | None | Random caller; no hints | N/A |
| **Pyramid Solitaire** (`pyramid`) | 3 / deal (capped) | Done: capped at 3 per deal; optional timer mode later | Hints ok |
| **FreeCell** (`freecell`) | None | Add 3 playable-move hints per deal | Hints |
| **Spider Solitaire** (`spider-solitaire`) | None | Add 3 playable-move hints per deal | Hints |
| **Blackjack** (`blackjack`) | None | Optional 3 basic-strategy hints per run | Board |
| **Video Poker** (`video-poker`) | None | Optional 3 hold hints per run | Board |
| **Hearts** (`hearts`) | None | Add 3 card hints per game (later) | Board |
| **Spades** (`spades`) | None | Add 3 card hints per game (later) | Board |

### Arcade & action (16)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **Maze Muncher** (`maze-muncher`) | None | Real-time arcade; no hints | N/A |
| **Snake** (`snake`) | None | Real-time arcade; no hints | N/A |
| **Match-3** (`match-3`) | None | Add 3 move hints per run | Hints |
| **Star Swarm** (`star-swarm`) | None | Real-time arcade; no hints | N/A |
| **Bubble Shooter** (`bubble-shooter`) | None | Real-time arcade; optional 3 aim hints later | N/A |
| **Road Hopper** (`road-hopper`) | None | Real-time arcade; no hints | N/A |
| **Breakout** (`breakout`) | None | Real-time arcade; no hints | N/A |
| **Flap Run** (`flap-run`) | None | Real-time arcade; no hints | N/A |
| **Jigsaw** (`jigsaw`) | None | Add 3 piece hints per puzzle | Hints |
| **Simon Says** (`simon-says`) | None | Add 3 sequence replays per run | Hints |
| **Memory Match** (`memory-match`) | None | Add 3 pair peeks per run | Hints |
| **Dash Runner** (`dash-runner`) | None | Real-time arcade; no hints | N/A |
| **Cave Flyer** (`cave-flyer`) | None | Real-time arcade; no hints | N/A |
| **Jump Quest** (`jump-quest`) | None | Platformer; no hints or round clock | N/A |
| **Wall Jumper** (`wall-jumper`) | None | Real-time arcade; no hints | N/A |
| **Blade Duel** (`blade-duel`) | None | Timing combat; no hints | N/A |

### Racing & sports (11)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **Highway Rush** (`highway-rush`) | None | Real-time racer; no hints | N/A |
| **Drag Race** (`drag-race`) | None | Skill racer; no hints | N/A |
| **Drift Circuit** (`drift-circuit`) | None | Skill racer; no hints | N/A |
| **Hill Racer** (`hill-racer`) | None | Physics racer; no hints | N/A |
| **Kart Sprint** (`kart-sprint`) | None | Racing game; no hints | N/A |
| **8-Ball Pool** (`8-ball-pool`) | None | Skill game; no hints | N/A |
| **Mini Golf** (`mini-golf`) | None | Skill game; no hints | N/A |
| **Basketball Shootout** (`basketball-shootout`) | None | Skill game; no hints | N/A |
| **Darts** (`darts`) | None | Skill game; no hints | N/A |
| **Air Hockey** (`air-hockey`) | None | Real-time sports; no hints | N/A |
| **Table Tennis** (`table-tennis`) | None | Real-time sports; no hints | N/A |

### Strategy & trivia (8)

| Game | Hints today | Timed Run / hint next step | Batch |
|---|---|---|---|
| **Tower Defense** (`tower-defense`) | None | Add 3 wave/tower hints per run | Hints |
| **Go 9x9** (`go-9x9`) | None | Add 3 move hints per game | Board |
| **World Conquest** (`world-conquest`) | None | Add 3 attack hints per game | Board |
| **Snakes & Ladders** (`snakes-and-ladders`) | None | Random dice race; no hints | N/A |
| **Chinese Checkers** (`chinese-checkers`) | None | Add 3 move hints per game | Board |
| **Mancala** (`mancala`) | None | Add 3 pit hints per game | Board |
| **Flag Quiz** (`flag-quiz`) | None | Timed Run: 90/60/30 per question, 3 hints per run | Next |
| **Capital Quiz** (`capital-quiz`) | None | Timed Run: 90/60/30 per question, 3 hints per run | Next |

## Known constraints

- **Word Tiles** previously stored a completed-run best under `word-tiles:best` as a round count; 2.0.0 replaces that with per-difficulty scores (`best` object) and a scoped result-best key. Old local round-count bests are ignored rather than misread as scores. One legacy global row existed (handle `1uprish`, 30 of 30, label "Rounds cleared", empty variant); it was moved to its own `Classic` variant in D1 so the old score is preserved without polluting the Easy, Medium or Hard boards.

- **Leaderboards** for Word Tiles use `variant = Easy | Medium | Hard` and metric `Score` (higher is better, fractional values allowed). Global rows store only the best score per player and variant.

- **Hints on single-puzzle games** are per puzzle (3 per puzzle) because the puzzle is the whole run. On multi-item runs the same budget must span the entire run, as Word Tiles does.

- **Genuinely all-107 timed** is not a per-item timer: arcade and racing games are already real-time, and board games would need either optional overall clocks or no clock. The audit records that boundary instead of forcing a clock that breaks play.

