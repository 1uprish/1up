// Per-game test module for Othello. Runs inside the WIP harness.
// All AI levels are deterministic (Hard = alpha-beta depth 5 + exact endgame, Medium = weighted
// greedy with a seeded nudge, Easy = seeded random) and reply instantly under reduced motion,
// so every crafted position has one exact expected board.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:othello:';
  const ROOT = '[data-game="othello"]';
  const cell = (i) => `${ROOT} .ot-cell[data-i="${i}"]`;
  const from64 = (s) => [...s].map(Number);
  const zeros = () => new Array(64).fill(0);
  const zeroScores = () => ({ cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });

  const read = () => page.evaluate((key) => ({
    state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
    scores: JSON.parse(localStorage.getItem(key + 'scores') || 'null'),
    hints: JSON.parse(localStorage.getItem(key + 'hints') || 'null'),
  }), KEY);
  const view = () => page.evaluate((root) => {
    const cells = [...document.querySelectorAll(root + ' .ot-cell')];
    const board = cells.map((c) => (c.querySelector('.ot-disc--b') ? 1 : c.querySelector('.ot-disc--w') ? 2 : 0));
    const legalEls = cells.filter((c) => c.classList.contains('is-legal'));
    return {
      board,
      legal: cells.map((c, i) => (c.classList.contains('is-legal') ? i : -1)).filter((i) => i >= 0),
      open: cells.map((c, i) => (c.getAttribute('aria-disabled') === 'false' ? i : -1)).filter((i) => i >= 0),
      labels: cells.map((c) => c.getAttribute('aria-label')),
      last: cells.findIndex((c) => c.querySelector('.ot-disc.is-last')),
      status: document.querySelector(root + ' [data-status]').textContent,
      overlay: !!document.querySelector(root + ' .result'),
      kicker: document.querySelector(root + ' .result__kicker')?.textContent || '',
      title: document.querySelector(root + ' .result__title')?.textContent || '',
      body: document.querySelector(root + ' .result__text')?.textContent || '',
      stats: [...document.querySelectorAll(root + ' .hud .stat__v')].map((n) => n.textContent),
      resStats: [...document.querySelectorAll(root + ' .result__stat')].map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent]),
      hintsPressed: document.querySelector(root + ' [data-hints]').getAttribute('aria-pressed'),
      nohints: document.querySelector(root).classList.contains('ot-nohints'),
      turn: document.querySelector(root + ' [data-board]').getAttribute('data-turn'),
      dotOpacity: legalEls.length ? parseFloat(getComputedStyle(legalEls[0], '::after').opacity) : 0,
      discs: document.querySelectorAll(root + ' .ot-disc').length,
    };
  }, ROOT);
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => typeof window.__otIdle !== 'function' || window.__otIdle(), null, { timeout: 8000 });
    await page.waitForTimeout(40);
  };
  const craft = async (state, scores, hints) => {
    await page.evaluate(({ key, state, scores, hints }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores) localStorage.setItem(key + 'scores', JSON.stringify(scores));
      if (hints !== undefined) localStorage.setItem(key + 'hints', JSON.stringify(hints));
    }, { key: KEY, state, scores, hints });
    await reload();
  };
  const initBoard = () => { const b = zeros(); b[35] = 1; b[28] = 1; b[27] = 2; b[36] = 2; return b; };

  const INIT64 = initBoard().join('');
  const CORNER = '0221000000000000000000000000000000000000000001000000200010000000'; // black to move: legal a1, d8
  const CORNER_SWAP = '0112000000000000000000000000000000000000000002000000100020000000'; // white to move: legal a1, d8
  const CORNER_END = '1111000000000000000000000000000000000020000002000000200010000000'; // B a1, W g5 -> 5-3, nobody can move
  const CORNER_SWAP_END = '2222000000000000000000000000000000000000000002000000100020000000'; // W a1 -> black 1, white 6
  const AFTER_C4_C3 = '0000000000000000002000000012100000012000000000000000000000000000';
  const AFTER_C4_E3 = '0000000000000000000020000011200000012000000000000000000000000000';
  const AFTER_C4_C2_C5 = '0000000000100000001000000012100000222000000000000000000000000000';
  const EARLY_END = '2111111111111211111111101122212212121222121122221222222212222222'; // 32-31, one square empty, no moves
  const DRAW_FULL = '1111112211121222121121221212122212212122121221221111122211112222'; // 32-32, full
  const DRAW_MINUS_B = '1110112211121222121121221212122212212122121221221111122211112222'; // Black d1 -> 33-31 win
  const DRAW_MINUS_W = '1111112211121222121121021212122212212122121221221111122211112222'; // White g3 -> 31-33 loss
  const PASS_W = '2022221122222212222122112222121122222111022121112022211102222211'; // White to move has no legal move
  const PASS_B = '2221110122211111222122112111221101111221111112220011212201222222'; // Black to move has none; White runs twice
  const PASS_B_AFTER = '2221110122211111222122112211221122222221121112220021212222222222';

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'scores'); localStorage.removeItem(key + 'hints'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial position ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="othello"] renders once');
  ok((await page.locator(`${ROOT} .ot-cell`).count()) === 64, 'board has 64 squares');
  let v = await view();
  ok(v.board.join('') === INIT64, 'four discs start in the centre: Black d5/e4, White d4/e5');
  ok(v.stats.join('|') === '2|2|0–0–0' && v.discs === 4, 'HUD shows 2 Black, 2 White and a 0–0–0 record');
  ok(v.status === 'Your turn. Place a black disc.' && v.turn === '1', `Black (the human) moves first (${v.status})`);
  ok(v.legal.join(',') === '19,26,37,44', `Black's opening legal moves are d3, c4, f5, e6 (${v.legal.join(',')})`);
  ok(v.labels[19] === 'd3, legal move for Black' && v.labels[35] === 'd5, black disc' && v.labels[0] === 'a1, empty', 'square labels describe notation, colour and legality');
  ok(v.labels[36] === 'e5, white disc' && v.labels[27] === 'd4, white disc' && v.labels[28] === 'e4, black disc', 'all four opening discs are on the right squares');
  ok(v.hintsPressed === 'true' && !v.nohints && v.open.length === 4, 'hints are on by default and only legal squares are enabled');
  ok((await page.locator(`${ROOT} [data-mode="cpu"]`).getAttribute('aria-pressed')) === 'true'
    && (await page.locator(`${ROOT} [data-level="medium"]`).getAttribute('aria-pressed')) === 'true', 'defaults are vs Computer / Medium');

  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .ot-board').getBoundingClientRect();
    const c = document.querySelector(root + ' .ot-cell').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: Math.round(b.width), bh: Math.round(b.height), cw: Math.round(c.width) };
  }, ROOT);
  let f = await fold();
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bw === f.bh && f.bw >= 360, `board is square and generously sized (${f.bw}x${f.bh})`);
  ok(f.cw >= 44, `desktop squares are at least 44px (${f.cw}px)`);
  await shot('initial');

  /* ---------- 2. hints toggle ---------- */
  await page.keyboard.press('h');
  await page.waitForTimeout(150);
  v = await view();
  ok(v.hintsPressed === 'false' && v.nohints && v.dotOpacity === 0 && (await read()).hints === false, 'H hides hint dots and the setting is saved');
  ok(v.legal.join(',') === '19,26,37,44' && v.open.length === 4, 'legal squares stay playable with hints hidden');
  await reload();
  await page.waitForTimeout(150);
  v = await view();
  ok(v.nohints && v.hintsPressed === 'false' && v.dotOpacity === 0, 'hints-off preference survives a reload');
  await page.click(`${ROOT} [data-hints]`);
  await page.waitForTimeout(150);
  v = await view();
  ok(v.hintsPressed === 'true' && !v.nohints && v.dotOpacity > 0.5 && (await read()).hints === true, 'the Hints button turns dots back on');

  /* ---------- 3. 2 Players: flips, turns, keyboard ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.status === 'Black to play. Place a disc.' && v.turn === '1' && (await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === true, '2 Players starts with Black and disables levels');
  ok(v.legal.join(',') === '19,26,37,44', 'same four opening moves in 2 Players');
  await page.click(cell(0), { force: true }); // a1 is not legal
  v = await view();
  ok(v.discs === 4 && v.board[0] === 0 && !v.overlay, 'clicking a non-legal square is ignored');
  await page.click(cell(26)); // c4: flips d4
  v = await view();
  ok(v.board[26] === 1 && v.board[27] === 1 && v.board[28] === 1 && v.board[35] === 1 && v.board[36] === 2 && v.discs === 5, 'Black c4 flips d4 to Black (4 discs to 1)');
  ok(v.stats.slice(0, 2).join('|') === '4|1' && v.last === 26 && v.status === 'White to play. Place a disc.', 'counts, last-move marker and turn update after c4');
  ok(v.legal.join(',') === '18,20,34', `White's legal replies are c3, e3, c5 as in the official sample game (${v.legal.join(',')})`);
  ok(v.labels[27] === 'd4, black disc' && v.labels[18] === 'c3, legal move for White', 'labels follow the flipped colour and the new turn');

  await page.locator(cell(18)).focus();
  await page.keyboard.press('ArrowRight');
  let active = await page.evaluate(() => document.activeElement.getAttribute('data-i'));
  ok(active === '19', 'ArrowRight moves focus to the next square');
  await page.keyboard.press('ArrowDown');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-i'));
  ok(active === '27', 'ArrowDown moves focus one row down');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-i'));
  ok(active === '18', 'ArrowUp and ArrowLeft return to c3');
  await page.keyboard.press('Enter'); // White c3 flips d4 back
  v = await view();
  ok(v.board[18] === 2 && v.board[27] === 2 && v.board[26] === 1 && v.last === 18, 'Enter places White at c3 and flips d4 back');
  ok(v.stats.slice(0, 2).join('|') === '3|3' && v.status === 'Black to play. Place a disc.', 'discs are level at 3-3 and Black is to move');
  await page.waitForTimeout(200);
  await shot('mid');

  /* ---------- 4. early end with an empty square (crafted) ---------- */
  await craft({ mode: 'pvp', level: 'medium', board: from64(EARLY_END), turn: 1 }, zeroScores());
  v = await view();
  ok(v.board.filter((x) => x === 0).length === 1 && v.overlay && v.kicker === 'Black wins', 'a round ends when neither side can move, even with a square empty');
  ok(v.title === 'Black takes the board.' && v.body === 'Black finishes with 32 discs to 31.' && v.status === 'Black wins, 32 discs to 31.', `early-end overlay and status are accurate (${v.status})`);
  ok(v.resStats.map((r) => r.join(':')).join('|') === 'Black discs:32|White discs:31|Record:0W · 0D · 0L' && (await read()).scores.pvp.w === 0, 'restored finished round shows the count without changing the record');
  await page.waitForTimeout(120);
  await shot('win');
  await page.click(`${ROOT} .result .btn--secondary`); // View board
  v = await view();
  ok(!v.overlay && v.discs === 63, 'View board closes the overlay and shows the finished board');
  await page.click(`${ROOT} [data-new]`);
  v = await view();
  ok(v.board.join('') === INIT64 && v.discs === 4 && !v.overlay && v.status === 'Black to play. Place a disc.', 'New round resets to the four-disc centre');

  /* ---------- 5. live win vs Hard from a crafted corner position ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.click(`${ROOT} [data-level="hard"]`);
  ok((await page.locator(`${ROOT} [data-level="hard"]`).getAttribute('aria-pressed')) === 'true'
    && (await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === false, 'vs Computer re-enables levels and selects Hard');
  await craft({ mode: 'cpu', level: 'hard', board: from64(CORNER), turn: 1 }, zeroScores());
  v = await view();
  ok(v.legal.join(',') === '0,59' && v.stats.slice(0, 2).join('|') === '3|3', 'crafted position offers Black the a1 and d8 corners');
  await page.click(cell(0)); // Black a1 flips b1,c1; Hard answers g5 flips f6 and the round ends 5-3
  v = await view();
  ok(v.board.join('') === CORNER_END && v.discs === 8, 'a1 flips two discs; Hard replies g5 and flips f6');
  ok(v.stats.join('|') === '5|3|1–0–0' && v.overlay && v.kicker === 'You win' && v.title === 'Black takes the board.', 'the round ends 5-3 with a You win overlay and 1–0–0 record');
  ok(v.body === 'You finish with 5 discs to 3.' && v.status === 'You win, 5 discs to 3.', `win overlay text and status are accurate (${v.status})`);
  ok(v.resStats.map((r) => r.join(':')).join('|') === 'Your discs:5|Computer discs:3|Record:1W · 0D · 0L' && (await read()).scores.cpu.w === 1, 'win is counted once and saved');
  await page.waitForTimeout(140);
  await shot('result');
  await page.click(`${ROOT} .result .btn--secondary`);
  await reload();
  v = await view();
  ok(v.overlay && v.kicker === 'You win' && v.resStats[2][1] === '1W · 0D · 0L' && (await read()).scores.cpu.w === 1, 'reloading a finished round restores the overlay without re-counting');
  await page.click(`${ROOT} .result .btn--primary`); // New round
  v = await view();
  ok(v.board.join('') === INIT64 && !v.overlay && v.status === 'Your turn. Place a black disc.', 'overlay New round returns to the opening position');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-i'));
  ok(active === '19', 'focus lands on the first legal square (d3) after overlay New round');

  /* ---------- 6. computer takes a corner / replies by level (crafted) ---------- */
  await craft({ mode: 'cpu', level: 'hard', board: from64(CORNER_SWAP), turn: 2 }, { cpu: { w: 1, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.board.join('') === CORNER_SWAP_END && v.last === 0 && v.stats.slice(0, 3).join('|') === '1|6|1–0–0', 'Hard (White) takes the a1 corner, flipping two discs');
  ok(v.legal.join(',') === '38' && v.status === 'Your turn. Place a black disc.' && !v.overlay, 'only g5 remains for Black and the game continues');
  await craft({ mode: 'cpu', level: 'medium', board: from64(CORNER_SWAP), turn: 2 }, { cpu: { w: 1, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.board.join('') === CORNER_SWAP_END && v.legal.join(',') === '38', 'Medium also takes the corner');

  // Easy after Black c4 replies e3; Medium replies c3
  await craft({ mode: 'cpu', level: 'easy', board: initBoard(), turn: 1 }, zeroScores());
  await page.click(cell(26));
  v = await view();
  ok(v.board.join('') === AFTER_C4_E3 && v.last === 20 && v.legal.join(',') === '13,21,29,37,45', `Easy (seeded) answers c4 with e3 (${v.board.join('') === AFTER_C4_E3})`);
  ok(v.stats.slice(0, 2).join('|') === '3|3' && v.status === 'Your turn. Place a black disc.', 'three discs each after Easy replies');
  await craft({ mode: 'cpu', level: 'medium', board: initBoard(), turn: 1 }, zeroScores());
  await page.click(cell(26));
  v = await view();
  ok(v.board.join('') === AFTER_C4_C3 && v.last === 18 && v.legal.join(',') === '10,19,37,44', 'Medium (seeded) answers c4 with c3');

  /* ---------- 7. live Hard reply with normal timing ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await craft({ mode: 'cpu', level: 'hard', board: initBoard(), turn: 1 }, zeroScores());
  await page.click(cell(26));
  v = await view();
  ok(v.board[26] === 1 && v.board[27] === 1 && v.status === 'Computer thinking\u2026', 'Black c4 lands at once and the status says the computer is thinking');
  ok(v.legal.length === 0 && v.open.length === 0, 'hints and input are hidden during the computer turn');
  await page.click(cell(19), { force: true });
  ok((await view()).board[19] === 0, 'clicks on the board during the computer turn are ignored');
  await page.waitForFunction((sel) => document.querySelectorAll(sel + ' .ot-disc').length === 6, ROOT, { timeout: 3500 });
  await page.waitForFunction((sel) => document.querySelectorAll(sel + ' .ot-cell[aria-disabled="false"]').length === 4, ROOT, { timeout: 2000 });
  v = await view();
  ok(v.board.join('') === AFTER_C4_C3 && v.legal.join(',') === '10,19,37,44', 'Hard replies c3 after a think, then the board unlocks');

  /* ---------- 8. passes ---------- */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft({ mode: 'cpu', level: 'hard', board: from64(PASS_W), turn: 2 }, { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.board.join('') === PASS_W && v.status === 'White has no legal move and passes. Your turn.', `White (computer) has no move and is forced to pass (${v.status})`);
  ok(v.legal.join(',') === '1,40,49,56' && v.turn === '1', 'after the pass Black has four legal moves: b1, a6, b7, a8');
  await page.click(cell(1)); // Black b1 flips five discs; White still has no move
  v = await view();
  ok([1, 2, 3, 4, 5, 10].every((i) => v.board[i] === 1) && v.last === 1, 'Black b1 flips c1, d1, e1, f1 and c2');
  ok(v.stats.slice(0, 2).join('|') === '27|34' && v.status === 'White has no legal move and passes. Your turn.' && v.legal.join(',') === '40,49,56', 'White passes again and Black plays on');
  await craft({ mode: 'cpu', level: 'hard', board: from64(PASS_B), turn: 1 }, { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.board.join('') === PASS_B_AFTER && v.last === 32, 'with Black unable to move, White plays a8 then a5 in succession');
  ok(v.stats.slice(0, 2).join('|') === '23|38' && v.legal.join(',') === '48,49' && v.status === 'Your turn. Place a black disc.' && !v.overlay, 'the pass chain ends with Black to move at a7 or b7');
  await craft({ mode: 'pvp', level: 'medium', board: from64(PASS_W), turn: 2 }, zeroScores());
  v = await view();
  ok(v.status === 'White has no legal move and passes. Black plays again.' && v.turn === '1' && v.legal.join(',') === '1,40,49,56', 'in 2 Players a forced pass hands the turn straight back');
  await page.click(cell(1));
  v = await view();
  ok(v.status === 'White has no legal move and passes. Black plays again.' && v.legal.join(',') === '40,49,56', 'a second forced pass is announced again');

  /* ---------- 9. computer win, draw overlay, record reset ---------- */
  await craft({ mode: 'cpu', level: 'hard', board: from64(DRAW_MINUS_W), turn: 2 }, { cpu: { w: 1, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.stats.slice(0, 2).join('|') === '31|33' && v.overlay && v.kicker === 'Computer wins' && v.title === 'White takes the board.', 'Hard fills the last square at g3 and wins 33-31');
  ok(v.body === 'The computer finishes with 33 discs to 31.' && v.status === 'Computer wins, 33 discs to 31.', 'loss overlay and status text are accurate');
  ok(v.resStats[2][1] === '1W · 0D · 1L' && (await read()).scores.cpu.l === 1 && (await read()).scores.cpu.w === 1, 'the loss is counted once in the record');
  await page.click(`${ROOT} .result .btn--secondary`);
  await craft({ mode: 'cpu', level: 'hard', board: from64(DRAW_FULL), turn: 1 }, { cpu: { w: 1, d: 0, l: 1 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.stats.slice(0, 2).join('|') === '32|32' && v.overlay && v.kicker === 'Draw' && v.title === 'Level on discs.', 'a 32-32 board is a draw');
  ok(v.body === 'Both colours finish with 32 discs.' && v.status === 'Draw, 32 discs each.' && (await read()).scores.cpu.d === 0, 'draw overlay is accurate and a restored terminal state is not re-counted');
  await page.click(`${ROOT} .result .btn--secondary`); // View board so the HUD is reachable
  await page.click(`${ROOT} [data-reset]`);
  v = await view();
  ok(v.stats[2] === '0–0–0' && (await read()).scores.cpu.w === 0 && (await read()).scores.cpu.d === 0 && (await read()).scores.cpu.l === 0, 'Reset record clears the vs Computer record');

  /* ---------- 10. dark mode ---------- */
  await page.click('[data-theme-toggle]');
  await craft({ mode: 'cpu', level: 'hard', board: from64(AFTER_C4_C3), turn: 1 }, { cpu: { w: 2, d: 1, l: 1 }, pvp: { w: 0, d: 0, l: 0 } });
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  v = await view();
  ok(v.board.join('') === AFTER_C4_C3 && v.discs === 6 && !v.overlay && v.legal.join(',') === '10,19,37,44', 'mid-game position restores from saved state');
  ok(v.stats.join('|') === '3|3|2–1–1', 'HUD shows live disc counts and the saved record');
  await shot('dark');
  await page.click('[data-theme-toggle]');

  /* ---------- 11. mobile 390x844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 38 && f.bw === f.bh, `mobile squares are usable on an 8x8 board (${f.cw}px each, board ${f.bw}px)`);
  const segH = await page.evaluate((root) => Math.round(document.querySelector(root + ' .ot-seg__b').getBoundingClientRect().height), ROOT);
  ok(segH >= 36, `mode and level buttons meet the 36px target (${segH}px)`);
  await page.click(cell(10)); // Black c2 flips c3; Hard answers c5 flips d5
  await page.waitForFunction(() => window.__otIdle && window.__otIdle(), null, { timeout: 8000 });
  await page.waitForTimeout(40);
  v = await view();
  ok(v.board.join('') === AFTER_C4_C2_C5 && v.stats.slice(0, 2).join('|') === '4|4', 'mobile tap flips c3 and Hard answers c5 at d5');
  ok(v.legal.join(',') === '42,44,45' && v.status === 'Your turn. Place a black disc.' && v.last === 34, `after the reply Black can play c6, e6 or f6 (${v.legal.join(',')})`);
  await page.waitForTimeout(150);
  await shot('mobile');
}
