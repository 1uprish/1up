// Per-game test module for Minesweeper. Runs inside the WIP harness and inside `npm run test`.
// Deterministic approach: randomness is only used when the game places mines after the first reveal.
// Rules that depend on a known mine layout are tested by crafting saved state through the same
// `UP.store('minesweeper')` keys the game reads (`1up:v1:minesweeper:state` and `:best`) and reloading.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:minesweeper:';
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const txt = async (sel) => (await page.locator(sel).textContent()).trim();
  const cell = (i) => page.locator(`.ms-cell[data-i="${i}"]`);
  const cellCls = async (i) => (await cell(i).getAttribute('class')) || '';
  const openIdx = async () => (await page.$$eval('.ms-cell.is-open', (els) => els.map((e) => Number(e.dataset.i)))).sort((a, b) => a - b);
  const stored = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('1up:v1:minesweeper:' + key)), k);
  const faceState = () => page.evaluate(() => document.querySelector('[data-face]').dataset.state);
  const overlayOn = async () => (await page.locator('.result__title').count()) === 1 && (await page.locator('.result__title').isVisible());
  const stats = () => page.$$eval('.result__stat', (rows) => rows.map((r) => r.querySelector('dt').textContent.trim() + ' ' + r.querySelector('dd').textContent.trim()));

  /* ---------- reference model (independent of the game code) ---------- */
  const nbrs = (i, rows, cols) => {
    const r = Math.floor(i / cols), c = i % cols, out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out.push(rr * cols + cc);
    }
    return out;
  };
  const refAdj = (mines, rows, cols) => {
    const set = new Set(mines), adj = new Array(rows * cols).fill(0);
    for (let i = 0; i < rows * cols; i++) { if (set.has(i)) continue; let n = 0; for (const j of nbrs(i, rows, cols)) if (set.has(j)) n++; adj[i] = n; }
    return adj;
  };
  const refFlood = (mines, rows, cols, starts, flags = [], already = []) => {
    const mineSet = new Set(mines), flagSet = new Set(flags), adj = refAdj(mines, rows, cols), open = new Set(already), stack = starts.slice();
    while (stack.length) {
      const i = stack.pop();
      if (open.has(i) || flagSet.has(i) || mineSet.has(i)) continue;
      open.add(i);
      if (adj[i] === 0) for (const nb of nbrs(i, rows, cols)) if (!open.has(nb) && !flagSet.has(nb) && !mineSet.has(nb)) stack.push(nb);
    }
    return [...open].sort((a, b) => a - b);
  };
  const M10 = [0, 1, 20, 40, 80, 72, 8, 36, 24, 56]; // 10 fixed mines on the 9×9 grid
  const zeroRev = (n, on = []) => { let s = ''; for (let i = 0; i < n; i++) s += on.includes(i) ? '1' : '0'; return s; };
  const easyState = (over = {}) => Object.assign({ diff: 'easy', mines: M10.slice(), flags: [], rev: zeroRev(81), secs: 0, over: false, won: false, hit: -1 }, over);
  const setState = async (state, best) => {
    await page.evaluate(({ state, best }) => {
      if (state === null) localStorage.removeItem('1up:v1:minesweeper:state'); else localStorage.setItem('1up:v1:minesweeper:state', JSON.stringify(state));
      if (best !== undefined) localStorage.setItem('1up:v1:minesweeper:best', JSON.stringify(best));
    }, { state, best });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const touch = (sel, type, extra = {}) => page.evaluate(({ sel, type, extra }) => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0, buttons: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }, extra)));
  }, { sel, type, extra });

  /* ---------- A. fresh load ---------- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="minesweeper"]').count()) === 1, 'root renders');
  ok((await page.locator('.ms-cell').count()) === 81, 'Easy starts as a 9×9 board (81 squares)');
  ok((await page.locator('.ms-mode[data-diff="easy"]').getAttribute('aria-pressed')) === 'true', 'Easy selected by default');
  ok((await txt('[data-mines]')) === '10' && (await txt('[data-time]')) === '0:00' && (await txt('[data-best]')) === '–', 'HUD starts at 10 mines, 0:00, no best');
  ok((await openIdx()).length === 0 && (await faceState()) === 'playing', 'board starts fully covered with a neutral face');
  ok((await page.locator('.ms-cell[data-i="40"]').getAttribute('aria-label')).includes('covered'), 'covered squares expose an aria-label');

  /* ---------- B. first click always safe, timer starts on first reveal ---------- */
  await page.click('.ms-cell[data-i="40"]');
  ok((await cellCls(40)).includes('is-open') && !(await cellCls(40)).includes('is-hit'), 'first click opens the clicked square safely');
  let st = await stored('state');
  ok(Array.isArray(st.mines) && st.mines.length === 10 && !st.mines.includes(40), 'mines are placed after the first reveal and exclude the clicked square');
  let opened = await openIdx();
  ok(opened.join(',') === refFlood(st.mines, 9, 9, [40]).join(','), `flood fill opens exactly the expected safe area (${opened.length} squares)`);
  ok(st.mines.every((m) => !opened.includes(m)), 'no mine is revealed by the opening flood');
  const adjB = refAdj(st.mines, 9, 9);
  const shownB = await page.$$eval('.ms-cell.is-open', (els) => els.map((e) => [Number(e.dataset.i), e.textContent.trim(), e.className]));
  ok(shownB.every(([i, t, c]) => (adjB[i] > 0 ? t === String(adjB[i]) && c.includes('n' + adjB[i]) : t === '')), 'every opened square shows its adjacent-mine count (or nothing for zero)');
  await page.waitForTimeout(1250);
  ok((await txt('[data-time]')) !== '0:00', `timer starts on the first reveal (${await txt('[data-time]')})`);
  ok((await txt('[data-mines]')) === '10', 'mine counter still 10 with no flags');

  // repeat across fresh games and different squares (corners, edges, middle)
  let safeAll = true;
  for (const pick of [0, 80, 8, 72, 10, 70, 30]) {
    await page.click('[data-new]');
    await page.click(`.ms-cell[data-i="${pick}"]`);
    const s = await stored('state');
    if (!s || s.mines.length !== 10 || s.mines.includes(pick) || !(await cellCls(pick)).includes('is-open') || (await cellCls(pick)).includes('is-hit')) safeAll = false;
  }
  ok(safeAll, 'first click is safe across 7 fresh games (corners, edges, centre)');

  // flagging before the first reveal does not start the clock and does not break first-click safety
  await page.click('[data-new]');
  await cell(0).click({ button: 'right' });
  ok((await cellCls(0)).includes('is-flag') && (await txt('[data-mines]')) === '9', 'right-click flags a covered square (counter 10 → 9)');
  await page.waitForTimeout(1150);
  ok((await txt('[data-time]')) === '0:00', 'flagging does not start the timer');
  await page.click('.ms-cell[data-i="1"]');
  st = await stored('state');
  ok(st.mines.length === 10 && !st.mines.includes(1) && (await cellCls(1)).includes('is-open') && (await cellCls(0)).includes('is-flag'), 'first reveal is still safe with a flag already on the board');

  /* ---------- C. flood fill + numbers on a known board ---------- */
  await setState(easyState({ secs: 5 }), { easy: 30 });
  ok((await txt('[data-best]')) === '0:30' && (await txt('[data-time]')) === '0:05', 'crafted easy state loads with stored best 0:30 and time 0:05');
  const adj10 = refAdj(M10, 9, 9);
  const zeroCell = [...Array(81).keys()].find((i) => adj10[i] === 0 && refFlood(M10, 9, 9, [i]).length >= 6);
  await page.click(`.ms-cell[data-i="${zeroCell}"]`);
  opened = await openIdx();
  const expFlood = refFlood(M10, 9, 9, [zeroCell]);
  ok(opened.join(',') === expFlood.join(','), `clicking an empty square (${zeroCell}) flood-fills exactly ${expFlood.length} squares`);
  ok((await cell(zeroCell).textContent()) === '', 'empty squares show no number');
  const numCell = opened.find((i) => adj10[i] > 0);
  ok((await cell(numCell).textContent()) === String(adj10[numCell]) && (await cellCls(numCell)).includes('n' + adj10[numCell]), `number square ${numCell} shows ${adj10[numCell]} with class n${adj10[numCell]}`);
  // clicking a revealed number without matching flags does nothing
  const before = opened.join(',');
  await page.click(`.ms-cell[data-i="${numCell}"]`);
  ok((await openIdx()).join(',') === before, 'clicking a number without its flag count does nothing');
  ok((await txt('[data-mines]')) === '10', 'mine counter unchanged');

  /* ---------- D. right-click flag toggling, context menu suppressed, flags don't start the clock ---------- */
  await setState(easyState({ mines: [], secs: 0 }), { easy: 30 });
  await page.evaluate(() => { window.__ctx = null; document.addEventListener('contextmenu', (e) => { window.__ctx = e.defaultPrevented; }); });
  await cell(5).click({ button: 'right' });
  ok((await cellCls(5)).includes('is-flag') && (await txt('[data-mines]')) === '9' && (await page.evaluate(() => window.__ctx)) === true, 'right-click flags and the board suppresses the context menu');
  ok(!(await cellCls(5)).includes('is-open') && (await stored('state')).mines.length === 0, 'flagging does not reveal the square or place mines');
  await page.waitForTimeout(1150);
  ok((await txt('[data-time]')) === '0:00', 'flagging does not start the timer');
  await cell(5).click({ button: 'right' });
  ok(!(await cellCls(5)).includes('is-flag') && (await txt('[data-mines]')) === '10', 'right-click again removes the flag');

  /* ---------- E. chording ---------- */
  const CHORD_OPEN = [10]; // (1,1) touches mines 0, 1 and 20 → "3"
  await setState(easyState({ rev: zeroRev(81, CHORD_OPEN), flags: [0, 1, 20], secs: 30 }), { easy: 30 });
  ok((await cell(10).textContent()) === '3' && (await cellCls(10)).includes('n3'), 'crafted "3" square renders');
  ok((await txt('[data-mines]')) === '7', 'mine counter subtracts placed flags (10 − 3 = 7)');
  const hiddenAround10 = nbrs(10, 9, 9).filter((i) => !CHORD_OPEN.includes(i) && ![0, 1, 20].includes(i));
  await page.click('.ms-cell[data-i="10"]');
  opened = await openIdx();
  const expChord = refFlood(M10, 9, 9, hiddenAround10, [0, 1, 20], CHORD_OPEN);
  ok(opened.join(',') === expChord.join(','), `chord on a "3" with 3 flags opens all its other neighbours (${expChord.length - 1} new squares)`);
  ok((await cellCls(0)).includes('is-flag') && (await cellCls(1)).includes('is-flag') && (await cellCls(20)).includes('is-flag'), 'flags stay in place after chording');
  ok((await txt('[data-status]')).includes('Chord opened'), 'status announces the chord');
  ok(!(await overlayOn()) && (await faceState()) === 'playing', 'a correct chord does not end the game');

  // chord with too few flags does nothing
  await setState(easyState({ rev: zeroRev(81, CHORD_OPEN), flags: [0, 1], secs: 30 }), { easy: 30 });
  await page.click('.ms-cell[data-i="10"]');
  ok((await openIdx()).join(',') === '10', 'chord with the wrong flag count does nothing');

  // chord with a wrong flag loses on the unflagged mine
  await setState(easyState({ rev: zeroRev(81, CHORD_OPEN), flags: [0, 1, 9], secs: 30 }), { easy: 30 });
  await page.click('.ms-cell[data-i="10"]');
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'chord with a wrong flag ends the game');
  ok((await txt('.result__title')) === 'Boom.' && (await txt('.result__kicker')).toLowerCase().includes('mine hit'), 'lose overlay shows Boom.');
  ok((await cellCls(20)).includes('is-hit') && (await cellCls(20)).includes('is-mine'), 'the unflagged mine that was hit is marked');
  ok((await cellCls(9)).includes('is-wrong'), 'the wrong flag is marked as wrong');
  ok((await page.locator('.ms-cell.is-mine').count()) === 8 && (await page.locator('.ms-cell.is-flag').count()) === 2, 'all 10 mines are accounted for after losing (8 shown, 2 correctly flagged)');
  ok((await cellCls(0)).includes('is-flag') && (await cellCls(1)).includes('is-flag'), 'correctly flagged mines keep their flags');
  ok((await faceState()) === 'lost', 'face switches to lost');
  ok((await txt('[data-time]')) === '0:30', 'timer freezes at the losing time');
  const loseText = await txt('.result__text');
  ok(loseText.includes('You hit a mine at 0:30') && loseText.includes('Best for Easy is 0:30'), `lose overlay text is accurate (${loseText})`);
  await shot('lose');
  await page.waitForTimeout(1200);
  ok((await stored('state')).secs === 30, 'timer stays stopped after a loss');
  await page.click('.result .btn--secondary'); // View board
  await page.waitForTimeout(120);
  ok(!(await overlayOn()) && (await cellCls(20)).includes('is-hit'), 'View board closes the overlay and keeps the revealed board');
  const openAfterLose = (await openIdx()).join(',');
  await page.click('.ms-cell[data-i="2"]');
  ok((await openIdx()).join(',') === openAfterLose && (await faceState()) === 'lost', 'a finished board ignores further reveals');
  await page.click('[data-new]');
  ok((await openIdx()).length === 0 && (await faceState()) === 'playing' && (await txt('[data-time]')) === '0:00' && (await txt('[data-mines]')) === '10', 'New game resets board, face, timer and counter');

  /* ---------- F. win: auto-flag, best time, timer stop, overlay ---------- */
  const safeExcept = (keep) => { const a = []; for (let i = 0; i < 81; i++) if (!M10.includes(i) && i !== keep) a.push(i); return a; };
  await setState(easyState({ rev: zeroRev(81, safeExcept(10)), secs: 30 }), { easy: 50 });
  ok((await openIdx()).length === 70 && (await page.locator('.ms-cell.is-flag').count()) === 0, 'near-win crafted board: 70 safe squares open, 0 flags');
  await page.click('.ms-cell[data-i="10"]');
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'opening the last safe square wins');
  const winSecs = (await stored('state')).secs;
  ok((await txt('.result__title')) === 'All clear.' && (await txt('.result__kicker')).toLowerCase().includes('board cleared'), 'win overlay shows All clear.');
  ok((await page.locator('.ms-cell.is-flag').count()) === 10 && (await page.locator('.ms-cell.is-wrong').count()) === 0, 'win auto-flags every remaining mine');
  ok((await txt('[data-mines]')) === '0', 'mine counter reads 0 after auto-flagging');
  ok((await faceState()) === 'won', 'face switches to won');
  const ws = await stats();
  ok(ws[0] === 'Time ' + fmt(winSecs) && ws[1] === 'Best ' + fmt(winSecs) && ws[2] === 'Board Easy · 9×9', `win stats show time, best and board (${ws.join(' | ')})`);
  ok((await stored('best')).easy === winSecs && (await txt('[data-best]')) === fmt(winSecs), `best time saved per difficulty (${fmt(winSecs)})`);
  const winText = await txt('.result__text');
  ok(winText.includes('Cleared in ' + fmt(winSecs)) && winText.includes('New best for Easy'), `win overlay text reports a new best (${winText})`);
  await shot('win');
  await page.waitForTimeout(1250);
  ok((await stored('state')).secs === winSecs, 'timer stops after winning');
  await page.click('.result .btn--primary'); // Play again
  await page.waitForTimeout(150);
  ok(!(await overlayOn()) && (await openIdx()).length === 0 && (await txt('[data-mines]')) === '10' && (await txt('[data-time]')) === '0:00' && (await faceState()) === 'playing', 'Play again starts a fresh Easy game');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('[data-board]')), 'Play again returns focus to the board');

  // slower win keeps the better best
  const slowSecs = 90;
  await setState(easyState({ rev: zeroRev(81, safeExcept(10)), secs: slowSecs }), { easy: 30 });
  await page.click('.ms-cell[data-i="10"]');
  await page.waitForTimeout(320);
  const slowText = await txt('.result__text');
  ok(slowText.includes('Best for Easy is 0:30') && !slowText.includes('New best'), `slower win reports the existing best (${slowText})`);
  ok((await stored('best')).easy === 30 && (await txt('[data-best]')) === '0:30', 'best stays 0:30 after a slower win');
  ok((await stats())[1] === 'Best 0:30', 'overlay Best stat shows 0:30');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);

  /* ---------- G. difficulty sizes and first-click safety on each ---------- */
  await page.click('.ms-mode[data-diff="medium"]');
  ok((await page.locator('.ms-cell').count()) === 256 && (await txt('[data-mines]')) === '40' && (await page.locator('.g-minesweeper').getAttribute('data-diff')) === 'medium', 'Medium is 16×16 with 40 mines');
  await page.click('.ms-cell[data-i="120"]');
  st = await stored('state');
  ok(st.diff === 'medium' && st.mines.length === 40 && !st.mines.includes(120) && (await cellCls(120)).includes('is-open'), 'Medium: first click at (8,9) is safe and places 40 mines');
  await page.click('.ms-mode[data-diff="hard"]');
  ok((await page.locator('.ms-cell').count()) === 480 && (await txt('[data-mines]')) === '99' && (await page.locator('.g-minesweeper').getAttribute('data-diff')) === 'hard', 'Hard is 16×30 with 99 mines');
  await page.click('.ms-cell[data-i="200"]');
  st = await stored('state');
  ok(st.diff === 'hard' && st.mines.length === 99 && !st.mines.includes(200) && (await cellCls(200)).includes('is-open'), 'Hard: first click at (6,20) is safe and places 99 mines');
  ok((await txt('[data-best]')) === '–', 'Hard best starts empty');
  await page.click('.ms-mode[data-diff="easy"]');
  ok((await page.locator('.ms-cell').count()) === 81 && (await txt('[data-mines]')) === '10' && (await txt('[data-best]')) === '0:30', 'switching back to Easy restores its 81 squares and best 0:30');

  /* ---------- H. long-press flags on touch, suppresses the trailing click, cancels on drag ---------- */
  await setState(easyState());
  await page.click('[data-flagmode]');
  ok((await page.locator('[data-flagmode]').getAttribute('aria-pressed')) === 'true', 'Flag mode toggles on');
  await touch('.ms-cell[data-i="3"]', 'pointerdown');
  await page.waitForTimeout(520);
  ok((await cellCls(3)).includes('is-flag') && (await txt('[data-mines]')) === '9', 'long-press (450 ms) flags a covered square');
  await touch('.ms-cell[data-i="3"]', 'pointerup');
  await page.evaluate(() => document.querySelector('.ms-cell[data-i="3"]').click());
  ok((await cellCls(3)).includes('is-flag'), 'the click that follows a long-press is suppressed (no double toggle in Flag mode)');
  await page.waitForTimeout(950);
  await page.click('.ms-cell[data-i="3"]');
  ok(!(await cellCls(3)).includes('is-flag') && (await txt('[data-mines]')) === '10', 'in Flag mode a normal tap toggles the flag off');
  await page.click('.ms-cell[data-i="3"]');
  ok((await cellCls(3)).includes('is-flag') && (await txt('[data-mines]')) === '9', 'in Flag mode a normal tap flags a covered square');
  // drag cancels a long-press
  await touch('.ms-cell[data-i="5"]', 'pointerdown');
  await touch('.ms-cell[data-i="5"]', 'pointermove', { clientX: 500, clientY: 500 });
  await page.waitForTimeout(520);
  ok(!(await cellCls(5)).includes('is-flag'), 'dragging away cancels the long-press (no accidental flag while panning)');
  await touch('.ms-cell[data-i="5"]', 'pointerup');
  // chording still works in Flag mode on a revealed number
  await setState(easyState({ rev: zeroRev(81, CHORD_OPEN), flags: [0, 1, 20], secs: 30 }), { easy: 30 });
  await page.click('[data-flagmode]');
  ok((await page.locator('[data-flagmode]').getAttribute('aria-pressed')) === 'true', 'Flag mode re-enabled after reload state (toggle)');
  await page.click('.ms-cell[data-i="10"]');
  ok((await openIdx()).join(',') === expChord.join(','), 'in Flag mode, tapping a revealed number still chords');
  await page.click('[data-flagmode]');
  ok((await page.locator('[data-flagmode]').getAttribute('aria-pressed')) === 'false', 'Flag mode toggles off');

  /* ---------- I. keyboard play: cursor, arrows, F flag, Space/Enter open, chord ---------- */
  await setState(easyState());
  await page.locator('[data-board]').focus();
  await page.keyboard.press('ArrowRight');
  ok((await cellCls(41)).includes('is-cursor') && (await page.evaluate(() => document.querySelector('[data-board]').classList.contains('is-keys'))), 'ArrowRight moves the keyboard cursor and shows it');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  ok((await cellCls(31)).includes('is-cursor'), 'arrow keys move the cursor up and left');
  await page.keyboard.press('f');
  ok((await cellCls(31)).includes('is-flag') && (await txt('[data-mines]')) === '9', 'F flags the square under the cursor');
  await page.keyboard.press('f');
  ok(!(await cellCls(31)).includes('is-flag') && (await txt('[data-mines]')) === '10', 'F again unflags it');
  await page.keyboard.press('Space');
  ok((await cellCls(31)).includes('is-open') && (await cell(31).textContent()) === '1' && (await openIdx()).join(',') === '31', 'Space opens the square under the cursor (a "1")');
  await page.keyboard.press('Enter');
  ok((await openIdx()).join(',') === '31', 'Enter on a number without enough flags does nothing');
  await page.keyboard.press('ArrowDown');
  ok((await cellCls(40)).includes('is-cursor'), 'cursor moves down to the mine at (4,4)');
  await page.keyboard.press('f');
  ok((await cellCls(40)).includes('is-flag'), 'F flags the mine under the cursor');
  await page.keyboard.press('ArrowUp');
  ok((await cellCls(31)).includes('is-cursor'), 'cursor returns to the open "1"');
  await page.keyboard.press('Enter');
  const kbChord = refFlood(M10, 9, 9, nbrs(31, 9, 9).filter((i) => i !== 31 && i !== 40), [40], [31]);
  ok((await openIdx()).join(',') === kbChord.join(','), 'Enter on a revealed number chords its remaining neighbours');
  ok(!(await overlayOn()) && (await faceState()) === 'playing', 'keyboard chord is safe here');
  // cursor clamps at edges
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowLeft');
  ok((await cellCls(0)).includes('is-cursor'), 'cursor clamps at the top-left corner');
  await page.keyboard.press('Control+ArrowRight');
  ok((await cellCls(0)).includes('is-cursor'), 'Ctrl+Arrow is ignored');

  /* ---------- J. persistence: mid-game, finished game, invalid state ---------- */
  await setState(easyState({ rev: zeroRev(81, [10, 11]), flags: [0], secs: 42 }));
  ok((await openIdx()).join(',') === '10,11' && (await cellCls(0)).includes('is-flag') && (await txt('[data-time]')) === '0:42' && (await txt('[data-mines]')) === '9', 'reload restores revealed squares, flags, timer and counter');
  await page.waitForTimeout(1200);
  ok((await txt('[data-time]')) !== '0:42', `restored game resumes the timer (${await txt('[data-time]')})`);
  await setState(easyState({ rev: zeroRev(81, [10, 20]), flags: [9], secs: 33, over: true, won: false, hit: 20 }));
  await page.waitForTimeout(320);
  ok(await overlayOn() && (await txt('.result__title')) === 'Boom.' && (await cellCls(20)).includes('is-hit') && (await cellCls(9)).includes('is-wrong'), 'reload of a lost game restores the board and reopens the overlay');
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(120);
  await setState(easyState({ mines: [0, 1, 2], rev: zeroRev(81) }));
  ok((await openIdx()).length === 0 && (await txt('[data-mines]')) === '10' && (await page.locator('.ms-cell').count()) === 81, 'malformed saved state is discarded for a fresh game');

  /* ---------- K. number colours 1–8: distinct + 4.5:1 contrast, light and dark ---------- */
  const lum = (rgb) => {
    const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const N8 = [30, 31, 32, 39, 41, 48, 49, 50], FAR = [0, 2, 4, 6, 8, 10, 12, 14, 16];
  const collect = async (tag) => {
    const cols = [];
    let good = true;
    for (let n = 1; n <= 8; n++) {
      const mines = N8.slice(0, n).concat(FAR.slice(0, 10 - n));
      await setState(easyState({ mines, rev: zeroRev(81, [40]), secs: 12 }), { easy: 30 });
      const info = await page.evaluate(() => { const e = document.querySelector('.ms-cell[data-i="40"]'), cs = getComputedStyle(e); return { text: e.textContent.trim(), cls: e.className, color: cs.color, bg: cs.backgroundColor }; });
      if (info.text !== String(n) || !info.cls.includes('n' + n)) good = false;
      cols.push({ n, color: info.color, ratio: contrast(info.color, info.bg) });
    }
    ok(good, `${tag}: cells with 1–8 adjacent mines show the matching digit and n-class`);
    ok(new Set(cols.map((c) => c.color)).size === 8, `${tag}: numbers 1–8 use 8 distinct colours (${cols.map((c) => c.color).join(' ')})`);
    ok(cols.every((c) => c.ratio >= 4.5), `${tag}: every number colour clears 4.5:1 against its square (min ${Math.min(...cols.map((c) => c.ratio)).toFixed(2)}:1)`);
  };
  await collect('light');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await collect('dark');
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme persists across reloads');
  await setState(easyState({ rev: zeroRev(81, [10, 11, 12, 13, 18, 19, 21, 22, 23, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37]), flags: [0, 1, 20], secs: 18 }), { easy: 30 });
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ---------- L. desktop 1280×800: fold + layout, light and hard ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  const geo = () => page.evaluate(() => {
    const r = document.querySelector('[data-game="minesweeper"]').getBoundingClientRect();
    const c = document.querySelector('.ms-cell').getBoundingClientRect();
    const w = document.querySelector('[data-wrap]');
    const b = document.querySelector('.ms-board').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), top: Math.round(r.top), cell: Math.round(c.width), boardW: Math.round(b.width), boardH: Math.round(b.height), hudH: Math.round(document.querySelector('.g-minesweeper .hud').getBoundingClientRect().height), vh: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, canPan: w.scrollWidth > w.clientWidth + 1, panHidden: document.querySelector('[data-pan]').hidden };
  });
  await page.click('.ms-mode[data-diff="easy"]');
  await page.click('[data-new]');
  await setState(easyState({ rev: zeroRev(81, [10, 11, 12, 13, 18, 19, 21, 22, 23, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37]), flags: [0, 1, 20], secs: 18 }), { easy: 30 });
  await page.waitForTimeout(120);
  let g = await geo();
  ok(g.sw <= g.iw, `desktop easy: no horizontal overflow (${g.sw} ≤ ${g.iw})`);
  ok(g.bottom <= g.vh, `desktop 1280×800 easy: game fits above the fold (bottom ${g.bottom} ≤ ${g.vh})`);
  ok(g.cell >= 40 && !g.canPan && g.panHidden, `desktop easy: 40px+ squares, board fits without panning (${g.cell}px)`);
  await shot('desktop-light');
  await page.click('.ms-mode[data-diff="hard"]');
  await page.click('.ms-cell[data-i="255"]');
  await page.waitForTimeout(120);
  g = await geo();
  ok(g.sw <= g.iw, `desktop hard: no page overflow (${g.sw} ≤ ${g.iw})`);
  ok(g.bottom <= g.vh, `desktop 1280×800 hard: game fits above the fold (bottom ${g.bottom} ≤ ${g.vh})`);
  ok(!g.canPan && g.panHidden && g.boardW <= 780, `desktop hard: 16×30 board fits the stage without panning (${g.boardW}px)`);
  ok((await page.locator('.ms-cell').count()) === 480 && (await page.locator('.ms-cell.is-open').count()) > 0, 'desktop hard: 480 squares with an opening area');
  await shot('desktop-hard');
  await page.click('.ms-mode[data-diff="medium"]');
  g = await geo();
  ok(g.bottom <= g.vh && (await page.locator('.ms-cell').count()) === 256, `desktop 1280×800 medium: 16×16 fits above the fold (bottom ${g.bottom} ≤ ${g.vh})`);
  await page.click('.ms-mode[data-diff="easy"]');

  /* ---------- M. mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-new]');
  await page.waitForTimeout(150);
  g = await geo();
  ok(g.sw <= g.iw, `mobile easy: no horizontal overflow (${g.sw} ≤ ${g.iw})`);
  ok(g.bottom <= g.vh, `mobile 390×844 easy: game fits above the fold (bottom ${g.bottom} ≤ ${g.vh})`);
  ok(g.cell >= 32 && !g.canPan && g.panHidden, `mobile easy: board fits without panning, ${g.cell}px squares`);
  await page.click('.ms-cell[data-i="40"]');
  await page.waitForTimeout(150);
  await shot('mobile');
  await page.click('.ms-mode[data-diff="medium"]');
  await page.waitForTimeout(150);
  g = await geo();
  ok(g.bottom <= g.vh, `mobile medium: fits above the fold (bottom ${g.bottom} ≤ ${g.vh}; top ${g.top}, board ${g.boardH}, hud ${g.hudH})`);
  ok(g.canPan && !g.panHidden, 'mobile medium: 16×16 pans inside the board wrapper with a pan note');
  const scrolled = await page.evaluate(() => { const w = document.querySelector('[data-wrap]'); w.scrollLeft = 80; return w.scrollLeft; });
  ok(scrolled > 0, 'mobile medium: wrapper scrolls sideways without moving the page');
  await shot('mobile-medium');
  await page.click('.ms-mode[data-diff="hard"]');
  await page.waitForTimeout(150);
  g = await geo();
  ok(g.sw <= g.iw, `mobile hard: no page overflow (${g.sw} ≤ ${g.iw})`);
  ok(g.bottom <= g.vh, `mobile 390×844 hard: game fits above the fold (bottom ${g.bottom} ≤ ${g.vh}; top ${g.top}, board ${g.boardH}, hud ${g.hudH})`);
  ok(g.canPan && !g.panHidden && g.boardW > 700, `mobile hard: 16×30 board pans inside the wrapper (${g.boardW}px wide) with a pan note`);
  await shot('mobile-hard');

  // mobile win overlay
  await setState(easyState({ rev: zeroRev(81, safeExcept(10)), secs: 30 }), { easy: 30 });
  await page.click('.ms-cell[data-i="10"]');
  await page.waitForTimeout(320);
  ok(await overlayOn(), 'mobile: win overlay appears');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const box = await page.evaluate(() => { const r = document.querySelector('.result__panel').getBoundingClientRect(), b = document.querySelector('.ms-board').getBoundingClientRect(), v = window.innerHeight; return { top: Math.round(r.top), bottom: Math.round(r.bottom), v, inBoard: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1, b: [Math.round(b.top), Math.round(b.bottom)] }; });
  ok(box.bottom <= box.v && box.top >= 0, `mobile: win overlay fits inside the viewport (${box.top}–${box.bottom} of ${box.v})`);
  ok(box.inBoard, `mobile: win card fits inside the Easy board (${box.top}–${box.bottom} inside ${box.b.join('–')})`);
  await shot('mobile-win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  ok(!(await overlayOn()) && (await openIdx()).length === 0 && (await page.locator('.ms-cell').count()) === 81, 'mobile: Play again starts a fresh Easy game');
  ok((await stored('state')).diff === 'easy' && (await page.evaluate(() => typeof window.UP)) === 'object', 'state saved under the minesweeper store namespace and UP runtime present');
}
