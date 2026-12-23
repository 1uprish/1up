// Logic Grid — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../../assets/data/logic-grid.json', import.meta.url), 'utf8'));
const CASES = DATA.cases;
const pairsFor = (cs) => { const out = []; for (let a = 0; a < cs.cats.length; a++) for (let b = a + 1; b < cs.cats.length; b++) out.push([a, b]); return out; };
const PAIRS = CASES.map(pairsFor);
const trueIdxs = (cs, pr) => { // cell indexes (row*n+col) where the pairing is true
  const out = [], n = cs.n, [a, b] = pr;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (cs.sol[a][r] === cs.sol[b][c]) out.push(r * n + c);
  return out;
};
const clueText = (cs, cl) => {
  const t = cl[0], va = cs.cats[cl[1]].values[cl[2]], b = cs.cats[cl[3]];
  if (t === 0) return `${va} goes with ${b.values[cl[4]]}.`;
  if (t === 1) return `${va} does not go with ${b.values[cl[4]]}.`;
  return `${va} goes with either ${b.values[cl[4]]} or ${b.values[cl[5]]}.`;
};

/* ---------- independent CSP solver (category 0 fixed to identity) ---------- */
function propagate(n, C, clues, dom) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let c = 0; c < C; c++) {
      const row = dom[c];
      for (let v = 0; v < n; v++) {
        const d = row[v];
        if (d === 0) return false;
        if ((d & (d - 1)) === 0) {
          for (let u = 0; u < n; u++) if (u !== v && (row[u] & d)) { row[u] &= ~d; if (row[u] === 0) return false; changed = true; }
        }
      }
      for (let s = 0; s < n; s++) {
        const bit = 1 << s; let who = -1, cnt = 0;
        for (let v = 0; v < n; v++) if (row[v] & bit) { who = v; cnt++; }
        if (cnt === 0) return false;
        if (cnt === 1 && row[who] !== bit) { row[who] = bit; changed = true; }
      }
      for (let v = 0; v < n; v++) {
        const d = row[v];
        if ((d & (d - 1)) === 0) for (let u = 0; u < n; u++) if (u !== v && (row[u] & d)) { row[u] &= ~d; if (row[u] === 0) return false; changed = true; }
      }
    }
    for (const [t, a, va, b, vb, v2] of clues) {
      let da = dom[a][va], db = dom[b][vb];
      if (t === 0) {
        const nd = da & db; if (nd === 0) return false;
        if (nd !== da) { dom[a][va] = nd; changed = true; }
        if (nd !== db) { dom[b][vb] = nd; changed = true; }
      } else if (t === 1) {
        if ((da & (da - 1)) === 0 && (db & da)) { dom[b][vb] = db & ~da; if (dom[b][vb] === 0) return false; changed = true; }
        if ((db & (db - 1)) === 0 && (dom[a][va] & db)) { dom[a][va] &= ~db; if (dom[a][va] === 0) return false; changed = true; }
      } else {
        let db2 = dom[b][v2];
        let nd = da & (db | db2); if (nd === 0) return false;
        if (nd !== da) { dom[a][va] = nd; da = nd; changed = true; }
        if ((da & (da - 1)) === 0) {
          const sBit = da;
          for (let u = 0; u < n; u++) if (u !== vb && u !== v2 && (dom[b][u] & sBit)) { dom[b][u] &= ~sBit; if (dom[b][u] === 0) return false; changed = true; }
          if (!(dom[b][vb] & sBit)) { if (!(dom[b][v2] & sBit)) return false; if (dom[b][v2] !== sBit) { dom[b][v2] = sBit; changed = true; } }
          if (!(dom[b][v2] & sBit)) { if (!(dom[b][vb] & sBit)) return false; if (dom[b][vb] !== sBit) { dom[b][vb] = sBit; changed = true; } }
        }
        db = dom[b][vb]; db2 = dom[b][v2];
        let union = db | db2;
        if ((db & (db - 1)) === 0) union |= db;
        if ((db2 & (db2 - 1)) === 0) union |= db2;
        nd = dom[a][va] & union; if (nd === 0) return false;
        if (nd !== dom[a][va]) { dom[a][va] = nd; changed = true; }
      }
    }
  }
  return true;
}
function countSolutions(cs, clues, limit) {
  const n = cs.n, C = cs.cats.length;
  const dom = Array.from({ length: C }, () => new Array(n).fill((1 << n) - 1));
  for (let v = 0; v < n; v++) dom[0][v] = 1 << v;
  let count = 0;
  const dfs = (d) => {
    if (count >= limit) return;
    if (!propagate(n, C, clues, d)) return;
    let best = null;
    for (let c = 0; c < C; c++) for (let v = 0; v < n; v++) {
      const m = d[c][v];
      if (m & (m - 1)) { const sz = m.toString(2).split('1').length - 1; if (!best || sz < best[0]) best = [sz, c, v, m]; }
    }
    if (!best) { count++; return; }
    let m = best[3];
    while (m) { const bit = m & -m; m -= bit; const nd = d.map((row) => row.slice()); nd[best[1]][best[2]] = bit; dfs(nd); if (count >= limit) return; }
  };
  dfs(dom);
  return count;
}
const clueHolds = (cs, cl) => {
  const [t, a, va, b, vb, v2] = cl, pa = cs.sol[a][va], pb = cs.sol[b][vb];
  return t === 0 ? pa === pb : t === 1 ? pa !== pb : (pa === pb || pa === cs.sol[b][v2]);
};

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="logic-grid"]';
  const KEY = '1up:v1:logic-grid:';
  const txt = async (s) => ((await page.locator(s).first().textContent()) || '').trim();
  const get = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const S = () => get('state');
  const fit = () => page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect();
    const grid = document.querySelector(r + ' [data-grid]').getBoundingClientRect();
    const cells = [...document.querySelectorAll(r + ' .lg-c')].map((e) => e.getBoundingClientRect());
    const hud = document.querySelector(r + ' .hud').getBoundingClientRect();
    return {
      bottom: Math.round(g.bottom + window.scrollY), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight,
      gridW: Math.round(grid.width), gridH: Math.round(grid.height), minCell: cells.length ? Math.round(Math.min(...cells.map((c) => c.width))) : 0,
      minCellH: cells.length ? Math.round(Math.min(...cells.map((c) => c.height))) : 0, hudH: Math.round(hud.height),
    };
  }, ROOT);
  const cell = (i) => page.locator(`${ROOT} .lg-c[data-c="${i}"]`);
  const chip = (p) => page.locator(`${ROOT} .lg-pair[data-p="${p}"]`);
  const clue = (i) => page.locator(`${ROOT} .lg-clue[data-clue="${i}"]`);
  const overlayTitle = async () => (await page.locator(`${ROOT} .result__title`).count()) ? await txt(`${ROOT} .result__title`) : '';
  const clickCell = async (i, times = 1) => { for (let k = 0; k < times; k++) { await cell(i).click(); await page.waitForTimeout(14); } };
  const tickTrue = async (ci, p) => {
    await chip(p).click(); await page.waitForTimeout(30);
    for (const idx of trueIdxs(CASES[ci], PAIRS[ci][p])) await clickCell(idx, 2);
  };
  const top = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(40); };

  /* ---------- data integrity: unique solution, every clue needed, all clues true ---------- */
  ok(CASES.length === 20, 'data file contains 20 cases');
  let dataErr = '';
  for (let i = 0; i < CASES.length; i++) {
    const cs = CASES[i], n = cs.n, C = cs.cats.length;
    if (![4, 5].includes(n) || ![4, 5].includes(C)) { dataErr = `case ${i + 1}: bad size`; break; }
    for (let c = 0; c < C; c++) {
      if (cs.cats[c].values.length !== n || cs.sol[c].length !== n || new Set(cs.sol[c]).size !== n) { dataErr = `case ${i + 1}: category ${c} malformed`; break; }
      for (let v = 0; v < n; v++) if (!(cs.sol[c][v] >= 0 && cs.sol[c][v] < n)) { dataErr = `case ${i + 1}: solution out of range`; break; }
    }
    if (dataErr) break;
    for (let j = 0; j < cs.clues.length; j++) {
      const cl = cs.clues[j];
      if (!clueHolds(cs, cl)) { dataErr = `case ${i + 1} clue ${j + 1} is false in the stored solution`; break; }
      if (cl[0] === 2 && cl[4] === cl[5]) { dataErr = `case ${i + 1} clue ${j + 1} repeats an option`; break; }
    }
    if (dataErr) break;
    if (countSolutions(cs, cs.clues, 2) !== 1) { dataErr = `case ${i + 1}: not a unique solution`; break; }
    // the stored solution must be that unique solution: force every value to its stored slot and confirm consistency
    for (let j = 0; j < cs.clues.length; j++) {
      const fewer = cs.clues.filter((_, k) => k !== j);
      if (countSolutions(cs, fewer, 2) < 2) { dataErr = `case ${i + 1}: clue ${j + 1} is redundant`; break; }
    }
    if (dataErr) break;
  }
  ok(dataErr === '', `all 20 cases have one solution, all clues hold, and every clue is needed${dataErr ? ' (' + dataErr + ')' : ''}`);
  ok(CASES[0].n === 4 && CASES[0].cats.length === 4 && CASES[12].n === 5 && CASES[19].n === 5 && CASES[19].cats.length === 5, 'cases grow from 4×4 to 5 categories of 5 values');

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:logic-grid:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lg-c`);
  await page.waitForTimeout(120);
  await top();

  /* ---------- initial state ---------- */
  const c0 = CASES[0], p0 = PAIRS[0], t0 = trueIdxs(c0, p0[0]);
  ok((await page.locator(ROOT).count()) === 1, 'root renders once');
  let s = await S();
  ok(s.v === 1 && s.cur === 0 && Object.keys(s.solved).length === 0, 'fresh run saved on case 1');
  ok((await txt('[data-case]')) === '1/20' && (await txt('[data-found]')) === '0/24' && /^0:0[01]$/.test(await txt('[data-time]')) && (await txt('[data-best]')) === '–', 'HUD starts at case 1/20, 0/24 found, timer near zero, no best');
  ok((await page.locator(`${ROOT} [data-case-pick] option`).count()) === 20 && (await page.locator(`${ROOT} [data-case-pick] option:disabled`).count()) === 19, 'case menu lists 20 cases with 19 locked');
  ok((await page.locator(`${ROOT} .lg-pair`).count()) === 6 && (await chip(0).getAttribute('aria-pressed')) === 'true' && (await chip(0).textContent()) === 'Guests × Rooms', 'six pair chips render with Guests × Rooms active');
  ok((await page.locator(`${ROOT} .lg-clue`).count()) === c0.clues.length && (await clue(0).textContent()).replace(/^\d+/, '') === clueText(c0, c0.clues[0]), 'clue list matches the case data');
  ok((await page.locator(`${ROOT} .lg-c`).count()) === 16 && (await cell(0).getAttribute('data-s')) === '0' && (await cell(0).getAttribute('aria-label')) === 'Ada with Attic: empty. Activate to change.', 'grid renders 16 empty squares with row and column names');
  ok((await txt('[data-cap]')) === 'Rows: Guests · Columns: Rooms' && (await page.locator(`${ROOT} .lg-h--row`).allTextContents()).join(',') === 'Ada,Bram,Cleo,Dax', 'caption and row headers name the categories');
  ok((await txt('[data-status]')) === 'Case 1 · The missing key. Read the clues, cross out what is impossible and tick what is true.', 'aria-live status introduces the case');
  let f = await fit();
  ok(f.sw <= f.iw && f.bottom <= 800, `1280x800: no overflow and game above the fold (bottom ${f.bottom})`);
  ok(f.minCell >= 44 && f.minCellH >= 44, `squares are at least 44px on desktop (${f.minCell}x${f.minCellH})`);
  await shot('initial');

  /* ---------- clicking cycles empty, cross, tick ---------- */
  const falseIdx = [...Array(16).keys()].find((i) => !t0.includes(i));
  await clickCell(falseIdx);
  ok((await cell(falseIdx).getAttribute('data-s')) === '1' && (await cell(falseIdx).getAttribute('aria-label')).endsWith(': crossed out. Activate to change.'), 'first click marks a square as crossed out');
  await clickCell(falseIdx, 1);
  ok((await cell(falseIdx).getAttribute('data-s')) === '2' && (await txt('[data-found]')) === '0/24', 'second click ticks the square; a false tick does not count as found');
  ok((await S()).runs['0'].marks['0'][falseIdx] === '2', 'marks are saved to state immediately');
  await clickCell(falseIdx, 1);
  ok((await cell(falseIdx).getAttribute('data-s')) === '0' && (await S()).runs['0'].marks['0'][falseIdx] === '0', 'third click clears the square');
  // tick a false square and press Check: flagged as wrong and flashed
  await clickCell(falseIdx, 2);
  await page.click(`${ROOT} [data-check]`);
  await page.waitForTimeout(80);
  ok((await txt('[data-msg]')).startsWith('Not quite. 1 mark contradicts the clues.') && (await page.locator(`${ROOT} .result`).count()) === 0, 'Check reports a contradicting mark');
  ok(await cell(falseIdx).evaluate((e) => e.classList.contains('is-wrong')), 'the wrong square in the current pair flashes');
  await page.waitForTimeout(2000);
  ok(!(await cell(falseIdx).evaluate((e) => e.classList.contains('is-wrong'))), 'the wrong flash clears itself');
  await clickCell(falseIdx, 1); // back to empty

  /* ---------- tick a true square, Check progress, clue crossing, pair switching ---------- */
  await clickCell(t0[0], 2);
  ok((await txt('[data-found]')) === '1/24' && (await txt('[data-msg]')) === 'Ada with Attic: ticked.' || (await txt('[data-msg]')).endsWith(': ticked.'), 'ticking a true square raises Found');
  ok((await page.locator(`${ROOT} .lg-h--row.is-on`).count()) === 1 && (await page.locator(`${ROOT} .lg-h--col.is-on`).count()) === 1, 'row and column headers highlight beside a tick');
  await page.click(`${ROOT} [data-check]`);
  await page.waitForTimeout(70);
  ok((await txt('[data-msg]')) === 'All marks so far fit the clues. 1 of 24 matches ticked, 23 to go.', `Check with no mistakes reports progress (${await txt('[data-msg]')})`);
  await clickCell(t0[0], 1); // 2 -> 0
  ok((await txt('[data-found]')) === '0/24' && (await page.locator(`${ROOT} .lg-h.is-on`).count()) === 0, 'clearing the tick removes the header highlights');
  await clue(0).click();
  await page.waitForTimeout(50);
  ok(await clue(0).evaluate((e) => e.classList.contains('is-done')) && (await clue(0).getAttribute('aria-pressed')) === 'true' && (await S()).runs['0'].used.join(',') === '0', 'clicking a clue crosses it off and saves that');
  await clue(0).click();
  await page.waitForTimeout(50);
  ok(!(await clue(0).evaluate((e) => e.classList.contains('is-done'))) && (await S()).runs['0'].used.length === 0, 'clicking a crossed clue restores it');
  await chip(1).click();
  await page.waitForTimeout(60);
  const p1 = PAIRS[0][1];
  ok((await chip(1).getAttribute('aria-pressed')) === 'true' && (await chip(0).getAttribute('aria-pressed')) === 'false', 'pair chip switches the active matrix');
  ok((await txt('[data-cap]')) === `Rows: ${c0.cats[p1[0]].name} · Columns: ${c0.cats[p1[1]].name}` && (await page.locator(`${ROOT} .lg-h--col`).first().textContent()) === c0.cats[p1[1]].values[0], 'grid headers and caption follow the selected pair');
  ok((await page.locator(`${ROOT} .lg-c`).count()) === 16 && (await S()).runs['0'].pair === 1, 'new pair shows a fresh matrix and saves the active pair');
  await chip(0).click();
  await page.waitForTimeout(60);

  /* ---------- solve case 1 with real clicks ---------- */
  for (let p = 0; p < PAIRS[0].length; p++) await tickTrue(0, p);
  ok((await txt('[data-found]')) === '24/24' && (await page.locator(`${ROOT} .lg-pair.is-done`).count()) === 6, 'ticking all 24 true squares fills Found and marks every pair chip complete');
  ok((await S()).runs['0'].done === false, 'case does not close until Check is pressed');
  await page.click(`${ROOT} [data-check]`);
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  s = await S();
  const best0 = s.best['0'];
  ok(s.runs['0'].done === true && s.solved['0'] === true && typeof best0 === 'number' && best0 >= 0, `Check closes the case and stores the best time (${best0}s)`);
  ok((await overlayTitle()) === 'Case 1 closed.' && (await txt(`${ROOT} .result__kicker`)) === 'Case closed', 'case closed overlay appears');
  ok(/^The missing key\. Solved in \d+:\d\d\. First record for this case\.$/.test(await txt(`${ROOT} .result__text`)), `overlay text names the case, time and first record (${await txt(`${ROOT} .result__text`)})`);
  const st1 = await page.locator(`${ROOT} .result__stat`).evaluateAll((els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  ok(st1.length === 4 && st1[0][0] === 'Case' && st1[0][1] === '1 / 20' && st1[1][0] === 'Time' && st1[1][1] === st1[2][1] && st1[2][0] === 'Best' && st1[3][1] === '1 / 20', `overlay stats list case, time, best and total closed (${JSON.stringify(st1)})`);
  ok((await txt('[data-best]')) !== '–' && !(await page.locator(`${ROOT} [data-case-pick] option`).nth(1).isDisabled()) && (await page.locator(`${ROOT} [data-case-pick] option`).nth(2).isDisabled()), 'best time shows, case 2 unlocks and case 3 stays locked');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'overlay focuses its primary action');
  await shot('result');

  /* ---------- next case, Check auto-advance, keyboard, persistence ---------- */
  await page.click(`${ROOT} .result .btn--primary`);
  await page.waitForTimeout(180);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 1 && (await page.locator(`${ROOT} [data-case-pick]`).inputValue()) === '1', 'Next case opens case 2');
  ok((await txt('[data-case]')) === '2/20' && (await txt('[data-found]')) === '0/24' && (await txt('[data-best]')) === '–' && (await page.locator(`${ROOT} .lg-clue`).count()) === CASES[1].clues.length, 'case 2 starts fresh with its own clue list');
  await tickTrue(1, 0);
  ok((await txt('[data-found]')) === '4/24', 'four true squares of the first pair are ticked');
  await page.click(`${ROOT} [data-check]`);
  await page.waitForTimeout(80);
  ok((await txt('[data-msg]')) === 'All marks so far fit the clues. 4 of 24 matches ticked, 20 to go.', `Check reports partial progress (${await txt('[data-msg]')})`);
  ok((await chip(1).getAttribute('aria-pressed')) === 'true' && (await S()).runs['1'].pair === 1, 'a complete pair advances to the next unfinished pair on Check');
  // keyboard: Enter and Space toggle the focused square
  const kIdx = trueIdxs(CASES[1], PAIRS[1][1])[0];
  await cell(kIdx).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(40);
  ok((await cell(kIdx).getAttribute('data-s')) === '1', 'Enter crosses a focused square');
  await page.keyboard.press(' ');
  await page.waitForTimeout(40);
  ok((await cell(kIdx).getAttribute('data-s')) === '2' && (await txt('[data-found]')) === '5/24', 'Space ticks the focused square and raises Found');
  await clue(1).click();
  await page.waitForTimeout(50);
  await page.waitForTimeout(1100);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lg-c`);
  await top();
  await page.waitForTimeout(120);
  s = await S();
  ok(s.cur === 1 && s.runs['1'].pair === 1 && s.solved['0'] === true && s.best['0'] === best0, 'reload restores case, active pair, closed cases and best times');
  ok((await page.locator(`${ROOT} [data-case-pick]`).inputValue()) === '1' && (await txt('[data-case]')) === '2/20' && (await txt('[data-found]')) === '5/24' && (await chip(1).getAttribute('aria-pressed')) === 'true', 'reload repaints HUD and the active pair');
  ok((await cell(kIdx).getAttribute('data-s')) === '2' && (await S()).runs['1'].marks['1'][kIdx] === '2', 'reload repaints marked squares');
  ok(await clue(1).evaluate((e) => e.classList.contains('is-done')) && (await S()).runs['1'].used.join(',') === '1', 'reload repaints crossed-off clues');
  ok((await txt('[data-time]')) !== '0:00', `timer resumes from the saved elapsed time (${await txt('[data-time]')})`);
  ok((await page.locator(`${ROOT} [data-case-pick] option:disabled`).count()) === 18, 'two cases are unlocked after one is closed');
  // done case revisited
  await page.selectOption(`${ROOT} [data-case-pick]`, '0');
  await page.waitForTimeout(140);
  ok((await txt('[data-case]')) === '1/20' && (await txt('[data-status]')).includes('already closed') && (await txt('[data-found]')) === '24/24' && (await txt('[data-best]')) !== '–', 'revisiting a closed case shows its finished grid, best time and a hint to Reset');
  await page.click(`${ROOT} [data-check]`);
  await page.waitForTimeout(60);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await txt('[data-msg]')).includes('already closed'), 'Check on a closed case does not reopen the overlay');
  await page.click(`${ROOT} [data-reset]`);
  await page.waitForTimeout(100);
  s = await S();
  ok(s.runs['0'].done === false && s.runs['0'].marks && Object.keys(s.runs['0'].marks).length === 0 && (await txt('[data-found]')) === '0/24' && (await page.locator(`${ROOT} .lg-pair.is-done`).count()) === 0, 'Reset clears the grid and closes nothing');
  ok(s.solved['0'] === true && s.best['0'] === best0 && !(await page.locator(`${ROOT} [data-case-pick] option`).nth(1).isDisabled()), 'Reset keeps the case solved, the best time and case 2 unlocked');
  await page.selectOption(`${ROOT} [data-case-pick]`, '1');
  await page.waitForTimeout(140);
  ok((await txt('[data-case]')) === '2/20' && (await txt('[data-found]')) === '5/24', 'switching back to case 2 keeps its saved marks');
  // finish case 2 quickly: tick remaining true squares (pair 1 first tick already found by keyboard)
  for (let p = 1; p < PAIRS[1].length; p++) {
    await chip(p).click(); await page.waitForTimeout(30);
    for (const idx of trueIdxs(CASES[1], PAIRS[1][p])) {
      if (p === 1 && idx === kIdx) continue;
      await clickCell(idx, 2);
    }
  }
  await page.click(`${ROOT} [data-check]`);
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(150);
  ok((await overlayTitle()) === 'Case 2 closed.' && (await txt(`${ROOT} .result__text`)).includes('Cold case. Solved in'), 'case 2 closes after finishing its remaining pairs');
  await page.click(`${ROOT} .result .btn--primary`);
  await page.waitForTimeout(160);
  ok((await page.locator(`${ROOT} [data-case-pick]`).inputValue()) === '2' && (await txt('[data-case]')) === '3/20', 'Next case moves on to case 3');

  /* ---------- crafted progress: all cases open, play the final 5x5 case ---------- */
  const solvedCraft = {}, bestCraft = {};
  for (let i = 0; i < 19; i++) { solvedCraft[String(i)] = true; bestCraft[String(i)] = 60 + i; }
  await page.evaluate(() => sessionStorage.setItem('lg-craft-next', '1'));
  await page.addInitScript(({ solved, best }) => {
    if (sessionStorage.getItem('lg-craft-next') !== '1') return;
    sessionStorage.removeItem('lg-craft-next');
    localStorage.setItem('1up:v1:logic-grid:state', JSON.stringify({ v: 1, cur: 19, solved, best, runs: {} }));
  }, { solved: solvedCraft, best: bestCraft });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lg-c`);
  await top();
  await page.waitForTimeout(140);
  s = await S();
  ok(s.cur === 19 && (await txt('[data-case]')) === '20/20' && (await page.locator(`${ROOT} [data-case-pick] option:disabled`).count()) === 0, 'crafted progress opens the final case with every case unlocked');
  ok((await page.locator(`${ROOT} .lg-pair`).count()) === 10 && (await page.locator(`${ROOT} .lg-c`).count()) === 25 && (await txt('[data-found]')) === '0/50', 'final case uses five categories: 10 pairs, 25 squares per grid, 50 matches to find');
  for (let p = 0; p < PAIRS[19].length; p++) await tickTrue(19, p);
  ok((await txt('[data-found]')) === '50/50', 'all 50 true matches of the final case ticked');
  await page.click(`${ROOT} [data-check]`);
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  ok((await overlayTitle()) === 'Every case is closed.' && (await txt(`${ROOT} .result__kicker`)) === 'All 20 cases closed' && (await txt(`${ROOT} .result .btn--primary`)) === 'Back to case 1', 'closing case 20 shows the all-clear overlay');
  const st20 = await page.locator(`${ROOT} .result__stat`).evaluateAll((els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  ok(st20[3][1] === '20 / 20' && st20[0][1] === '20 / 20', 'all-clear overlay reports 20 / 20 cases closed');
  ok(Object.keys((await S()).solved).length === 20, 'all 20 solved cases are saved');
  await shot('all-clear');
  await page.click(`${ROOT} .result .btn--primary`);
  await page.waitForTimeout(180);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 0 && s.runs['0'].done === false && (await txt('[data-case]')) === '1/20' && (await txt('[data-found]')) === '0/24', 'Back to case 1 replays case 1 from an empty grid');
  ok(Object.keys(s.solved).length === 20 && Object.keys(s.best).length === 20, 'replaying keeps all 20 cases closed and every best time');

  /* ---------- mobile 390x844 + dark mode ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await top();
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw - f.iw})`);
  ok(f.bottom <= f.vh, `390x844: whole game above the fold (bottom ${f.bottom} / ${f.vh})`);
  ok(f.hudH <= 46, `HUD stays on one line on mobile (${f.hudH}px)`);
  ok(f.minCell >= 44 && f.minCellH >= 44, `4×4 squares stay 44px or larger on mobile (${f.minCell}x${f.minCellH})`);
  await shot('mobile');
  // tap a pair, tick a square, cross a clue
  const mIdx = trueIdxs(CASES[0], PAIRS[0][0])[0];
  await chip(0).click();
  await page.waitForTimeout(50);
  await clickCell(mIdx, 2);
  ok((await txt('[data-found]')) === '1/24' && (await cell(mIdx).getAttribute('data-s')) === '2', 'tapping ticks a square on mobile');
  await clue(0).click();
  await page.waitForTimeout(50);
  ok(await clue(0).evaluate((e) => e.classList.contains('is-done')), 'tapping a clue crosses it off on mobile');
  // five-category mobile check
  await page.selectOption(`${ROOT} [data-case-pick]`, '13');
  await page.waitForTimeout(180);
  await top();
  f = await fit();
  ok(f.sw <= f.iw && f.bottom <= f.vh && f.minCell >= 42, `5-value case fits mobile with usable squares (bottom ${f.bottom}, cells ${f.minCell}px)`);
  await page.selectOption(`${ROOT} [data-case-pick]`, '0');
  await page.waitForTimeout(160);
  await top();
  const lightBg = await page.evaluate((r) => getComputedStyle(document.querySelector(r + ' .lg-c[data-s="0"]') || document.querySelector(r + ' .lg-c')).backgroundColor, ROOT);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  const darkBg = await page.evaluate((r) => getComputedStyle(document.querySelector(r + ' .lg-c')).backgroundColor, ROOT);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')) && lightBg !== darkBg, `dark theme toggles and the grid recolours (${lightBg} to ${darkBg})`);
  await top();
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- corrupt saved state falls back cleanly ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => sessionStorage.setItem('lg-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('lg-corrupt-next') !== '1') return;
    sessionStorage.removeItem('lg-corrupt-next');
    localStorage.setItem('1up:v1:logic-grid:state', JSON.stringify({ v: 1, cur: 99, solved: 'all', runs: { 0: { pair: 77, marks: { 0: 'abc' }, used: [999], elapsed: -5, done: 'yes' } } }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lg-c`);
  await top();
  await page.waitForTimeout(140);
  s = await S();
  ok(s.cur === 0 && Object.keys(s.solved).length === 0 && s.runs['0'].pair === 0 && s.runs['0'].done === false && (await txt('[data-case]')) === '1/20' && (await txt('[data-found]')) === '0/24' && (await txt('[data-best]')) === '–', 'corrupt saved state falls back to a fresh case 1');
  ok((await page.locator(`${ROOT} .lg-c`).count()) === 16 && (await page.locator(`${ROOT} .result`).count()) === 0 && (await page.locator(`${ROOT} [data-case-pick] option:disabled`).count()) === 19, 'recovered case 1 renders cleanly with only case 1 unlocked');
}
