// Per-game test module for Tic-Tac-Toe. Runs inside the WIP harness.
// The AI is deterministic (minimax on Hard; seeded picks on Easy/Medium) and runs instantly
// under prefers-reduced-motion, so every crafted position has one exact expected answer.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:tic-tac-toe:';
  const ROOT = '[data-game="tic-tac-toe"]';
  const cell = (i) => `${ROOT} .ttt-cell[data-cell="${i}"]`;
  const resultTitle = () => page.locator(`${ROOT} .result__title`);
  const read = () =>
    page.evaluate((key) => ({
      state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
      scores: JSON.parse(localStorage.getItem(key + 'scores') || 'null'),
      lb: JSON.parse(localStorage.getItem(key + 'lb') || 'null'),
    }), KEY);
  const paint = () =>
    page.evaluate((root) => {
      const cells = [...document.querySelectorAll(root + ' .ttt-cell')];
      return {
        marks: cells.map((c) => (c.querySelector('.ttt-m--x') ? 1 : c.querySelector('.ttt-m--o') ? 2 : 0)),
        win: cells.map((c) => c.classList.contains('is-win')),
        status: document.querySelector(root + ' [data-status]').textContent,
        overlay: !!document.querySelector(root + ' .result'),
        kicker: document.querySelector(root + ' .result__kicker')?.textContent || '',
        title: document.querySelector(root + ' .result__title')?.textContent || '',
        stats: [...document.querySelectorAll(root + ' .hud .stat__v')].map((n) => n.textContent),
        labels: [...document.querySelectorAll(root + ' .hud .stat .t-label')].map((n) => n.textContent),
      };
    }, ROOT);
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(30);
  };
  const craft = async (state, scores) => {
    await page.evaluate(({ key, state, scores }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores) localStorage.setItem(key + 'scores', JSON.stringify(scores));
    }, { key: KEY, state, scores });
    await reload();
  };
  const board = (...rows) => rows.flat();

  // Deterministic, instant AI for the logic checks; screenshots are still taken in-page.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'scores'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="tic-tac-toe"] renders once');
  ok((await page.locator(`${ROOT} .ttt-cell`).count()) === 9, 'board has 9 squares');
  let v = await paint();
  ok(v.marks.every((m) => m === 0) && !v.overlay, 'board starts empty with no overlay');
  ok(v.status === 'Your turn. Place an X.', `status invites the human to play (${v.status})`);
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.stats.join('|') === '0|0|0', 'default HUD is Wins/Draws/Losses at 0/0/0');
  ok((await page.locator(`${ROOT} [data-mode="cpu"]`).getAttribute('aria-pressed')) === 'true', 'default mode is vs Computer');
  ok((await page.locator(`${ROOT} [data-level="medium"]`).getAttribute('aria-pressed')) === 'true', 'default level is Medium');
  ok((await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === false, 'levels enabled vs Computer');

  const fold = async (h) => page.evaluate((root) => {
    const r = document.querySelector(root).getBoundingClientRect();
    const stage = document.querySelector(root + ' .ttt-stage').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, stage: Math.round(stage.width) };
  }, ROOT);
  let f = await fold();
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.stage >= 300, `desktop board is generously sized (${f.stage}px)`);
  await shot('initial');

  /* ---------- 2. 2 Players: keyboard, win, highlight, overlay ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await paint();
  ok(v.labels.join('|') === 'X wins|Draws|O wins', '2 Players relabels tally to X wins/Draws/O wins');
  ok((await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === true, 'levels disabled in 2 Players');
  ok(v.status === 'X to play. Pick a square.', `2 Players starts with X (${v.status})`);

  await page.locator(cell(0)).focus();
  await page.keyboard.press('ArrowRight');
  let active = await page.evaluate(() => document.activeElement.getAttribute('data-cell'));
  ok(active === '1', 'ArrowRight moves focus to the next square');
  await page.keyboard.press('ArrowDown');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-cell'));
  ok(active === '4', 'ArrowDown moves focus down a row');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-cell'));
  ok(active === '0', 'ArrowUp + ArrowLeft return focus to the first square');
  await page.keyboard.press('Enter');
  v = await paint();
  ok(v.marks[0] === 1 && v.status === 'O to play. Pick a square.', 'Enter places X in the focused square');

  await page.click(cell(3));
  await page.keyboard.press('2'); // X at 1
  await page.click(cell(4));
  await page.keyboard.press('3'); // X at 2 -> top row
  v = await paint();
  ok(v.marks.join('') === '111220000', `moves landed by click and number keys (${v.marks.join('')})`);
  ok(v.win.filter(Boolean).length === 3 && v.win[0] && v.win[1] && v.win[2], 'winning top row cells are highlighted');
  ok(await page.locator(`${ROOT} .ttt-win.is-on`).count() === 1, 'winning line is drawn');
  ok(v.overlay && v.kicker === 'X wins' && v.title === 'X takes the round.', `win overlay appears (${v.kicker} / ${v.title})`);
  ok(v.status === 'X wins, completing the top row.', `status names the winning line (${v.status})`);
  ok(v.stats.join('|') === '1|0|0', 'X win is added to the 2 Players tally');
  ok((await read()).scores.pvp.w === 1, 'tally is persisted to localStorage');
  ok((await page.locator(cell(5)).getAttribute('aria-disabled')) === 'true', 'board is closed after the win');
  await page.click(cell(5), { force: true });
  ok((await paint()).marks[5] === 0, 'clicking after the win does nothing');
  await page.waitForTimeout(80);
  await shot('win');

  await page.click(`${ROOT} .result .btn--secondary`); // View board
  v = await paint();
  ok(!v.overlay && v.win.filter(Boolean).length === 3, 'View board closes the overlay but keeps the winning line');

  await page.click(`${ROOT} [data-new]`);
  v = await paint();
  ok(v.marks.every((m) => m === 0) && !v.overlay && v.win.every((w) => !w), 'New round clears the board and line');
  ok(v.stats.join('|') === '1|0|0', 'New round keeps the scoreboard');
  ok(v.status === 'X to play. Pick a square.', 'New round resets the status');

  /* ---------- 3. draw in 2 Players via number keys ---------- */
  for (const k of ['1', '2', '3', '5', '4', '6', '8', '7', '9']) await page.keyboard.press(k);
  v = await paint();
  ok(v.marks.join('') === '121122211' && v.win.every((w) => !w), `full board with no three-in-a-row (${v.marks.join('')})`);
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Nobody lined up.', `draw overlay appears (${v.kicker} / ${v.title})`);
  ok(v.status === 'Draw. All nine squares are full.', 'status reports the draw');
  ok(v.stats.join('|') === '1|1|0', 'draw is added to the 2 Players tally');
  await page.waitForTimeout(120);
  await shot('draw');

  await reload();
  v = await paint();
  ok(v.overlay && v.kicker === 'Draw' && v.marks.join('') === '121122211', 'reload restores the finished board and overlay');
  ok(v.stats.join('|') === '1|1|0' && (await page.locator(`${ROOT} [data-mode="pvp"]`).getAttribute('aria-pressed')) === 'true', 'reload keeps mode and tally');
  await page.click(`${ROOT} .result .btn--primary`); // New round from overlay
  v = await paint();
  ok(v.marks.every((m) => m === 0) && !v.overlay, 'overlay New round starts a fresh board');
  active = await page.evaluate(() => document.activeElement.getAttribute('data-cell'));
  ok(active === '0', 'focus returns to the first square after overlay New round');
  await page.click(`${ROOT} [data-reset]`);
  v = await paint();
  ok(v.stats.join('|') === '0|0|0' && (await read()).scores.pvp.w === 0 && (await read()).scores.pvp.d === 0, 'Reset scores zeroes the active mode tally');

  /* ---------- 4. crafted vs Computer positions (Hard = perfect minimax) ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  await page.click(`${ROOT} [data-level="hard"]`);
  ok((await page.locator(`${ROOT} [data-level="hard"]`).getAttribute('aria-pressed')) === 'true'
    && (await page.locator(`${ROOT} [data-level="hard"]`).isDisabled()) === false, 'switching back to vs Computer re-enables levels and selects Hard');

  // (a) O must block X's open top row
  await craft({ mode: 'cpu', level: 'hard', board: board([1, 1, 0], [0, 0, 2], [0, 0, 0]), turn: 2 }, { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 1, d: 1, l: 0 } });
  v = await paint();
  ok(v.marks.join('') === '112002000' && !v.overlay, `Hard blocks an immediate threat (${v.marks.join('')})`);
  ok(v.status === 'Your turn. Place an X.', 'turn returns to the human after the reply');

  // (b) O takes a win when offered
  await craft({ mode: 'cpu', level: 'hard', board: board([2, 2, 0], [1, 1, 0], [0, 0, 0]), turn: 2 });
  v = await paint();
  ok(v.marks.join('') === '222110000' && v.overlay && v.kicker === 'Computer wins', 'Hard takes the winning square');
  ok(v.status === 'Computer wins. O completes the top row.' && v.win.slice(0, 3).every(Boolean), 'AI win is highlighted and described');
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.stats.join('|') === '0|0|1', 'Losses counts the AI win');
  ok((await read()).scores.pvp.w === 1, 'Reset is scoped to active mode: pvp tally untouched');

  // (c) X centre -> O must take a corner; X corner -> O must take the centre
  await craft({ mode: 'cpu', level: 'hard', board: board([0, 0, 0], [0, 1, 0], [0, 0, 0]), turn: 2 });
  v = await paint();
  ok(v.marks[0] === 2 && v.marks[2] === 0 && v.marks[6] === 0 && v.marks[8] === 0, `Hard answers X centre with a corner (${v.marks.join('')})`);
  await craft({ mode: 'cpu', level: 'hard', board: board([1, 0, 0], [0, 0, 0], [0, 0, 0]), turn: 2 });
  v = await paint();
  ok(v.marks[4] === 2, `Hard answers X corner with the centre (${v.marks.join('')})`);

  // (d) restored terminal draw does not double-count
  await craft({ mode: 'cpu', level: 'hard', board: board([1, 2, 1], [1, 2, 2], [2, 1, 1]), turn: 1 }, { cpu: { w: 0, d: 0, l: 1 }, pvp: { w: 1, d: 1, l: 0 } });
  v = await paint();
  ok(v.overlay && v.kicker === 'Draw' && v.stats.join('|') === '0|0|1', 'restored finished draw shows the overlay without re-counting');
  ok((await read()).scores.cpu.l === 1, 'restored draw leaves the tally unchanged');

  // (e) Medium takes the win, Easy misses it (deterministic seeded pick = square 6)
  await craft({ mode: 'cpu', level: 'medium', board: board([2, 2, 0], [1, 1, 0], [0, 0, 0]), turn: 2 });
  v = await paint();
  ok(v.marks.join('') === '222110000' && v.overlay && v.kicker === 'Computer wins', 'Medium takes an immediate win');
  await craft({ mode: 'cpu', level: 'easy', board: board([2, 2, 0], [1, 1, 0], [0, 0, 0]), turn: 2 }, { cpu: { w: 0, d: 0, l: 1 }, pvp: { w: 1, d: 1, l: 0 } });
  v = await paint();
  ok(v.marks.join('') === '220110200' && !v.overlay, `Easy picks at random and misses the win (${v.marks.join('')})`);
  await craft({ mode: 'cpu', level: 'medium', board: board([1, 1, 0], [0, 0, 2], [0, 0, 0]), turn: 2 });
  v = await paint();
  ok(v.marks.join('') === '112002000', `Medium blocks an immediate threat (${v.marks.join('')})`);

  /* ---------- 5. thinking delay, then a full game against Hard ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.click(`${ROOT} [data-level="hard"]`); // restores Hard after the crafted Easy/Medium states
  ok((await page.locator(`${ROOT} [data-level="hard"]`).getAttribute('aria-pressed')) === 'true', 'Hard selected before the live game');
  await page.click(cell(4));
  v = await paint();
  ok(v.marks.join('') === '000010000' && v.status === 'Computer thinking\u2026', 'computer turn shows a thinking status and waits');
  ok((await page.locator(cell(0)).getAttribute('aria-disabled')) === 'true', 'squares are locked while the computer thinks');
  await page.click(cell(0), { force: true });
  ok((await paint()).marks[0] === 0, 'clicks during the computer turn are ignored');
  await page.waitForFunction((sel) => document.querySelectorAll(sel + ' .ttt-cell .ttt-m').length === 2, ROOT, { timeout: 2500 });
  v = await paint();
  ok(v.marks[0] === 2 && v.status === 'Your turn. Place an X.', `Hard replies with a corner after the delay (${v.marks.join('')})`);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click(`${ROOT} [data-new]`);
  await page.click(cell(0));
  ok((await paint()).marks[4] === 2, 'full game vs Hard: X corner 0 -> O centre 4');
  await page.click(cell(2));
  ok((await paint()).marks[1] === 2, 'full game vs Hard: X 2 -> O blocks at 1');
  await page.click(cell(8));
  v = await paint();
  ok(v.marks.join('') === '121020021' && v.overlay && v.kicker === 'Computer wins', `full game vs Hard: X 8 -> O 7 wins with the middle column (${v.marks.join('')})`);
  ok(v.win.filter(Boolean).length === 3 && v.win[1] && v.win[4] && v.win[7], 'AI winning column is highlighted');
  ok(v.title === 'O got there first.' && v.status === 'Computer wins. O completes the middle column.', 'loss overlay + status text are accurate');
  ok(v.stats.join('|') === '0|0|1' && (await read()).scores.cpu.l === 2 && (await read()).lb.hard.l === 1, 'Hard HUD shows its own loss; combined legacy tally reaches 2');
  await page.waitForTimeout(140);
  await shot('result');
  await page.click(`${ROOT} .result .btn--secondary`);

  // Reset scores on cpu mode
  await page.click(`${ROOT} [data-reset]`);
  v = await paint();
  ok(v.stats.join('|') === '0|0|0' && (await read()).scores.cpu.l === 0 && (await read()).scores.pvp.w === 1, 'Reset scores clears only the vs Computer tally');

  /* ---------- 6. dark mode ---------- */
  await page.click('[data-theme-toggle]');
  await craft({ mode: 'cpu', level: 'hard', board: board([1, 0, 0], [2, 2, 1], [1, 0, 0]), turn: 1 }, { cpu: { w: 3, d: 2, l: 1 }, pvp: { w: 1, d: 1, l: 0 } });
  await page.waitForTimeout(120);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  v = await paint();
  ok(v.marks.join('') === '100221100' && !v.overlay && v.status === 'Your turn. Place an X.', 'mid-game position restores from saved state');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);

  /* ---------- 7. mobile 390x844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  const tap = await page.evaluate((root) => {
    const c = document.querySelector(root + ' .ttt-cell').getBoundingClientRect();
    const bar = document.querySelector(root + ' .ttt-seg__b').getBoundingClientRect();
    return { cell: Math.round(c.width), bar: Math.round(bar.height) };
  }, ROOT);
  ok(tap.cell >= 44 && tap.bar >= 36, `mobile tap targets are large enough (cell ${tap.cell}px, segment ${tap.bar}px)`);
  await page.click(cell(1)); // X at 1; Hard must block the top row at 2
  v = await paint();
  ok(v.marks[1] === 1 && v.marks[2] === 2 && v.marks.join('') === '112221100' && !v.overlay, `mobile click places X and Hard blocks (${v.marks.join('')})`);
  await page.waitForTimeout(140);
  await shot('mobile');
}
