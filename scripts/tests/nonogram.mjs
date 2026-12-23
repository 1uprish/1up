// Per-game test module for Nonogram. Runs inside the WIP harness and inside `npm run test`.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/* ---------- independent bank validation (Node side) ---------- */
const bank = JSON.parse(readFileSync(fileURLToPath(new URL('../../assets/data/nonogram.json', import.meta.url)), 'utf8'));

function runsOf(line) {
  const out = [];
  let n = 0;
  for (const ch of line) {
    if (ch === '1') n++;
    else if (n) { out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
}
function linePatterns(len, clue) {
  const res = [];
  if (!clue.length) return ['0'.repeat(len)];
  (function rec(ci, pos, acc) {
    if (ci === clue.length) { res.push(acc + '0'.repeat(len - acc.length)); return; }
    const k = clue[ci];
    let rest = 0;
    for (let j = ci + 1; j < clue.length; j++) rest += clue[j] + 1;
    for (let s = pos; s <= len - rest - k; s++) {
      rec(ci + 1, s + k + 1, acc + '0'.repeat(s - acc.length) + '1'.repeat(k) + (ci < clue.length - 1 ? '0' : ''));
    }
  })(0, 0, '');
  return res;
}
function verifyPuzzle(art) {
  const n = art.length;
  const cells = art.map((row) => [...row].map((ch) => (ch === '#' ? 1 : 0)));
  const clues = {
    rows: art.map((row) => runsOf([...row].map((ch) => (ch === '#' ? '1' : '0')).join(''))),
    cols: Array.from({ length: n }, (_, c) => runsOf(art.map((row) => (row[c] === '#' ? '1' : '0')).join(''))),
  };
  const g = cells.map((row) => row.map((v) => (v ? 1 : -1)));
  function propagate() {
    let changed = true;
    while (changed) {
      changed = false;
      const lines = [];
      for (let r = 0; r < n; r++) lines.push({ get: (i) => g[r][i], set: (i, v) => { g[r][i] = v; }, clue: clues.rows[r] });
      for (let c = 0; c < n; c++) lines.push({ get: (i) => g[i][c], set: (i, v) => { g[i][c] = v; }, clue: clues.cols[c] });
      for (const L of lines) {
        const cur = Array.from({ length: n }, (_, i) => (L.get(i) === -1 ? '?' : String(L.get(i)))).join('');
        const pats = linePatterns(n, L.clue).filter((p) => [...p].every((ch, i) => cur[i] === '?' || cur[i] === ch));
        if (!pats.length) return false;
        for (let i = 0; i < n; i++) {
          const vals = new Set(pats.map((p) => p[i]));
          if (vals.size === 1) {
            const v = Number([...vals][0]);
            if (L.get(i) === -1) { L.set(i, v); changed = true; }
            else if (L.get(i) !== v) return false;
          }
        }
      }
    }
    return true;
  }
  const pure = propagate() && g.every((row) => row.every((v) => v !== -1));
  // Count solutions (bounded) from a fresh grid for the uniqueness check.
  const g2 = cells.map((row) => row.map((v) => (v ? 1 : -1)));
  let count = 0, nodes = 0;
  function search() {
    if (count > 1 || nodes++ > 4000) return;
    // propagate in place
    let changed = true;
    while (changed) {
      changed = false;
      const lines = [];
      for (let r = 0; r < n; r++) lines.push({ get: (i) => g2[r][i], set: (i, v) => { g2[r][i] = v; }, clue: clues.rows[r] });
      for (let c = 0; c < n; c++) lines.push({ get: (i) => g2[i][c], set: (i, v) => { g2[i][c] = v; }, clue: clues.cols[c] });
      for (const L of lines) {
        const cur = Array.from({ length: n }, (_, i) => (L.get(i) === -1 ? '?' : String(L.get(i)))).join('');
        const pats = linePatterns(n, L.clue).filter((p) => [...p].every((ch, i) => cur[i] === '?' || cur[i] === ch));
        if (!pats.length) return;
        for (let i = 0; i < n; i++) {
          const vals = new Set(pats.map((p) => p[i]));
          if (vals.size === 1) {
            const v = Number([...vals][0]);
            if (L.get(i) === -1) { L.set(i, v); changed = true; }
            else if (L.get(i) !== v) return;
          }
        }
      }
    }
    let pick = null;
    for (let r = 0; r < n && !pick; r++) for (let c = 0; c < n; c++) if (g2[r][c] === -1) { pick = [r, c]; break; }
    if (!pick) { count++; return; }
    const save = g2.map((row) => row.slice());
    for (const v of [1, 0]) {
      for (let i = 0; i < n; i++) g2[i] = save[i].slice();
      g2[pick[0]][pick[1]] = v;
      search();
      if (count > 1) return;
    }
  }
  search();
  return { clues, pure, count, nodes };
}

/* ---------- in-page helpers ---------- */
export default async function ({ page, ok, shot }) {
  /* ----- bank ----- */
  const list = bank.puzzles || [];
  const bySize = { 5: 0, 10: 0, 15: 0 };
  let bankOk = list.length >= 12, idsUnique = true, cluesOk = true, pureAll = true, uniqueAll = true, noBlank = true, artOk = true;
  const ids = new Set();
  const maxRuns = { row: 0, col: 0 };
  for (const p of list) {
    const n = p.art.length;
    if (ids.has(p.id)) idsUnique = false;
    ids.add(p.id);
    if (bySize[n] === undefined) bankOk = false; else bySize[n]++;
    if (!p.title || !p.art.every((row) => row.length === n && /^[.#]+$/.test(row))) { artOk = false; continue; }
    const res = verifyPuzzle(p.art);
    if (!res.pure) pureAll = false;
    if (res.count !== 1) uniqueAll = false;
    // clues must regenerate identically from the columns as from the rows
    const cols = Array.from({ length: n }, (_, c) => runsOf(p.art.map((row) => (row[c] === '#' ? '1' : '0')).join('')));
    const rows = p.art.map((row) => runsOf([...row].map((ch) => (ch === '#' ? '1' : '0')).join('')));
    if (JSON.stringify(rows) !== JSON.stringify(res.clues.rows) || JSON.stringify(cols) !== JSON.stringify(res.clues.cols)) cluesOk = false;
    if ([...rows, ...cols].some((c) => c.length === 0)) noBlank = false;
    maxRuns.row = Math.max(maxRuns.row, ...rows.map((c) => c.length));
    maxRuns.col = Math.max(maxRuns.col, ...cols.map((c) => c.length));
    // the art itself satisfies its clues
    const okArt = rows.every((c, r) => JSON.stringify(runsOf([...p.art[r]].map((ch) => (ch === '#' ? '1' : '0')).join(''))) === JSON.stringify(c));
    if (!okArt) cluesOk = false;
  }
  ok(bankOk && bySize[5] >= 3 && bySize[10] >= 5 && bySize[15] >= 3, `bank has ${list.length} puzzles: ${bySize[5]}×5×5, ${bySize[10]}×10×10, ${bySize[15]}×15×15`);
  ok(idsUnique && artOk && noBlank, 'bank ids unique, art rows square, no blank lines');
  ok(cluesOk, 'row and column clues regenerate consistently from the art');
  ok(pureAll, 'every puzzle is solvable by line propagation alone');
  ok(uniqueAll, 'every puzzle has exactly one solution');
  ok(maxRuns.row <= 3, `row clues never need more than 3 numbers (max ${maxRuns.row}) so 15×15 strips stay legible`);

  /* ----- helpers ----- */
  const root = page.locator('[data-game="nonogram"]');
  const stateOf = () => page.evaluate(() => [...document.querySelectorAll('.ng-cell')].map((b) => (b.classList.contains('is-fill') ? 1 : b.classList.contains('is-mark') ? 2 : 0)).join(''));
  const cell = (i) => page.locator('.ng-cell').nth(i);
  const clueTexts = (sel) => page.evaluate((s) => [...document.querySelectorAll(s + ' .ng-clue')].map((c) => [...c.querySelectorAll('span')].map((x) => x.textContent).join(' ')), sel);
  const gameBottom = () => page.evaluate(() => Math.round(document.querySelector('[data-game="nonogram"]').getBoundingClientRect().bottom));
  const noPageOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const setState = async (obj) => {
    await page.evaluate((o) => localStorage.setItem('1up:v1:nonogram:state', JSON.stringify(o)), obj);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.ng-cell');
  };
  const pick = async (title) => {
    if (await page.locator('[data-menu]').isHidden()) await page.click('[data-picker]');
    await page.locator('.ng-item', { hasText: title }).first().click();
    await page.waitForTimeout(60);
  };

  /* ----- initial state ----- */
  await page.waitForSelector('.ng-cell');
  ok(await root.count() === 1, 'root renders');
  ok((await page.textContent('[data-title]')).trim() === 'Heart', 'first puzzle is Heart');
  ok((await page.locator('.ng-cell').count()) === 25, '5×5 grid has 25 cells');
  ok(JSON.stringify(await clueTexts('[data-rows]')) === JSON.stringify(['1 1', '5', '5', '3', '1']), 'row clues computed from the Heart art');
  ok(JSON.stringify(await clueTexts('[data-cols]')) === JSON.stringify(['2', '4', '4', '4', '2']), 'column clues computed from the Heart art');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo disabled on a fresh puzzle');
  ok(await page.locator('[data-reset]').isDisabled(), 'Reset disabled on a fresh puzzle');
  ok((await page.locator('[data-mode-btn="fill"]').getAttribute('aria-pressed')) === 'true', 'Fill tool active by default');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('[data-grid]')).touchAction) === 'none', 'grid uses touch-action none so drags paint instead of scrolling');
  await shot('initial');

  /* ----- hover clue highlight ----- */
  await cell(1).hover(); // row 0, col 1
  ok(await page.locator('[data-rows] .ng-clue').nth(0).evaluate((e) => e.classList.contains('is-hi')), 'hovered row clue is highlighted');
  ok(await page.locator('[data-cols] .ng-clue').nth(1).evaluate((e) => e.classList.contains('is-hi')), 'hovered column clue is highlighted');
  ok(await page.locator('[data-cols] .ng-clue').nth(4).evaluate((e) => !e.classList.contains('is-hi')), 'other column clues are not highlighted');

  /* ----- fill / clear / mark / cycle ----- */
  await cell(0).click(); // (0,0) fill
  await cell(2).click(); // (0,2) fill
  ok((await stateOf()) === '1010000000000000000000000', 'left clicks fill cells');
  ok(await page.locator('[data-rows] .ng-clue').nth(0).evaluate((e) => e.classList.contains('is-sat')), 'row clue strikes through when its runs are satisfied (1 1)');
  ok(await page.locator('[data-rows] .ng-clue').nth(1).evaluate((e) => !e.classList.contains('is-sat')), 'unsatisfied row clues stay plain');
  await cell(0).click();
  ok((await stateOf())[0] === '0', 'clicking a filled cell clears it');
  ok(await page.locator('[data-rows] .ng-clue').nth(0).evaluate((e) => !e.classList.contains('is-sat')), 'satisfied clue un-strikes when a run breaks');
  await cell(24).click({ button: 'right' });
  ok((await stateOf())[24] === '2', 'right-click marks a cell X');
  ok((await page.evaluate(() => document.querySelectorAll('.ng-cell')[24].classList.contains('is-mark'))), 'marked cell gets the is-mark class');
  await cell(24).click();
  ok((await stateOf())[24] === '1', 'left click on an X fills the cell');
  await cell(24).click({ button: 'right' });
  ok((await stateOf())[24] === '2', 'right-click on a filled cell turns it into an X');
  await cell(24).click({ button: 'right' });
  ok((await stateOf())[24] === '0', 'right-click on an X clears it');

  /* ----- undo ----- */
  await cell(6).click(); // (1,1)
  ok((await stateOf())[6] === '1' && (await stateOf())[2] === '1', 'second filled cell added');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'Undo enabled after a stroke');
  await page.click('[data-undo]');
  ok((await stateOf())[6] === '0' && (await stateOf())[2] === '1', 'Undo removes only the last stroke');
  await page.keyboard.press('u');
  ok((await stateOf())[24] === '2', 'keyboard U undoes the stroke before that');
  await page.click('[data-reset]');
  ok((await stateOf()).split('').every((v) => v === '0'), 'Reset clears Undo history and marks (setup for drag test)');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo disabled again after Reset');

  /* ----- drag painting = one stroke ----- */
  const box = async (i) => cell(i).boundingBox();
  let b0 = await box(10);
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.mouse.down();
  for (let c = 1; c < 5; c++) {
    const b = await box(10 + c);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  }
  await page.mouse.up();
  ok((await stateOf()).slice(10, 15) === '11111', 'dragging across a row paints every cell it crosses');
  ok(await page.locator('[data-rows] .ng-clue').nth(2).evaluate((e) => e.classList.contains('is-sat')), 'row clue 5/5 satisfied after drag');
  await page.click('[data-undo]');
  ok((await stateOf()).slice(10, 15) === '00000', 'one Undo removes the whole drag stroke');

  /* ----- touch tool toggle + long press ----- */
  await page.click('[data-mode-btn="mark"]');
  ok((await page.locator('[data-mode-btn="mark"]').getAttribute('aria-pressed')) === 'true', 'Mark tool toggles on');
  await cell(16).click(); // (3,1)
  ok((await stateOf())[16] === '2', 'Mark mode: tap marks an X');
  await cell(16).click();
  ok((await stateOf())[16] === '0', 'Mark mode: tapping an X clears it');
  await cell(17).click(); // (3,2) mark
  await page.click('[data-mode-btn="fill"]');
  await cell(17).click(); // fill over X
  ok((await stateOf())[17] === '1', 'Fill mode: tap on an X fills the cell');
  await cell(20).click({ button: 'right' });
  let b = await box(21); // (4,1) hold still → other tool (mark) for the stroke
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(540);
  await page.mouse.up();
  ok((await stateOf())[21] === '2', 'holding still in Fill mode switches to Mark for that cell');
  await page.click('[data-undo]'); await page.click('[data-undo]');
  ok(await page.locator('[data-undo]').isDisabled() && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'undo limit of 3 disables Undo');
  const beforeExtra = await stateOf();
  await page.keyboard.press('u');
  ok((await stateOf()) === beforeExtra, 'extra U past the limit does nothing');
  await page.click('[data-reset]');
  ok((await stateOf()).split('').every((v) => v === '0'), 'Reset clears the remaining test strokes');

  /* ----- reset ----- */
  await cell(0).click(); await cell(1).click(); await cell(2).click();
  await page.click('[data-reset]');
  ok((await stateOf()).split('').every((v) => v === '0'), 'Reset clears the grid');
  ok((await page.textContent('[data-time]')) === '0:00', 'Reset puts the timer back to 0:00');
  ok(await page.locator('[data-undo]').isDisabled() && await page.locator('[data-reset]').isDisabled(), 'Reset disables Undo and Reset again');

  /* ----- timer, pause on hidden, persistence ----- */
  await cell(1).click();
  await page.waitForTimeout(1250);
  const t1 = await page.textContent('[data-time]');
  ok(t1 !== '0:00', `timer starts on first stroke (${t1})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const tPaused = await page.textContent('[data-time]');
  await page.waitForTimeout(1200);
  const tPaused2 = await page.textContent('[data-time]');
  ok(tPaused === tPaused2, `timer pauses while the tab is hidden (${tPaused})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1150);
  const tResumed = await page.textContent('[data-time]');
  ok(tResumed !== tPaused2, `timer resumes when the tab is visible again (${tPaused2} → ${tResumed})`);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ng-cell');
  ok((await stateOf())[1] === '1' && (await page.textContent('[data-title]')) === 'Heart', 'reload restores the selected puzzle and filled cells');
  const savedT = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:nonogram:state')).t);
  ok(savedT >= 1200, `elapsed time persisted through reload (${savedT} ms)`);
  await page.waitForTimeout(2100);
  const tAfter = await page.textContent('[data-time]');
  ok(tAfter > tResumed, `timer keeps counting after reload (${tResumed} → ${tAfter})`);

  /* ----- win via real clicks (5×5 Heart) ----- */
  await page.click('[data-reset]');
  const heart = bank.puzzles.find((p) => p.id === 'heart').art;
  await cell(0).click({ button: 'right' }); // X on a non-picture cell must not block the win
  const order = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (heart[r][c] === '#') order.push(r * 5 + c);
  for (const i of order) await cell(i).click();
  await page.waitForSelector('.result');
  ok(await page.locator('.result__title').isVisible(), 'win overlay appears when the picture is complete');
  ok((await page.textContent('.result__title')).includes('Heart solved'), 'overlay title names the puzzle');
  const winStats = await page.locator('.result__stat').allTextContents();
  ok(winStats.length === 3 && /Time/.test(winStats[0]) && /Best/.test(winStats[1]) && /5 × 5/.test(winStats[2]), `overlay stats: ${winStats.join(' | ')}`);
  ok((await page.locator('.result__actions .btn').allTextContents()).join('|') === 'Next puzzle|View picture', 'overlay offers Next puzzle and View picture');
  const bestMap = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:nonogram:best')));
  ok(typeof bestMap.heart === 'number', 'best time for Heart saved under 1up:v1:nonogram:best');
  ok((await page.textContent('[data-best]')) !== '–', 'HUD shows the best time');
  ok((await stateOf())[0] === '2', 'X mark on a non-picture cell left untouched by the win');
  await page.waitForTimeout(340);
  await shot('win');
  await page.click('.result .btn--secondary'); // View picture
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  ok((await page.locator('.result').count()) === 0, 'View picture closes the overlay');
  ok(await page.locator('.ng-board').evaluate((e) => e.classList.contains('is-done')), 'solved board marked is-done');
  const fillBg = await page.evaluate(() => getComputedStyle(document.querySelector('.ng-cell.is-fill')).backgroundColor);
  ok(fillBg === 'rgb(255, 77, 26)', `completed picture fills with the accent colour (${fillBg})`);
  ok((await page.locator('.ng-clue.is-sat').count()) === 10, 'all 10 clue lines show as satisfied on the solved picture');
  await shot('solved');
  await page.keyboard.press(' ');
  ok((await stateOf()).split('').filter((v) => v === '1').length === 16 && await page.locator('.ng-board').evaluate((e) => e.classList.contains('is-done')), 'a solved picture is locked against further edits once the overlay is dismissed');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ng-cell');
  ok((await page.locator('.result').count()) === 0 && await page.locator('.ng-board').evaluate((e) => e.classList.contains('is-done')), 'reload after View picture keeps the solved picture without reopening the overlay');

  /* ----- next / prev + picker ----- */
  await page.click('[data-next]');
  await page.waitForTimeout(80);
  ok((await page.textContent('[data-title]')) === 'House' && (await page.locator('.ng-cell').count()) === 25, 'Next moves to House with a fresh 5×5 grid');
  ok((await stateOf()).split('').every((v) => v === '0') && (await page.textContent('[data-time]')) === '0:00', 'new puzzle starts empty at 0:00');
  ok((await page.textContent('[data-best]')) === '–', 'best time is per puzzle (House shows a dash)');
  await page.click('[data-picker]');
  ok(!(await page.locator('[data-menu]').isHidden()), 'picker opens');
  ok((await page.locator('[data-menu] .ng-group').count()) === 3, 'picker groups puzzles into 3 sizes');
  ok((await page.locator('[data-menu] .ng-item').count()) === list.length, `picker lists all ${list.length} puzzles`);
  ok((await page.locator('[data-menu] .ng-item.is-solved').count()) === 1, 'solved puzzles carry a tick in the picker');
  await shot('picker');
  await pick('Cup');
  ok((await page.textContent('[data-title]')) === 'Cup' && (await page.locator('.ng-cell').count()) === 100, 'picker selects Cup (10×10, 100 cells)');
  ok(await page.locator('[data-menu]').isHidden(), 'picker closes after choosing');
  ok((await page.locator('[data-rows] .ng-clue').count()) === 10 && (await page.locator('[data-cols] .ng-clue').count()) === 10, '10×10 grid renders 10 row and 10 column clues');
  ok((await page.locator('.ng-cell.v5').count()) === 10 && (await page.locator('.ng-cell.h5').count()) === 10, 'thicker guides every 5 cells on 10×10');
  await page.click('[data-picker]');
  await pick('Mushroom');
  ok((await page.textContent('[data-title]')) === 'Mushroom' && (await page.locator('.ng-cell').count()) === 225, 'picker selects Mushroom (15×15, 225 cells)');
  ok((await page.locator('.ng-cell.v5').count()) === 30 && (await page.locator('.ng-cell.h5').count()) === 30, 'thicker guides every 5 cells on 15×15');
  ok((await clueTexts('[data-rows]'))[0] === '5' && (await clueTexts('[data-cols]'))[6] === '15', '15×15 clues computed from art (row 0 = 5, column 7 = 15)');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(120);
  const ov15 = await page.evaluate(() => { const w = document.querySelector('[data-wrap]'); return { sw: w.scrollWidth, cw: w.clientWidth }; });
  ok(ov15.sw <= ov15.cw + 1, `15×15 fits the desktop panel without panning (${ov15.sw} ≤ ${ov15.cw})`);
  ok(await noPageOverflow(), '15×15 at 1280×800: no page overflow');
  await shot('15-desktop');

  /* ----- 10×10 at 1280×800: above the fold + dark ----- */
  await pick('Cup');
  await page.waitForTimeout(80);
  const bottom10 = await gameBottom();
  ok(bottom10 <= 800, `10×10 game fits above the fold at 1280×800 (bottom ${bottom10})`);
  const cupMid = [0, 1, 2, 3, 4, 5, 9, 15, 31, 40, 41, 42, 43, 44, 45, 46, 47, 50, 57, 59, 64, 67, 78, 81, 82, 83, 84, 85, 86, 87, 92, 93, 94, 95];
  for (const i of cupMid) await cell(i).click();
  ok((await stateOf()).split('').filter((v) => v === '1').length === cupMid.length, 'mid-game cells filled on 10×10');
  await shot('desktop-10');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  const darkInk = await page.evaluate(() => getComputedStyle(document.querySelector('.ng-cell.is-fill')).backgroundColor);
  ok(darkInk === 'rgb(240, 238, 231)', `dark theme uses the bone ink on the board (${darkInk})`);
  await shot('dark-10');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ----- mobile 390×844 ----- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  ok(await noPageOverflow(), '10×10 at 390×844: no horizontal page overflow');
  const mb10 = await gameBottom();
  ok(mb10 <= 844, `10×10 game fits above the fold at 390×844 (bottom ${mb10})`);
  const cell10 = await page.evaluate(() => document.querySelector('.ng-cell').getBoundingClientRect().width);
  ok(cell10 >= 28, `10×10 mobile cell is ${Math.round(cell10)}px`);
  const w10 = await page.evaluate(() => { const w = document.querySelector('[data-wrap]'); return { sw: w.scrollWidth, cw: w.clientWidth }; });
  ok(w10.sw <= w10.cw + 1, `10×10 mobile grid needs no panning (${w10.sw} ≤ ${w10.cw})`);
  await shot('mobile-10');
  await page.click('[data-mode-btn="mark"]');
  const firstEmpty = await page.evaluate(() => [...document.querySelectorAll('.ng-cell')].findIndex((b) => !b.classList.contains('is-fill') && !b.classList.contains('is-mark')));
  await cell(firstEmpty).click();
  ok((await page.evaluate((i) => document.querySelectorAll('.ng-cell')[i].classList.contains('is-mark'), firstEmpty)), 'mobile: Mark tool marks a cell');
  await page.click('[data-mode-btn="fill"]');
  await page.click('[data-picker]');
  await pick('Mushroom');
  await page.waitForTimeout(150);
  ok(await noPageOverflow(), '15×15 at 390×844: no horizontal page overflow');
  const m15 = await page.evaluate(() => {
    const w = document.querySelector('[data-wrap]');
    const c = document.querySelector('.ng-cell').getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(document.querySelector('.ng-clue')).fontSize);
    return { sw: w.scrollWidth, cw: w.clientWidth, cell: c.width, fs, bottom: Math.round(document.querySelector('[data-game="nonogram"]').getBoundingClientRect().bottom) };
  });
  ok(m15.cell >= 19, `15×15 mobile cell is ${m15.cell}px wide (≥ 19)`);
  ok(m15.fs >= 9, `15×15 mobile clue text is ${m15.fs}px`);
  ok(m15.sw <= m15.cw + 1, `15×15 mobile grid fits the wrapper at 390px (${m15.sw} ≤ ${m15.cw})`);
  ok(m15.bottom <= 844, `15×15 mobile game fits the first screen (bottom ${m15.bottom})`);
  await shot('mobile-15');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  await shot('dark-15-mobile');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(100);

  /* ----- keyboard play ----- */
  await pick('Heart');
  ok((await page.textContent('[data-title]')) === 'Heart', 'picker returns to Heart');
  await page.locator('[data-grid]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  ok((await stateOf())[18] === '1', 'keyboard: arrows move the cursor and Space fills (row 4, column 4)');
  ok(await page.locator('[data-grid]').evaluate((e) => e.classList.contains('is-kb')), 'keyboard cursor mode is visible');
  ok(await page.locator('.ng-cell.is-cursor').evaluate((e) => e.getAttribute('data-i') === '18'), 'cursor cell tracks the keyboard position');
  await page.keyboard.press('x');
  ok((await stateOf())[18] === '2', 'keyboard: X marks the cursor cell');
  await page.keyboard.press('u');
  ok((await stateOf())[18] === '1', 'keyboard: U undoes the X');
  await page.keyboard.press('u');
  ok((await stateOf())[18] === '0', 'keyboard: U again clears the fill');
  const scrollY = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('ArrowUp');
  ok((await page.evaluate(() => window.scrollY)) === scrollY, 'arrow keys on the grid do not scroll the page');

  /* ----- crafted state: extra filled cell blocks the win, X marks do not ----- */
  const hc = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (heart[r][c] === '#' && !(r === 4 && c === 2)) hc.push('1');
      else if (r === 0 && c === 0) hc.push('1'); // deliberate wrong cell
      else hc.push('0');
    }
  }
  await setState({ p: 0, cells: hc.join(''), t: 42000, started: true, done: false, closed: false });
  ok((await page.textContent('[data-time]')) === '0:42' || (await page.textContent('[data-time]')) === '0:43', `crafted state restores elapsed time (${await page.textContent('[data-time]')})`);
  await cell(22).click(); // last correct cell (4,2)
  await page.waitForTimeout(150);
  ok((await page.locator('.result').count()) === 0, 'a wrong filled cell prevents the win even when every picture cell is filled');
  await cell(0).click({ button: 'right' }); // filled wrong cell → X
  await page.waitForSelector('.result');
  ok((await page.locator('.result__title').isVisible()), 'turning the wrong cell into an X completes the win');
  ok((await page.textContent('.result__stat')).includes('0:4'), 'win time includes the restored 42 seconds');
  await page.waitForTimeout(340);
  await shot('win-best');
  await page.click('.result .btn--primary'); // Next puzzle
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  ok((await page.locator('.result').count()) === 0 && (await page.textContent('[data-title]')) === 'House', 'overlay Next puzzle opens House');
  ok((await page.locator('.ng-cell').count()) === 25 && (await stateOf()).split('').every((v) => v === '0'), 'House opens fresh');
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-grid'));
  ok(focused, 'focus returns to the grid after Next puzzle');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ng-cell');
  ok((await page.textContent('[data-title]')) === 'House', 'selected puzzle persists across reload');

  /* ----- solved state reload reopens the overlay once ----- */
  const house = bank.puzzles.find((p) => p.id === 'house').art;
  const hf = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) hf.push(house[r][c] === '#' ? '1' : '0');
  await setState({ p: 1, cells: hf.join(''), t: 9000, started: true, done: true, closed: false });
  await page.waitForSelector('.result');
  ok((await page.textContent('.result__title')).includes('House solved'), 'reloading a solved puzzle reopens its result overlay');
  await page.waitForTimeout(340);
  await page.click('.result .btn--secondary');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(100);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ng-cell');
  ok((await page.locator('.result').count()) === 0 && await page.locator('.ng-board').evaluate((e) => e.classList.contains('is-done')), 'after View picture the solved board reloads without the overlay');
  const bestHouse = await page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:nonogram:best')));
  ok(typeof bestHouse.house === 'number' && bestHouse.house >= 9000, 'best time saved when a solved state is restored');
}
