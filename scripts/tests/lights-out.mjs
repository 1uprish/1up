// Per-game test module for Lights Out. Runs inside the WIP harness and inside `npm run test`.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const board = () => page.$$eval('.lo-cell', (els) => els.map((e) => (e.getAttribute('aria-pressed') === 'true' ? 1 : 0)));
  const txt = async (sel) => (await page.locator(sel).textContent()).trim();
  const moves = async () => Number((await txt('[data-moves]')).replace(/[^\d]/g, '') || 0);
  const active = () => page.evaluate(() => (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.cell : null));
  const setState = async (state, best) => {
    await page.evaluate(({ state, best }) => {
      if (state === null) localStorage.removeItem('1up:v1:lights-out:state');
      else localStorage.setItem('1up:v1:lights-out:state', JSON.stringify(state));
      if (best !== undefined) localStorage.setItem('1up:v1:lights-out:best', JSON.stringify(best));
    }, { state, best });
    await page.reload({ waitUntil: 'networkidle' });
  };
  const flip = (arr, n, idx) => {
    const out = arr.slice();
    const r = Math.floor(idx / n), c = idx % n;
    for (const [rr, cc] of [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) out[rr * n + cc] ^= 1;
    }
    return out;
  };
  const solvedOverlay = async () => (await page.locator('.result__title').count()) === 1 && (await page.locator('.result__title').isVisible());

  /* ---------- A. fresh load ---------- */
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="lights-out"]').count()) === 1, 'root renders');
  ok((await page.locator('.lo-cell').count()) === 25, 'default board is 5×5 (25 lamps)');
  ok((await txt('[data-par]')) === '8', 'default par is 8');
  ok((await moves()) === 0, 'moves start at 0');
  ok((await txt('[data-best]')) === '–', 'best starts empty');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled at start');
  ok((await board()).some((v) => v === 1), 'scrambled board has at least one lamp on');
  ok((await page.locator('.lo-mode[aria-pressed="true"]').getAttribute('data-size')) === '5', 'Hard 5×5 selected by default');

  /* ---------- B. toggle rules ---------- */
  let before = await board();
  const orig = before.slice();
  await page.click('.lo-cell[data-cell="6"]');
  let after = await board();
  const expInterior = flip(before, 5, 6);
  ok(after.join('') === expInterior.join(''), 'interior press flips self + 4 orthogonal neighbours only');
  ok([1, 5, 6, 7, 11].every((i) => after[i] !== before[i]) && after[2] === before[2] && after[12] === before[12], 'diagonal cells (2, 12) untouched by press on cell 6');
  ok((await moves()) === 1, 'moves increments to 1');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo enabled after a press');
  ok((await txt('[data-status]')).includes('Row 2, column 2 pressed'), 'status announces the pressed lamp');

  before = after;
  await page.click('.lo-cell[data-cell="0"]');
  after = await board();
  ok(after.join('') === flip(before, 5, 0).join(''), 'corner press flips 3 lamps (self, right, below)');
  ok((await moves()) === 2, 'moves increments to 2');

  // pressing the same lamp twice cancels out
  before = after;
  await page.click('.lo-cell[data-cell="6"]');
  await page.click('.lo-cell[data-cell="6"]');
  after = await board();
  ok(after.join('') === before.join(''), 'pressing the same lamp twice cancels out');
  ok((await moves()) === 4, 'both presses count as moves (4)');

  /* ---------- C. undo ---------- */
  await page.click('[data-undo]');
  after = await board();
  ok(after.join('') === flip(before, 5, 6).join(''), 'undo reverses the last press');
  ok((await moves()) === 3, 'undo decrements moves to 3');
  await page.keyboard.press('u');
  ok((await board()).join('') === before.join('') && (await moves()) === 2, 'U key undoes the second press');
  await page.click('[data-undo]');
  ok((await moves()) === 1 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'third undo uses the last of 3 undos');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled after 3 undos');
  await page.keyboard.press('u');
  ok((await moves()) === 1, 'a fourth undo is refused');
  ok((await txt('[data-status]')).includes('No undos left'), 'status explains the 3-undo limit');
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  ok((await moves()) === 0 && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '3', 'new puzzle resets the undo count');

  /* ---------- D. reload persistence ---------- */
  await page.click('.lo-cell[data-cell="12"]');
  await page.click('.lo-cell[data-cell="18"]');
  const savedBoard = await board();
  await page.reload({ waitUntil: 'networkidle' });
  ok((await board()).join('') === savedBoard.join('') && (await moves()) === 2, 'reload restores board and moves');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'undo still available after reload');
  await page.click('[data-undo]');
  ok((await moves()) === 1 && (await board()).join('') === flip(savedBoard, 5, 18).join(''), 'undo works after reload');

  /* ---------- E. keyboard ---------- */
  await page.keyboard.press('n');
  await page.waitForTimeout(60);
  ok((await moves()) === 0 && (await active()) === '0', 'N starts a new puzzle and focuses the first lamp');
  await page.keyboard.press('ArrowRight');
  ok((await active()) === '1', 'ArrowRight moves focus to the next lamp');
  await page.keyboard.press('ArrowDown');
  ok((await active()) === '6', 'ArrowDown moves focus down a row');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  ok((await active()) === '0', 'arrow keys clamp at the board edge');
  const bK = await board();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  ok((await board()).join('') === flip(bK, 5, 5).join('') && (await moves()) === 1, 'Space presses the focused lamp');
  await page.keyboard.press('Control+u');
  ok((await moves()) === 1, 'Ctrl+U is ignored');
  await page.keyboard.press('Enter');
  ok((await moves()) === 2, 'Enter presses the focused lamp');
  await page.keyboard.press('u');
  ok((await moves()) === 1, 'U key undoes a press');

  /* ---------- F. mode selector ---------- */
  await page.click('.lo-mode[data-size="3"]');
  ok((await page.locator('.lo-cell').count()) === 9, 'Easy mode gives a 3×3 board');
  ok((await txt('[data-par]')) === '3' && (await moves()) === 0, 'Easy par is 3 and moves reset');
  ok((await txt('[data-best]')) === '–', 'Easy best is empty before any solve');
  ok((await page.locator('.lo-mode[data-size="3"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('.lo-mode[data-size="5"]').getAttribute('aria-pressed')) === 'false', 'mode aria-pressed updates');
  before = await board();
  await page.click('.lo-cell[data-cell="0"]');
  ok((await board()).join('') === flip(before, 3, 0).join(''), '3×3 corner press flips 3 lamps');
  await page.click('.lo-mode[data-size="4"]');
  ok((await page.locator('.lo-cell').count()) === 16 && (await txt('[data-par]')) === '5', 'Medium mode gives a 4×4 board with par 5');
  before = await board();
  await page.click('.lo-cell[data-cell="5"]');
  ok((await board()).join('') === flip(before, 4, 5).join(''), '4×4 press flips orthogonal neighbours');
  await page.click('.lo-mode[data-size="5"]');
  ok((await page.locator('.lo-cell').count()) === 25 && (await txt('[data-par]')) === '8', 'Hard mode gives a 5×5 board with par 8');

  /* ---------- G. solve via crafted state: win overlay, best, undo from overlay ---------- */
  const zeros3 = new Array(9).fill(0);
  const oneAway3 = flip(zeros3, 3, 4); // center + 4 orthogonal neighbours on
  await setState({ size: 3, cells: oneAway3, moves: 0, hist: [], solved: false }, { 3: 5 });
  ok((await txt('[data-best]')) === '5' && (await moves()) === 0, 'crafted 3×3 state loads with stored best 5');
  ok((await board()).join('') === oneAway3.join(''), 'crafted lamps render');
  await page.click('.lo-cell[data-cell="4"]');
  await page.waitForTimeout(320);
  ok(await solvedOverlay(), 'solving in one press shows the result overlay');
  ok((await txt('.result__title')) === 'All lamps off.', 'overlay title is correct');
  const winText = await txt('.result__text');
  ok(winText.includes('Under par') && winText.includes('New best for 3×3'), `overlay notes under-par new best (${winText})`);
  const stats = await page.$$eval('.result__stat', (rows) => rows.map((r) => r.querySelector('dt').textContent.trim() + ' ' + r.querySelector('dd').textContent.trim()));
  ok(stats.join('|') === 'Moves 1|Par 3|Best 1', `overlay stats show moves 1, par 3, best 1 (${stats.join(' | ')})`);
  ok((await txt('[data-best]')) === '1', 'HUD best updates to 1');
  const storedBest = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:lights-out:best')));
  ok(storedBest && storedBest['3'] === 1, 'best score persisted per size');
  await shot('win');

  await page.click('.result .btn--secondary');
  await page.waitForTimeout(150);
  ok(!(await solvedOverlay()), 'Undo last press closes the overlay');
  ok((await board()).join('') === oneAway3.join('') && (await moves()) === 0, 'undo from overlay restores the pre-solve board');
  ok(await page.locator('[data-undo]').isDisabled(), 'undo disabled again after reverting the only press');
  ok((await txt('[data-best]')) === '1', 'best is kept after undoing the solve');

  await page.click('.lo-cell[data-cell="4"]');
  await page.waitForTimeout(320);
  ok(await solvedOverlay(), 're-solving shows the overlay again');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(150);
  ok(!(await solvedOverlay()) && (await page.locator('.lo-cell').count()) === 9, 'New puzzle from overlay starts a fresh 3×3');
  ok((await moves()) === 0 && (await board()).some((v) => v === 1) && (await page.locator('[data-undo]').isDisabled()), 'fresh puzzle: 0 moves, not solved, no undo');

  /* ---------- H. a worse solve does not overwrite the best ---------- */
  const threeAway3 = flip(flip(flip(zeros3, 3, 0), 3, 4), 3, 8); // press 0, 4, 8 solves in 3 (par)
  await setState({ size: 3, cells: threeAway3, moves: 0, hist: [], solved: false }, { 3: 1 });
  await page.click('.lo-cell[data-cell="0"]');
  ok(!(await solvedOverlay()), 'one press does not solve a three-press board');
  await page.click('.lo-cell[data-cell="4"]');
  ok(!(await solvedOverlay()) && (await moves()) === 2, 'two presses do not solve it either');
  await page.click('.lo-cell[data-cell="8"]');
  await page.waitForTimeout(320);
  ok(await solvedOverlay(), 'third press solves it');
  const worseText = await txt('.result__text');
  ok(worseText.includes('On par') && worseText.includes('Best for 3×3 is 1'), `solve on par reports the existing best (${worseText})`);
  ok((await txt('[data-best]')) === '1', 'best stays 1 after a 3-move solve');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:lights-out:best'))['3'])) === 1, 'stored best unchanged');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);

  // reload while solved reopens the overlay with the same result
  await setState({ size: 3, cells: oneAway3, moves: 0, hist: [], solved: false }, { 3: 5 });
  await page.click('.lo-cell[data-cell="4"]');
  await page.waitForTimeout(320);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(320);
  ok(await solvedOverlay(), 'reload after solving restores the solved overlay');
  ok((await txt('[data-best]')) === '1', 'best persists across reload');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);

  /* ---------- I. desktop 1280×800: fit above the fold, light screenshot ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click('.lo-mode[data-size="5"]');
  await page.waitForTimeout(150);
  let geo = await page.evaluate(() => {
    const r = document.querySelector('[data-game="lights-out"]').getBoundingClientRect();
    const b = document.querySelector('.lo-board').getBoundingClientRect();
    const c = document.querySelector('.lo-cell').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), board: Math.round(b.width), cell: Math.round(c.width), top: Math.round(b.top), vh: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(geo.sw <= geo.iw, `desktop: no horizontal overflow (${geo.sw} ≤ ${geo.iw})`);
  ok(geo.bottom <= geo.vh, `desktop 1280×800: game fits above the fold (bottom ${geo.bottom} ≤ ${geo.vh})`);
  ok(geo.cell >= 44, `desktop: lamps are comfortable tap targets (${geo.cell}px)`);
  await page.click('.lo-cell[data-cell="6"]');
  await page.click('.lo-cell[data-cell="12"]');
  await page.click('.lo-cell[data-cell="18"]');
  await shot('desktop-light');

  /* ---------- J. dark mode ---------- */
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const darkOn = await page.evaluate(() => {
    const on = document.querySelector('.lo-cell.is-on');
    const off = document.querySelector('.lo-cell:not(.is-on)');
    const cs = getComputedStyle(on), co = getComputedStyle(off);
    return { onBg: cs.backgroundColor, offBg: co.backgroundColor, onShadow: cs.boxShadow !== 'none', core: getComputedStyle(on, '::after').backgroundColor };
  });
  ok(darkOn.onBg !== darkOn.offBg && darkOn.onShadow, 'dark: lit lamps differ from unlit by fill and glow');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ---------- K. mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('.lo-mode[data-size="4"]');
  await page.waitForTimeout(120);
  await page.click('.lo-mode[data-size="5"]');
  await page.waitForTimeout(200);
  geo = await page.evaluate(() => {
    const r = document.querySelector('[data-game="lights-out"]').getBoundingClientRect();
    const b = document.querySelector('.lo-board').getBoundingClientRect();
    const c = document.querySelector('.lo-cell').getBoundingClientRect();
    const h = document.querySelector('.g-lights-out .hud').getBoundingClientRect();
    const s = document.querySelector('.g-lights-out .hud__stats').getBoundingClientRect();
    const a = document.querySelector('.g-lights-out .hud__act').getBoundingClientRect();
    return { bottom: Math.round(r.bottom), board: Math.round(b.width), cell: Math.round(c.width), vh: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth, hud: [Math.round(h.width), Math.round(s.width), Math.round(a.width), Math.round(a.top - s.top)] };
  });
  ok(geo.sw <= geo.iw, `mobile: no horizontal overflow (${geo.sw} ≤ ${geo.iw})`);
  ok(geo.bottom <= geo.vh, `mobile 390×844: game fits above the fold (bottom ${geo.bottom} ≤ ${geo.vh}, hud ${geo.hud.join('/')})`);
  ok(geo.cell >= 44, `mobile: lamps are ≥ 44px tap targets (${geo.cell}px)`);
  await page.click('.lo-cell[data-cell="6"]');
  await page.click('.lo-cell[data-cell="7"]');
  await page.click('.lo-cell[data-cell="12"]');
  await page.click('.lo-cell[data-cell="18"]');
  await shot('mobile');
  ok((await moves()) === 4, 'mobile taps register as presses');

  // mobile win overlay screenshot
  await setState({ size: 3, cells: oneAway3, moves: 0, hist: [], solved: false });
  await page.click('.lo-cell[data-cell="4"]');
  await page.waitForTimeout(320);
  ok(await solvedOverlay(), 'mobile: win overlay appears');
  const fit = await page.evaluate(() => { const p = document.querySelector('.result__panel').getBoundingClientRect(), b = document.querySelector('.lo-board').getBoundingClientRect(), v = window.innerHeight; return { ok: p.top >= 0 && p.bottom <= v && p.left >= b.left - 1 && p.right <= b.right + 1, p: [Math.round(p.top), Math.round(p.bottom)], b: [Math.round(b.top), Math.round(b.bottom)], v }; });
  ok(fit.ok, `mobile: win card stays on screen and within the board width (${fit.p.join('–')} of ${fit.v}, board ${fit.b.join('–')})`);
  await shot('mobile-win');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(120);
  ok((await page.locator('.lo-cell').count()) === 9 && (await moves()) === 0, 'mobile: overlay button starts a new puzzle');
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:lights-out:state')).size)) === 3, 'state saved under the lights-out store namespace');
}
