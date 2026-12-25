// Per-game test module for Connect Four. Runs inside the WIP harness.
// The computer is deterministic (depth-6 alpha-beta on Hard, seeded picks on Easy/Medium)
// and replies instantly under prefers-reduced-motion, so crafted positions have exact answers.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:connect-four:';
  const ROOT = '[data-game="connect-four"]';
  const col = (c) => `${ROOT} .c4-col[data-col="${c}"]`;

  // colsArr: seven strings, one per column, listed bottom-up ("R" = Red, "Y" = Yellow).
  const fromCols = (colsArr) => {
    const b = new Array(42).fill(0);
    colsArr.forEach((s, c) => [...s].forEach((ch, k) => { b[(5 - k) * 7 + c] = ch === 'R' ? 1 : ch === 'Y' ? 2 : 0; }));
    return b;
  };
  const read = () => page.evaluate((key) => ({
    state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
    scores: JSON.parse(localStorage.getItem(key + 'scores') || 'null'),
  }), KEY);
  const view = () => page.evaluate((root) => {
    const pieces = [...document.querySelectorAll(root + ' .c4-piece')].map((p) => ({
      r: Math.round(parseFloat(p.style.getPropertyValue('--r'))),
      c: Math.round(parseFloat(p.style.getPropertyValue('--c'))),
      p: p.classList.contains('is-r') ? 1 : 2,
      win: p.classList.contains('is-win'),
    }));
    const board = new Array(42).fill(0);
    pieces.forEach((x) => { board[x.r * 7 + x.c] = x.p; });
    return {
      board,
      count: pieces.length,
      wins: pieces.filter((x) => x.win).map((x) => x.r * 7 + x.c).sort((a, b) => a - b),
      cellsWin: document.querySelectorAll(root + ' .c4-cell.is-win').length,
      status: document.querySelector(root + ' [data-status]').textContent,
      overlay: !!document.querySelector(root + ' .result'),
      kicker: document.querySelector(root + ' .result__kicker')?.textContent || '',
      title: document.querySelector(root + ' .result__title')?.textContent || '',
      stats: [...document.querySelectorAll(root + ' .hud .stat__v')].map((n) => n.textContent),
      labels: [...document.querySelectorAll(root + ' .hud .stat .t-label')].map((n) => n.textContent),
      cols: [...document.querySelectorAll(root + ' .c4-col')].map((b) => ({ dis: b.getAttribute('aria-disabled'), gr: b.style.getPropertyValue('--gr'), label: b.getAttribute('aria-label') })),
      turn: document.querySelector(root + ' [data-board]').getAttribute('data-turn'),
    };
  }, ROOT);
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(40);
  };
  const craft = async (state, scores) => {
    await page.evaluate(({ key, state, scores }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores) localStorage.setItem(key + 'scores', JSON.stringify(scores));
    }, { key: KEY, state, scores });
    await reload();
  };
  const blockBoard = fromCols(['YR', 'R', 'R', 'R', '', '', 'YY']); // Red threatens col 4, Yellow to move
  const winBoard = fromCols(['RR', 'Y', 'Y', 'Y', '', 'RR', '']);   // Yellow wins by playing col 4
  const drawBoard = fromCols(['RYRYR', 'RYRYRY', 'YRYRYR', 'YRYRYR', 'RYRYRY', 'RYRYRY', 'YRYRYR']); // 41 discs, col 0 empty on top
  const score0 = { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } };

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'scores'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="connect-four"] renders once');
  ok((await page.locator(`${ROOT} .c4-cell`).count()) === 42 && (await page.locator(`${ROOT} .c4-col`).count()) === 7, '7x6 grid and 7 column controls render');
  let v = await view();
  ok(v.count === 0 && !v.overlay, 'grid starts empty with no overlay');
  ok(v.status === 'Your turn. Drop a red disc.' && v.turn === '1', `status invites Red to drop (${v.status})`);
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.stats.join('|') === '0|0|0', 'default HUD is Wins/Draws/Losses at 0/0/0');
  ok(v.cols.every((c) => c.dis === 'false' && c.gr === '5'), 'fresh columns are enabled with the ghost on the bottom row');
  ok((await page.locator(`${ROOT} [data-mode="cpu"]`).getAttribute('aria-pressed')) === 'true'
    && (await page.locator(`${ROOT} [data-level="medium"]`).getAttribute('aria-pressed')) === 'true', 'defaults are vs Computer / Medium');

  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .c4-board').getBoundingClientRect();
    const c = document.querySelector(root + ' .c4-col').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: Math.round(b.width), bh: Math.round(b.height), cw: Math.round(c.width) };
  }, ROOT);
  let f = await fold();
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bw >= 400 && Math.abs(f.bw / f.bh - 7 / 6) < 0.03, `board keeps the 7:6 ratio at a generous size (${f.bw}x${f.bh})`);
  await shot('initial');

  /* ---------- 2. 2 Players: gravity, ghost, win, highlight, overlay ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.labels.join('|') === 'Red wins|Draws|Yellow wins', '2 Players relabels the tally to Red wins/Draws/Yellow wins');
  ok((await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === true, 'levels disabled in 2 Players');
  ok(v.status === 'Red to play. Pick a column.', `2 Players starts with Red (${v.status})`);
  ok((await page.locator(`${ROOT} .c4-cell`).count()) === 42, 'grid intact');

  // hover ghost on column 3 before any move
  await page.hover(col(3));
  await page.waitForTimeout(170);
  const ghost = await page.evaluate((sel) => {
    const g = document.querySelector(sel + ' .c4-ghost');
    return { op: parseFloat(getComputedStyle(g).opacity), gr: g.parentElement.style.getPropertyValue('--gr') };
  }, col(3));
  ok(ghost.op > 0.35 && ghost.gr === '5', `hovering a column shows the ghost disc in its landing row (opacity ${ghost.op}, row ${ghost.gr})`);
  await page.mouse.move(2, 2);

  await page.click(col(0)); // Red -> (5,0) = 35
  v = await view();
  ok(v.board[35] === 1 && v.count === 1 && v.status === 'Yellow to play. Pick a column.', 'Red drops to the bottom of column 1');
  await page.keyboard.press('1'); // Yellow -> (4,0) = 28
  v = await view();
  ok(v.board[28] === 2 && v.board[35] === 1 && v.count === 2, `second disc in a column stacks above the first (${v.board[35]}, ${v.board[28]})`);
  ok(v.cols[0].gr === '3' && v.cols[0].label === 'Drop in column 1', 'ghost row updates for the next drop in that column');
  await page.click(col(1)); // Red -> 36
  await page.keyboard.press('2'); // Yellow -> 29
  await page.click(col(2)); // Red -> 37
  await page.keyboard.press('3'); // Yellow -> 30
  v = await view();
  ok(v.board[36] === 1 && v.board[29] === 2 && v.board[37] === 1 && v.board[30] === 2 && v.count === 6, 'clicks and number keys alternate Red/Yellow');
  f = await fold();
  ok(f.bottom <= 800, `1280x800: 2 Players HUD and board still fit above the fold (bottom ${f.bottom})`);
  await page.waitForTimeout(120);
  await shot('mid');
  await page.click(col(3)); // Red -> 38 wins bottom row 35-38
  v = await view();
  ok(v.board[38] === 1 && v.wins.join(',') === '35,36,37,38', `Red connects four on the bottom row (${v.wins.join(',')})`);
  ok(v.cellsWin === 4 && v.overlay && v.kicker === 'Red wins' && v.title === 'Red connects four.', 'winning discs and cells are highlighted and the overlay names Red');
  ok(v.status === 'Red wins, four in a row horizontally.', `status describes the line (${v.status})`);
  ok(v.stats.join('|') === '1|0|0' && (await read()).scores.pvp.w === 1, 'Red win is counted and saved for 2 Players');
  ok(v.cols.every((c) => c.dis === 'true'), 'columns are disabled after the win');
  await page.locator(col(4)).dispatchEvent('click');
  ok((await view()).board[39] === 0, 'dropping after the win does nothing');
  await page.waitForTimeout(140);
  await shot('win');

  await page.click(`${ROOT} .result .btn--secondary`); // View board
  v = await view();
  ok(!v.overlay && v.wins.length === 4, 'View board closes the overlay and keeps the winning four highlighted');

  await page.click(`${ROOT} [data-new]`);
  v = await view();
  ok(v.count === 0 && v.wins.length === 0 && !v.overlay && v.stats.join('|') === '1|0|0', 'New round clears the grid and keeps the scoreboard');
  ok(v.status === 'Red to play. Pick a column.' && v.cols.every((c) => c.dis === 'false' && c.gr === '5'), 'New round resets status and column state');

  /* ---------- 3. keyboard focus, full column, draw ---------- */
  await page.locator(col(0)).focus();
  await page.keyboard.press('ArrowRight');
  let active = await page.evaluate(() => document.activeElement.getAttribute('data-col'));
  ok(active === '1', 'ArrowRight moves focus to the next column button');
  await page.keyboard.press('ArrowRight');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-col'));
  ok(active === '2', 'ArrowRight again moves to column 3');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter'); // Red in col 1 -> 36
  v = await view();
  ok(v.board[36] === 1, 'Enter drops a disc in the focused column');
  await page.keyboard.press('End');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-col'));
  ok(active === '6', 'End jumps focus to the last column');
  await page.keyboard.press('Enter'); // Yellow in col 6 -> 41
  v = await view();
  ok(v.board[41] === 2 && v.status === 'Red to play. Pick a column.', 'second player drops by keyboard from the roving focus');

  // full column rejects input
  await craft({ mode: 'pvp', level: 'medium', board: fromCols(['RYRYRY', '', '', '', '', '', '']), turn: 1 }, { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 1, d: 0, l: 0 } });
  v = await view();
  ok(v.cols[0].dis === 'true' && v.cols[0].label === 'Column 1 is full' && v.cols[1].dis === 'false', 'a full column is marked disabled');
  await page.keyboard.press('1');
  await page.click(col(0), { force: true });
  v = await view();
  ok(v.board[0] === 2 && v.count === 6 && !v.overlay, 'full column ignores both the key and the click');
  await page.click(col(1));
  v = await view();
  ok(v.board[36] === 1 && v.count === 7, 'other columns still accept discs');

  // 41-disc draw board: Yellow's last drop fills the grid with no four
  await craft({ mode: 'pvp', level: 'medium', board: drawBoard, turn: 2 }, { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 1, d: 0, l: 0 } });
  v = await view();
  ok(v.count === 41 && !v.overlay && v.status === 'Yellow to play. Pick a column.' && v.cols[0].gr === '0', '41-disc board restores; the only gap is the top of column 1');
  await page.keyboard.press('1');
  v = await view();
  ok(v.count === 42 && v.overlay && v.kicker === 'Draw' && v.title === 'Grid full.', 'filling the grid with no four ends in a draw');
  ok(v.wins.length === 0 && v.status === 'Draw. The grid is full and nobody connected four.', 'draw status is announced');
  ok(v.stats.join('|') === '1|1|0' && (await read()).scores.pvp.d === 1, 'draw is added to the 2 Players tally');
  await page.waitForTimeout(140);
  await shot('draw');

  await page.click(`${ROOT} .result .btn--primary`); // New round from overlay
  v = await view();
  ok(v.count === 0 && !v.overlay, 'overlay New round clears the grid');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-col'));
  ok(active === '0', 'focus moves to the first column after overlay New round');
  await page.click(`${ROOT} [data-reset]`);
  v = await view();
  ok(v.stats.join('|') === '0|0|0' && (await read()).scores.pvp.w === 0 && (await read()).scores.pvp.d === 0, 'Reset scores clears the 2 Players tally');

  /* ---------- 4. crafted vs Computer positions ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.click(`${ROOT} [data-level="hard"]`);
  ok((await page.locator(`${ROOT} [data-level="hard"]`).getAttribute('aria-pressed')) === 'true'
    && (await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === false, 'vs Computer re-enables levels and selects Hard');

  await craft({ mode: 'cpu', level: 'hard', board: blockBoard, turn: 2 }, { ...score0 });
  v = await view();
  ok(v.board[39] === 2 && v.count === 8 && !v.overlay, 'Hard blocks the open three at column 5');
  ok(v.status === 'Your turn. Drop a red disc.' && v.cols.every((c) => c.dis === 'false'), 'turn returns to the human after the block');

  await craft({ mode: 'cpu', level: 'hard', board: winBoard, turn: 2 });
  v = await view();
  ok(v.board[39] === 2 && v.wins.join(',') === '36,37,38,39' && v.overlay && v.kicker === 'Computer wins', 'Hard takes the winning column');
  ok(v.title === 'Yellow connects four.' && v.status === 'Computer wins. Yellow lines up four horizontally.', 'AI win overlay and status are accurate');
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.stats.join('|') === '0|0|1' && (await read()).scores.cpu.l === 1, 'Losses counts the AI win and saves it');

  await craft({ mode: 'cpu', level: 'hard', board: drawBoard, turn: 2 }, { cpu: { w: 1, d: 0, l: 1 }, pvp: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.count === 42 && v.overlay && v.kicker === 'Draw' && v.stats.join('|') === '1|1|1', 'Hard plays the last slot and draws a full grid');
  await reload();
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && (await read()).scores.cpu.d === 1 && v.stats.join('|') === '1|1|1', 'restored draw does not double-count the tally');
  await page.click(`${ROOT} .result .btn--secondary`); // View board

  // Hard as Yellow with an empty board prefers the centre column
  await craft({ mode: 'cpu', level: 'hard', board: new Array(42).fill(0), turn: 2 }, { ...score0 });
  v = await view();
  ok(v.board[38] === 2 && v.count === 1, 'Hard takes the centre column when Yellow moves first');

  // Medium: takes the win and blocks the threat
  await craft({ mode: 'cpu', level: 'medium', board: winBoard, turn: 2 });
  v = await view();
  ok(v.board[39] === 2 && v.overlay && v.kicker === 'Computer wins', 'Medium takes an immediate win');
  await craft({ mode: 'cpu', level: 'medium', board: blockBoard, turn: 2 }, { ...score0 });
  v = await view();
  ok(v.board[39] === 2 && !v.overlay, 'Medium blocks an immediate threat');

  // Easy: seeded random misses the block, Red punishes at col 4
  await craft({ mode: 'cpu', level: 'easy', board: blockBoard, turn: 2 }, { ...score0 });
  v = await view();
  ok(v.board[31] === 2 && v.board[39] === 0 && !v.overlay, `Easy picks at random (column 4) and misses the block (${v.count} discs)`);
  ok(v.status === 'Your turn. Drop a red disc.', 'turn passes back after the Easy reply');
  await page.click(col(4));
  v = await view();
  ok(v.board[39] === 1 && v.wins.join(',') === '36,37,38,39' && v.overlay && v.kicker === 'You win' && v.title === 'Red connects four.', 'punishing the miss wins with a bottom-row four');
  ok(v.status === 'You win. Red lines up four horizontally.' && v.stats.join('|') === '1|0|0', 'human win overlay, status and tally are correct');
  await shot('result');

  /* ---------- 5. live timing vs Hard ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.click(`${ROOT} .result .btn--primary`); // New round from overlay
  await page.click(`${ROOT} [data-level="hard"]`);
  ok((await page.locator(`${ROOT} [data-level="hard"]`).getAttribute('aria-pressed')) === 'true', 'Hard re-selected for the live round');
  await page.click(col(3));
  v = await view();
  ok(v.count === 1 && v.board[38] === 1 && v.status === 'Computer thinking\u2026', 'computer turn shows thinking status');
  ok(v.cols.every((c) => c.dis === 'true'), 'columns are locked while the computer thinks');
  await page.click(col(0), { force: true });
  ok((await view()).count === 1, 'clicks during the computer turn are ignored');
  await page.waitForFunction((sel) => document.querySelectorAll(sel + ' .c4-piece').length === 2, ROOT, { timeout: 2500 });
  v = await view();
  ok(v.board[31] === 2 && v.board[38] === 1 && v.status === 'Your turn. Drop a red disc.', `Hard answers in the same column after a delay (${v.board[31]})`);
  ok(v.cols.every((c) => c.dis === 'true'), 'columns stay locked while the reply disc is still dropping');
  await page.waitForFunction((sel) => document.querySelector(sel + ' .c4-col').getAttribute('aria-disabled') === 'false', ROOT, { timeout: 1500 });
  ok((await view()).cols.every((c) => c.dis === 'false'), 'columns unlock when the drop settles');

  /* ---------- 6. dark mode mid-game + mobile ---------- */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('[data-theme-toggle]');
  const darkBoard = fromCols(['R', 'Y', 'Y', 'YR', 'R', '', '']);
  await craft({ mode: 'cpu', level: 'hard', board: darkBoard, turn: 1 }, { cpu: { w: 2, d: 1, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  v = await view();
  ok(v.count === 6 && !v.overlay && v.status === 'Your turn. Drop a red disc.', 'mid-game position restores from saved state');
  await shot('dark');

  await page.click('[data-theme-toggle]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 44, `mobile column targets are wide enough (${f.cw}px wide, ${Math.round(f.bh / 6)}px tall)`);
  const barH = await page.evaluate((root) => Math.round(document.querySelector(root + ' .c4-bar').getBoundingClientRect().height), ROOT);
  ok(barH <= 46, `mobile mode and level controls stay on one row (bar ${barH}px tall)`);
  await page.click(col(4)); // Red -> (4,4) = 32; Hard replies at col 1 -> (4,1) = 29
  v = await view();
  ok(v.count === 8 && v.board[32] === 1 && v.board[29] === 2 && v.board[39] === 1 && !v.overlay, `mobile tap drops Red and Hard answers at column 2 (${v.count} discs)`);
  await page.waitForTimeout(150);
  await shot('mobile');
}
