// Laser Vault — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

const SRC = readFileSync(new URL('../../assets/js/games/laser-vault.js', import.meta.url), 'utf8');
const m = /var LEVELS = (\[[\s\S]*?\n  \]);/.exec(SRC);
const LEVELS = Function('"use strict"; return (' + m[1] + ');')();

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const REFLECT = [[3, 2, 1, 0], [1, 0, 3, 2]]; // 0 backslash, 1 slash
function meta(lv) {
  const n = lv.n, mi = new Int32Array(n * n).fill(-1);
  let k = 0, lx = 0, ly = 0, ld = 1, splitters = 0, blockers = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const ch = lv.r[r][c];
    if (ch === 'm') mi[r * n + c] = k++;
    else if (ch === '>') { lx = c; ly = r; ld = 1; } else if (ch === '<') { lx = c; ly = r; ld = 3; }
    else if (ch === '^') { lx = c; ly = r; ld = 0; } else if (ch === 'v') { lx = c; ly = r; ld = 2; }
    else if (ch === 's' || ch === '/') splitters++; else if (ch === '#') blockers++;
  }
  return { n, mi, k, lx, ly, ld, splitters, blockers };
}
function trace(lv, mt, ori) {
  const n = mt.n, stack = [[mt.lx, mt.ly, mt.ld]], vis = new Set();
  let hit = false, split = false, hits = new Set(), guard = 0;
  while (stack.length && guard++ < 3000) {
    let [x, y, d] = stack.pop();
    while (guard++ < 3000) {
      const key = x + ',' + y + ',' + d;
      if (vis.has(key)) break;
      vis.add(key);
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) break;
      const ch = lv.r[ny][nx];
      if (ch === '.') { x = nx; y = ny; continue; }
      if (ch === '#') break;
      if (ch === 'c') { hit = true; break; }
      if (ch === 'm') { const midx = mt.mi[ny * n + nx]; hits.add(midx); d = REFLECT[ori[midx] === '1' ? 1 : 0][d]; x = nx; y = ny; continue; }
      if (ch === 's' || ch === '/') { split = true; stack.push([nx, ny, d]); d = REFLECT[ch === '/' ? 1 : 0][d]; x = nx; y = ny; continue; }
      break;
    }
  }
  return { hit, split, hits };
}
function solutions(lv, mt) {
  const out = [];
  for (let mask = 0; mask < (1 << mt.k); mask++) {
    let ori = '';
    for (let i = 0; i < mt.k; i++) ori += (mask >> i) & 1 ? '1' : '0';
    const t = trace(lv, mt, ori);
    if (t.hit) out.push({ ori, hits: t.hits.size, split: t.split });
  }
  return out;
}

export default async function ({ page, ok, shot }) {
  const ROOT = '[data-game="laser-vault"]';
  const KEY = '1up:v1:laser-vault:';
  const txt = async (s) => ((await page.locator(s).first().textContent()) || '').trim();
  const get = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEY + k);
  const S = () => get('state');
  const mirror = (i) => page.locator(`${ROOT} .lv-mirror[data-m="${i}"]`);
  const fit = () => page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect();
    const b = document.querySelector(r + ' [data-board]').getBoundingClientRect();
    const cells = [...document.querySelectorAll(r + ' .lv-mirror')].map((e) => e.getBoundingClientRect());
    return {
      bottom: Math.round(g.bottom + window.scrollY), sw: document.documentElement.scrollWidth, iw: innerWidth, vh: innerHeight,
      boardW: Math.round(b.width), boardH: Math.round(b.height),
      minMirror: cells.length ? Math.round(Math.min(...cells.map((c) => Math.min(c.width, c.height)))) : 0,
    };
  }, ROOT);
  const overlayTitle = async () => (await page.locator(`${ROOT} .result__title`).count()) ? await txt(`${ROOT} .result__title`) : '';

  /* ---------- puzzle data: 40 unique-solution vaults ---------- */
  ok(Array.isArray(LEVELS) && LEVELS.length === 40, 'JS embeds exactly 40 vaults');
  let dataErr = '';
  const SOL = [];
  for (let i = 0; i < LEVELS.length; i++) {
    const lv = LEVELS[i], mt = meta(lv);
    if (lv.o.length !== mt.k) { dataErr = `vault ${i + 1}: orientation count`; break; }
    if (i >= 18 && mt.splitters < 1) { dataErr = `vault ${i + 1}: expected a splitter`; break; }
    if (mt.blockers < 1 && i > 0 && ![2, 3].includes(i)) { dataErr = `vault ${i + 1}: expected a blocker`; break; }
    const t0 = trace(lv, mt, lv.o);
    if (t0.hit) { dataErr = `vault ${i + 1}: starts solved`; break; }
    const sols = solutions(lv, mt);
    if (sols.length !== 1) { dataErr = `vault ${i + 1}: ${sols.length} lighting configurations`; break; }
    if (sols[0].hits !== mt.k || (mt.splitters > 0 && !sols[0].split)) { dataErr = `vault ${i + 1}: solution skips a mirror or splitter`; break; }
    SOL.push(sols[0].ori);
  }
  ok(dataErr === '', `all 40 vaults have exactly one mirror arrangement that lights the crystal${dataErr ? ' (' + dataErr + ')' : ''}`);
  ok(LEVELS[0].n === 5 && LEVELS[39].n === 8 && meta(LEVELS[0]).k === 1 && meta(LEVELS[39]).k === 6, 'difficulty curve runs from a 5×5 one-mirror vault to an 8×8 six-mirror vault');
  ok(LEVELS.every((l, i) => meta(l).splitters === 0 || i >= 18) && LEVELS.slice(18).every((l) => meta(l).splitters >= 2 || meta(l).splitters === 1), 'splitters only appear from vault 19 onward');

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:laser-vault:')).forEach((k) => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lv-mirror`);
  await page.waitForTimeout(100);
  await page.evaluate(() => window.scrollTo(0, 0));

  /* ---------- initial state ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root renders once');
  let s = await S();
  ok(s.v === 1 && s.cur === 0 && Object.keys(s.solved).length === 0, 'fresh run saved on vault 1');
  ok((await txt('[data-level]')) === '1/40' && (await txt('[data-moves]')) === '0' && (await txt('[data-best]')) === '–' && (await txt('[data-count]')) === '0/40 open', 'HUD starts at vault 1/40, 0 rotations, no record, 0 open');
  ok((await page.locator(`${ROOT} [data-pick] option`).count()) === 40 && (await page.locator(`${ROOT} [data-pick] option:disabled`).count()) === 39, 'vault menu lists 40 vaults with 39 locked');
  ok((await page.locator(`${ROOT} .lv-mirror`).count()) === 1 && (await mirror(0).getAttribute('data-o')) === LEVELS[0].o[0], 'vault 1 shows one mirror in its starting angle');
  ok((await mirror(0).getAttribute('aria-label')) === 'Mirror at row 2, column 3, set to backslash. Activate to turn it.', `mirror exposes row, column and angle (${await mirror(0).getAttribute('aria-label')})`);
  ok((await page.locator(`${ROOT} .lv-board.is-hit`).count()) === 0 && (await page.locator(`${ROOT} .lv-beam__core`).count()) >= 2, 'beam is drawn and the crystal starts unlit');
  ok((await page.locator(`${ROOT} img`).count()) === 0 && (await page.locator(`${ROOT} .lv-grid .lv-cell`).count()) === 25, 'board is a 5×5 inline SVG grid with no raster images');
  ok((await txt('[data-status]')).startsWith('Vault 1 · First light.'), 'aria-live status introduces the vault');
  let f = await fit();
  ok(f.sw <= f.iw && f.bottom <= 800, `1280x800: no overflow and game above the fold (bottom ${f.bottom})`);
  ok(Math.abs(f.boardW - f.boardH) <= 1 && f.minMirror >= 44, `board is square with touch-sized mirrors (${f.boardW}x${f.boardH}, mirrors ${f.minMirror}px)`);
  await shot('initial');

  /* ---------- vault 1: click a mirror, solve, records ---------- */
  const totalSegsBefore = await page.locator(`${ROOT} .lv-beam__core`).count();
  await mirror(0).click();
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  ok((await page.locator(`${ROOT} .lv-mirror[data-m="0"]`).getAttribute('data-o')) === '1' && (await page.locator(`${ROOT} .lv-mirror[data-m="0"]`).getAttribute('aria-label')).includes('set to slash'), 'clicking a mirror turns it a quarter circle and updates its label');
  ok((await page.locator(`${ROOT} .lv-board.is-hit`).count()) === 1 && (await page.locator(`${ROOT} .lv-beam__burst`).count()) === 1, 'solved beam lights the crystal and shows a burst ring');
  ok((await overlayTitle()) === 'Vault 1 is open.' && (await txt(`${ROOT} .result__kicker`)) === 'Vault open', 'lighting the crystal opens the vault overlay');
  ok((await txt(`${ROOT} .result__text`)) === 'First light. Solved in 1 rotation. First record for this vault.', `result text reports title, rotations and first record (${await txt(`${ROOT} .result__text`)})`);
  const st1 = await page.locator(`${ROOT} .result__stat`).evaluateAll((els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  ok(JSON.stringify(st1) === JSON.stringify([['Vault', '1 / 40'], ['Rotations', '1'], ['Fewest', '1'], ['Vaults open', '1 / 40']]), `result stats list vault, rotations, fewest and total open (${JSON.stringify(st1)})`);
  s = await S();
  ok(s.solved['0'] === true && s.best['0'] === 1 && s.moves['0'] === 1 && s.ori['0'] === '1', 'solved vault, angle, rotations and record are saved');
  ok((await txt('[data-best]')) === '1' && (await txt('[data-count]')) === '1/40 open' && (await txt('[data-moves]')) === '1', 'HUD shows the rotation count, record and opened total');
  ok(!(await page.locator(`${ROOT} [data-pick] option`).nth(1).isDisabled()) && (await page.locator(`${ROOT} [data-pick] option`).nth(2).isDisabled()), 'vault 2 unlocks and vault 3 stays locked');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'overlay focuses its primary action');
  ok(totalSegsBefore !== null && (await page.locator(`${ROOT} .lv-beam__core`).count()) >= totalSegsBefore, 'rotated beam still draws its segments');
  await shot('result');

  /* ---------- replay + keyboard (Space on a mirror, Enter on overlay) ---------- */
  await page.click(`${ROOT} .result .btn--secondary`);
  await page.waitForTimeout(150);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.ori['0'] === LEVELS[0].o && s.moves['0'] === 0 && s.solved['0'] === true && s.best['0'] === 1, 'Replay this vault resets angles and rotations but keeps the vault open and the record');
  ok((await page.locator(`${ROOT} .lv-board.is-hit`).count()) === 0 && (await txt('[data-moves]')) === '0' && (await txt('[data-best]')) === '1', 'replayed board starts unlit and HUD mirrors the reset');
  await mirror(0).focus();
  await page.keyboard.press(' ');
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  ok((await overlayTitle()) === 'Vault 1 is open.' && (await txt(`${ROOT} .result__text`)).endsWith('Fewest for this vault: 1.'), 'Space on a focused mirror turns it and reopens the vault; equal record is not called new');
  ok((await S()).best['0'] === 1 && (await S()).moves['0'] === 1, 're-solving records the rotation count without lowering the best below 1');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 1 && (await page.locator(`${ROOT} [data-pick]`).inputValue()) === '1', 'Enter on the focused Next vault action opens vault 2');
  ok((await txt('[data-level]')) === '2/40' && (await txt('[data-moves]')) === '0' && (await txt('[data-best]')) === '–' && (await txt('[data-status]')).startsWith('Vault 2 · One turn.'), 'vault 2 starts fresh with its own title and no record');

  /* ---------- vault 2 by pointer + vault 3 wrong turn and Reset ---------- */
  let lv = LEVELS[1], mt = meta(lv), ori = lv.o;
  for (let i = 0; i < mt.k; i++) if (ori[i] !== SOL[1][i]) { await mirror(i).click(); await page.waitForTimeout(50); }
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(140);
  ok((await overlayTitle()) === 'Vault 2 is open.' && (await S()).best['1'] === 1, 'vault 2 opens with the solved mirror angle');
  await page.click(`${ROOT} .result .btn--primary`);
  await page.waitForTimeout(160);
  ok((await page.locator(`${ROOT} [data-pick]`).inputValue()) === '2', 'Next vault advances to vault 3');
  lv = LEVELS[2]; mt = meta(lv);
  const wrong = [...Array(mt.k).keys()].find((i) => lv.o[i] === SOL[2][i]) ?? 0;
  await mirror(wrong).click();
  await page.waitForTimeout(80);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).moves['2'] === 1 && (await txt('[data-msg]')) === 'Mirror turned. 1 rotation so far. Not at the crystal yet.', 'a wrong turn counts a rotation and does not open the vault');
  await page.click(`${ROOT} [data-reset]`);
  await page.waitForTimeout(100);
  s = await S();
  ok(s.moves['2'] === 0 && s.ori['2'] === lv.o && (await mirror(wrong).getAttribute('data-o')) === lv.o[wrong] && (await txt('[data-msg]')).includes('Mirrors reset.'), 'Reset returns every mirror to its starting angle and zeroes the rotation count');

  /* ---------- play through the remaining 38 vaults, unlocking in order ---------- */
  let allGood = true, jumpChecked = false, reloadChecked = false, lastTitle = '', lastKicker = '', lastPrimary = '';
  for (let idx = 2; idx < 40; idx++) {
    const val = await page.locator(`${ROOT} [data-pick]`).inputValue();
    if (val !== String(idx)) { allGood = false; ok(false, `expected vault ${idx + 1} active, got ${val}`); break; }
    lv = LEVELS[idx]; mt = meta(lv);
    if (idx === 5 && !reloadChecked) {
      // partial progress then reload
      await mirror(0).click();
      await page.waitForTimeout(90);
      const before = await S();
      const labelBefore = await mirror(0).getAttribute('data-o');
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector(`${ROOT} .lv-mirror`);
      await page.waitForTimeout(140);
      const after = await S();
      ok(after.cur === 5 && after.moves['5'] === before.moves['5'] && after.ori['5'] === before.ori['5'] && after.best['4'] === (await get('state')).best['4'] && (await page.locator(`${ROOT} [data-pick]`).inputValue()) === '5', 'reload restores the current vault, mirror angles, rotation count and records');
      ok((await mirror(0).getAttribute('data-o')) === labelBefore && (await txt('[data-moves]')) === String(before.moves['5']) && (await txt('[data-level]')) === '6/40', 'reload repaints mirror angles and HUD for the saved vault');
      ok((await page.locator(`${ROOT} [data-pick] option:disabled`).count()) === 40 - 6, 'six vaults are unlocked after five clears and they survive reload');
      await page.click(`${ROOT} [data-reset]`);
      await page.waitForTimeout(90);
      reloadChecked = true;
    }
    const cur = (await S()).ori[String(idx)] || lv.o;
    for (let i = 0; i < mt.k; i++) {
      if (cur[i] !== SOL[idx][i]) {
        await mirror(i).click();
        await page.waitForTimeout(45);
      }
    }
    try { await page.waitForSelector(`${ROOT} .result`, { timeout: 2500 }); } catch (e) { allGood = false; ok(false, `vault ${idx + 1} did not open after applying its solution`); break; }
    lastTitle = await overlayTitle();
    lastKicker = await txt(`${ROOT} .result__kicker`);
    lastPrimary = await txt(`${ROOT} .result .btn--primary`);
    const expectTitle = idx === 39 ? 'Every vault is open.' : `Vault ${idx + 1} is open.`;
    if (lastTitle !== expectTitle) { allGood = false; ok(false, `vault ${idx + 1} title was "${lastTitle}"`); break; }
    if (idx < 39) {
      await page.click(`${ROOT} .result .btn--primary`);
      await page.waitForTimeout(110);
    }
    if (idx === 7) {
      // jump back to an opened vault and return to the frontier
      await page.selectOption(`${ROOT} [data-pick]`, '2');
      await page.waitForTimeout(140);
      ok((await txt('[data-level]')) === '3/40' && (await page.locator(`${ROOT} .lv-board.is-hit`).count()) === 1 && (await txt('[data-status]')) === 'Vault 3 · Second angle. The crystal is lit.', 'vault menu jumps back to an opened vault and keeps its solved beam');
      await page.selectOption(`${ROOT} [data-pick]`, '8');
      await page.waitForTimeout(140);
      ok((await txt('[data-level]')) === '9/40' && (await page.locator(`${ROOT} .lv-board.is-hit`).count()) === 0 && (await txt('[data-moves]')) === '0', 'vault menu returns to the unlocked frontier ready to solve');
      jumpChecked = true;
    }
  }
  ok(allGood, 'all 38 remaining vaults open by turning mirrors with real clicks');
  ok(jumpChecked && reloadChecked, 'menu jump and reload checks ran during the playthrough');
  ok(lastTitle === 'Every vault is open.' && lastKicker === 'All 40 vaults open' && lastPrimary === 'Back to vault 1', `vault 40 shows the all-clear overlay (${lastTitle} / ${lastKicker} / ${lastPrimary})`);
  s = await S();
  ok(Object.keys(s.solved).length === 40 && Object.keys(s.best).length === 40 && (await txt('[data-count]')) === '40/40 open', 'all 40 vaults are recorded as open with a fewest-rotation record each');
  await shot('all-clear');
  await page.click(`${ROOT} .result .btn--primary`);
  await page.waitForTimeout(180);
  s = await S();
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && s.cur === 0 && s.ori['0'] === LEVELS[0].o && s.moves['0'] === 0 && (await page.locator(`${ROOT} [data-pick]`).inputValue()) === '0', 'Back to vault 1 replays vault 1 with reset mirrors');
  ok(Object.keys(s.solved).length === 40 && Object.keys(s.best).length === 40 && (await txt('[data-count]')) === '40/40 open', 'replaying keeps all 40 vaults open and every record');

  /* ---------- mobile 390x844 + dark mode ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  f = await fit();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw - f.iw})`);
  ok(f.bottom <= f.vh, `390x844: whole game above the fold (bottom ${f.bottom} / ${f.vh})`);
  ok(f.boardW >= 300 && Math.abs(f.boardW - f.boardH) <= 1 && f.minMirror >= 44, `board fills the panel with touch-sized mirrors (${f.boardW}x${f.boardH}, mirror ${f.minMirror}px)`);
  await shot('mobile');
  await mirror(0).click();
  await page.waitForSelector(`${ROOT} .result`);
  await page.waitForTimeout(160);
  const mfit = await page.evaluate((r) => {
    const g = document.querySelector(r).getBoundingClientRect(), p = document.querySelector(r + ' .result__panel').getBoundingClientRect();
    return { top: Math.round(p.top - g.top), gap: Math.round(g.bottom - p.bottom), vp: Math.round(innerHeight - p.bottom) };
  }, ROOT);
  ok((await overlayTitle()) === 'Vault 1 is open.' && mfit.top >= -1 && mfit.gap >= -1 && mfit.vp >= 0, `tap solves vault 1 on mobile and the overlay fits (${JSON.stringify(mfit)})`);
  await shot('mobile-result');
  await page.locator(`${ROOT} .result .btn--secondary`).click();
  await page.waitForTimeout(150);
  ok((await page.locator(`${ROOT} .result`).count()) === 0 && (await S()).moves['0'] === 0, 'Replay this vault works on mobile');
  await page.evaluate(() => window.scrollTo(0, 0));
  const lightFloor = await page.evaluate((r) => getComputedStyle(document.querySelector(r + ' [data-board]')).backgroundColor, ROOT);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  const darkFloor = await page.evaluate((r) => getComputedStyle(document.querySelector(r + ' [data-board]')).backgroundColor, ROOT);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')) && lightFloor !== darkFloor, `dark theme toggles and the vault palette changes (${lightFloor} to ${darkFloor})`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);

  /* ---------- corrupt saved state falls back cleanly ---------- */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => sessionStorage.setItem('lv-corrupt-next', '1'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('lv-corrupt-next') !== '1') return;
    sessionStorage.removeItem('lv-corrupt-next');
    localStorage.setItem('1up:v1:laser-vault:state', JSON.stringify({ v: 1, cur: 99, ori: { 0: 'zz' }, moves: { 0: -4 }, solved: 'all', best: null }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector(`${ROOT} .lv-mirror`);
  await page.waitForTimeout(150);
  s = await S();
  ok(s.cur === 0 && Object.keys(s.solved).length === 0 && s.ori['0'] === LEVELS[0].o && s.moves['0'] === 0 && (await txt('[data-level]')) === '1/40' && (await txt('[data-moves]')) === '0' && (await txt('[data-best]')) === '–' && (await page.locator(`${ROOT} .result`).count()) === 0, 'corrupt saved state falls back to a fresh vault 1');
  ok((await page.locator(`${ROOT} .lv-mirror`).count()) === 1 && (await txt('[data-count]')) === '0/40 open' && (await page.locator(`${ROOT} [data-pick] option:disabled`).count()) === 39, 'recovered vault 1 renders its mirror and locks the other vaults');
}
