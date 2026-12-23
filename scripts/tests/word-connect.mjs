// Word Connect — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../assets/js/games/word-connect.js', import.meta.url), 'utf8');
const LEVELS = eval(src.match(/var LEVELS = (\[[\s\S]*?\n  \]);/)[1]);

export default async function ({ page, ok, shot }) {
  const get = (k) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:word-connect:' + k) || 'null'), k);
  const set = (k, v) => page.evaluate(([k, v]) => localStorage.setItem('1up:v1:word-connect:' + k, JSON.stringify(v)), [k, v]);
  const state = () => get('state');
  const text = async (sel) => (await page.locator(sel).textContent()).trim();
  const wheelBtns = () => page.locator('[data-wheel] .gwc-ltr');
  const guessText = () => page.locator('[data-guess] .gwc-guess__ch').allTextContents().then((a) => a.join(''));
  const foundCells = () => page.locator('.gwc-cell.is-found').count();
  const revCells = () => page.locator('.gwc-cell.is-rev').count();
  const foundLetters = () => page.locator('.gwc-cell.is-found').allTextContents().then((a) => a.join(''));
  const wheelLetters = async () => (await wheelBtns().evaluateAll((els) => els.map((e) => e.getAttribute('data-ch')))).join('');
  const overlayTitle = async () => ((await page.locator('.result__title').count()) ? (await text('.result__title')) : '');
  async function tapLetter(ch) {
    await page.click(`[data-wheel] .gwc-ltr[data-ch="${ch}"]`);
    await page.waitForTimeout(25);
  }
  async function typeWord(w) { for (const ch of w) await tapLetter(ch); }
  async function submitUi() { await page.click('[data-submit]'); await page.waitForTimeout(60); }
  const counts = (s) => { const m = {}; for (const c of s) m[c] = (m[c] || 0) + 1; return m; };

  /* ---------- level data integrity ---------- */
  ok(LEVELS.length >= 20, `level count is 20+ (${LEVELS.length})`);
  let bad = [];
  let totalTargets = 0, totalBonus = 0;
  const baseSizes = LEVELS.map((l) => l.l.length);
  for (let li = 0; li < LEVELS.length; li++) {
    const lv = LEVELS[li];
    totalTargets += lv.w.length;
    totalBonus += lv.b.length;
    if (!/^[A-Z]{5,7}$/.test(lv.l) || new Set(lv.l).size !== lv.l.length) bad.push(`L${li + 1} letters`);
    if (!lv.l.includes(lv.c)) bad.push(`L${li + 1} centre not in letters`);
    const avail = counts(lv.l);
    const seen = new Set();
    for (const w of lv.w.concat(lv.b)) {
      if (!/^[A-Z]{3,7}$/.test(w)) bad.push(`L${li + 1} ${w} shape`);
      if (!w.includes(lv.c)) bad.push(`L${li + 1} ${w} lacks centre`);
      const need = counts(w);
      for (const ch in need) if ((avail[ch] || 0) < need[ch]) bad.push(`L${li + 1} ${w} overuses ${ch}`);
      if (seen.has(w)) bad.push(`L${li + 1} duplicate ${w}`);
      seen.add(w);
    }
    if (new Set(lv.w).size !== lv.w.length) bad.push(`L${li + 1} duplicate targets`);
    // layout: slots match word lengths, fit the grid, agree on crossings, every cell belongs to a word
    if (lv.pos.length !== lv.w.length) bad.push(`L${li + 1} pos length`);
    const grid = new Map();
    for (let wi = 0; wi < lv.w.length; wi++) {
      const w = lv.w[wi], [r0, c0, d] = lv.pos[wi];
      if (d !== 0 && d !== 1) bad.push(`L${li + 1} ${w} dir`);
      for (let k = 0; k < w.length; k++) {
        const r = r0 + (d === 1 ? k : 0), c = c0 + (d === 0 ? k : 0);
        if (r < 0 || c < 0 || r >= lv.rows || c >= lv.cols) { bad.push(`L${li + 1} ${w} outside`); break; }
        const key = r + ',' + c, prev = grid.get(key);
        if (prev && prev !== w[k]) bad.push(`L${li + 1} ${w} crossing mismatch`);
        grid.set(key, w[k]);
      }
    }
    if (lv.rows > 7 || lv.cols > 10) bad.push(`L${li + 1} grid ${lv.cols}x${lv.rows} too big`);
    if (grid.size < 12) bad.push(`L${li + 1} grid too small`);
    if (lv.w.some((w) => w.length > lv.l.length)) bad.push(`L${li + 1} word longer than wheel`);
  }
  ok(bad.length === 0, `all ${LEVELS.length} levels valid: letters, centre, counts, uniqueness, layout${bad.length ? ' — ' + bad.slice(0, 4).join('; ') : ''}`);
  ok(totalTargets >= 200 && totalBonus >= 100, `target and bonus pools are substantial (${totalTargets} targets, ${totalBonus} bonus words)`);
  ok(baseSizes.slice(0, 6).every((n) => n === 5) && baseSizes.slice(6, 18).every((n) => n === 6) && baseSizes.slice(18).every((n) => n === 7), `wheel size rises 5 → 6 → 7 letters across the levels (${baseSizes.join('')})`);
  const L = LEVELS[0];
  ok(L.l === 'TRAIN' && L.c === 'A' && L.w.includes('TRAIN') && L.w.includes('RAIN') && L.b.includes('RANT'), 'level 1 is the TRAIN wheel with centre A, RAIN/TRAIN targets and bonus words');
  ok(L.w[0] === 'TRAIN' && L.w[0].length === L.l.length, 'longest target uses every wheel letter on level 1');

  /* ---------- fresh start ---------- */
  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:word-connect:')).forEach((k) => localStorage.removeItem(k)); });
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('[data-game="word-connect"]').count()) === 1, 'root element renders');
  ok((await text('[data-level]')) === '1' && (await text('[data-found]')) === `0/${L.w.length}` && (await text('[data-score]')) === '0' && (await text('[data-best]')) === '0', `HUD starts at level 1, 0/${L.w.length}, score 0, best 0`);
  const wl = await wheelLetters();
  ok(wl.length === 5 && wl.split('').sort().join('') === 'AINRT' && wl.includes('A'), `wheel shows the five TRAIN letters (${wl})`);
  ok(await page.locator('[data-wheel] .gwc-ltr.is-centre').getAttribute('data-ch') === 'A', 'centre button is A');
  ok((await page.locator('.gwc-cell').count()) === L.rows * L.cols, `grid renders ${L.rows * L.cols} cells`);
  const filledInitially = await page.locator('.gwc-cell:not(.is-void)').count();
  ok(filledInitially === 22 && (await foundCells()) === 0, `22 playable cells start blank (${filledInitially}); none found`);
  ok((await guessText()) === '' && (await page.locator('.gwc-guess__ph').count()) === 1, 'guess row starts empty with a placeholder');
  let s = await state();
  ok(s && s.v === 1 && s.level === 0 && s.found.length === 0 && s.score === 0 && s.hints === 0 && s.rev.length === L.w.length, 'fresh level state saved');
  await shot('initial');

  /* ---------- tap-to-add and submit ---------- */
  await typeWord('RAIN');
  ok((await guessText()) === 'RAIN', 'tapping R A I N builds RAIN in the guess row');
  ok(await page.locator('[data-wheel] .gwc-ltr[data-ch="R"]').isDisabled(), 'a used letter is disabled until the guess is cleared');
  await submitUi();
  ok((await text('[data-found]')) === `1/${L.w.length}` && (await text('[data-score]')) === '40', 'RAIN fills the board: 1/9 and +40');
  ok((await foundCells()) === 4 && (await foundLetters()) === 'RAIN', `four cells show RAIN (${await foundLetters()})`);
  ok((await text('[data-msg]')).includes('RAIN +40'), 'message confirms RAIN +40');
  ok((await text('[data-best]')) === '40' && (await get('best')) === 40, 'best score saved to localStorage');
  ok((await guessText()) === '', 'guess row clears after a correct word');
  ok(!(await page.locator('[data-wheel] .gwc-ltr[data-ch="R"]').isDisabled()), 'wheel letters re-enable after submit');
  s = await state();
  ok(s.found.join(',') === 'RAIN' && s.score === 40 && s.gain === 40, 'found word and score persisted in state');
  await shot('mid');

  /* ---------- keyboard entry: type, Backspace, Esc, Enter ---------- */
  await page.keyboard.type('trai');
  ok((await guessText()) === 'TRAI', 'typing t r a i appends letters in capitals');
  await page.keyboard.press('Backspace');
  ok((await guessText()) === 'TRA', 'Backspace removes the last letter');
  await page.keyboard.press('Escape');
  ok((await guessText()) === '' && (await page.locator('.gwc-guess__ph').count()) === 1, 'Esc clears the guess');
  await page.keyboard.type('train');
  ok((await guessText()) === 'TRAIN', 'keyboard types TRAIN');
  // a sixth letter cannot be added once all five wheel letters are used
  await page.keyboard.press('t');
  ok((await guessText()) === 'TRAIN', 'wheel of five cannot hold a sixth letter');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  ok((await text('[data-found]')) === `2/${L.w.length}` && (await text('[data-score]')) === '90', 'Enter submits TRAIN: 2/9 and 90 total (+50)');
  ok((await foundCells()) === 9, 'TRAIN fills five new cells (9 filled with the shared R and A)');
  ok((await page.locator('[data-del]').count()) === 1, 'delete button present');

  /* ---------- invalid attempts, too short, already found ---------- */
  const before = await foundCells();
  await typeWord('AIT');
  await submitUi();
  ok((await guessText()) === '' && (await page.locator('.gwc-guess.is-bad').count()) === 1, 'invalid word shakes and clears the guess');
  await page.waitForTimeout(320);
  ok((await page.locator('.gwc-guess.is-bad').count()) === 0, 'shake state clears itself after the animation');
  ok((await text('[data-msg]')).includes('AIT is not on this board'), `invalid word is named in the message (${await text('[data-msg]')})`);
  ok((await text('[data-score]')) === '90' && (await foundCells()) === before, 'invalid word costs nothing and changes no cells');
  ok((await foundCells()) === 9, 'board unchanged after rejection');
  await typeWord('AT');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  ok((await text('[data-score]')) === '90' && (await guessText()) === '' && (await text('[data-msg]')).includes('AT is not on this board'), 'two-letter word is rejected');
  await page.keyboard.type('rain');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  ok((await text('[data-msg]')).includes('Already found: RAIN') && (await text('[data-score]')) === '90', 'repeating a found word says so and scores nothing');

  /* ---------- bonus word ---------- */
  await typeWord('RANT');
  await submitUi();
  ok((await text('[data-score]')) === '98', 'bonus RANT scores 2 per letter (+8 → 98)');
  ok((await text('[data-msg]')) === 'Bonus word +8', 'message reads Bonus word +8');
  ok((await page.locator('.toast').count()) >= 1 && (await text('.toast')).includes('Bonus word RANT +8'), `toast announces Bonus word RANT +8 (${await text('.toast')})`);
  ok((await foundCells()) === 9 && (await text('[data-found]')) === `2/${L.w.length}`, 'bonus word does not fill grid slots or change words found');
  s = await state();
  ok(s.bonus.join(',') === 'RANT' && s.score === 98, 'bonus word saved in state');
  await typeWord('RANT');
  await submitUi();
  ok((await text('[data-score]')) === '98' && (await text('[data-msg]')).includes('Already found: RANT'), 'bonus word cannot be scored twice');
  await page.waitForTimeout(2300);
  await shot('bonus');

  /* ---------- hints ---------- */
  const revBefore = await revCells();
  await page.click('[data-hint]');
  await page.waitForTimeout(60);
  ok((await text('[data-hints]')) === '2' && (await state()).hints === 1, 'first hint uses one of three (2 left)');
  const revAfter = await revCells();
  ok(revAfter === revBefore + 1, `hint reveals a new hidden letter in the grid (${revBefore} → ${revAfter} visible cells)`);
  ok((await text('[data-msg]')).startsWith('Hint: one letter of a'), `hint message shown (${await text('[data-msg]')})`);
  const revInfo = await page.evaluate(() => [...document.querySelectorAll('.gwc-cell.is-rev')].map((e) => e.textContent));
  ok(revInfo.length === revAfter && revInfo.every((c) => /^[A-Z]$/.test(c)), `revealed cells show letters (${revInfo.join('')})`);
  await page.click('[data-hint]');
  await page.click('[data-hint]');
  await page.waitForTimeout(60);
  ok((await text('[data-hints]')) === '0' && (await revCells()) === revBefore + 3, `three hints each reveal a new grid letter (${revBefore} → ${await revCells()} visible cells)`);
  ok(await page.locator('[data-hint]').isDisabled(), 'hint button disables at zero');
  s = await state();
  const revTotal = s.rev.reduce((a, r) => a + r.length, 0);
  const revCellsAtHint = await revCells();
  ok(s.hints === 3 && revTotal === 3, 'three revealed positions saved (positions may overlap at crossings)');
  ok(s.rev.every((arr, wi) => (s.found.indexOf(L.w[wi]) === -1 ? true : arr.length === 0)), 'found words carry no hint marks');
  ok(s.found.every((w) => !s.rev[L.w.indexOf(w)].length), 'no hint was spent on an already-found word');
  // the revealed letters must correspond to actual unfound target words
  let revValid = true;
  s.rev.forEach((arr, wi) => arr.forEach((p) => { revValid = revValid && p >= 0 && p < L.w[wi].length && s.found.indexOf(L.w[wi]) === -1; }));
  ok(revValid, 'every revealed position belongs to a real unfound target word');
  await shot('hint');

  /* ---------- reload persistence ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-score]')) === '98' && (await text('[data-found]')) === `2/${L.w.length}` && (await text('[data-hints]')) === '0', 'reload restores score, words found and hints left');
  ok((await foundCells()) === 9 && (await revCells()) === revCellsAtHint, `reload repaints found (9) and revealed (${revCellsAtHint}) cells`);
  ok(await page.locator('[data-hint]').isDisabled(), 'exhausted hint button stays disabled after reload');
  ok((await text('[data-level]')) === '1' && (await guessText()) === '', 'reload keeps level and clears any half-typed guess');

  /* ---------- restart level ---------- */
  await page.click('[data-restart]');
  await page.waitForTimeout(80);
  ok((await text('[data-found]')) === `0/${L.w.length}` && (await text('[data-score]')) === '0' && (await foundCells()) === 0 && (await revCells()) === 0, 'Restart clears the board, hints and points scored on the level');
  ok((await text('[data-hints]')) === '3' && !(await page.locator('[data-hint]').isDisabled()), 'Restart returns three hints');
  ok((await text('[data-best]')) === '98', 'Restart keeps the best score');
  s = await state();
  ok(s.found.length === 0 && s.bonus.length === 0 && s.score === 0 && s.gain === 0, 'restarted level state saved');

  /* ---------- near-complete saved state → level-complete overlay ---------- */
  const mkState = (li, found, extra = {}) => {
    const lv = LEVELS[li];
    const rev = lv.w.map(() => []);
    return Object.assign({ v: 1, level: li, score: 0, gain: 0, found, bonus: [], rev, hints: 0 }, extra);
  };
  const near = L.w.filter((w) => w !== 'TAR');
  await set('state', mkState(0, near, { score: 300, gain: 300, bonus: ['RANT'], hints: 1 }));
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-found]')) === `8/${L.w.length}` && (await text('[data-score]')) === '300' && (await foundCells()) === 21, `near-complete state restores 8/9 with 21 cells (${await foundCells()})`);
  ok((await overlayTitle()) === '', 'no overlay before the last word');
  await typeWord('TAR');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(650);
  ok((await text('[data-found]')) === `9/${L.w.length}` && (await foundCells()) === 22, 'last word TAR fills the final cell');
  ok((await overlayTitle()) === 'Board filled.', `level-complete overlay opens (${await overlayTitle()})`);
  ok((await text('.result__kicker')).toLowerCase().includes('level 1 of 24 cleared'), `overlay kicker names the level (${await text('.result__kicker')})`);
  const stats = (await page.locator('.result__stat').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok(stats.length === 4 && stats[0].includes('30') && stats[1].includes('330') && stats[2].includes('330') && stats[3].includes('9 / 9'), `overlay stats: level score, total, best, words (${stats.join(' / ')})`);
  ok((await text('.result__text')).includes('1 bonus word') && (await text('.result__text')).includes('Hints used: 1'), 'overlay text counts bonus words and hints used');
  ok((await text('.result .btn--primary')) === 'Next level', 'primary action is Next level');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('btn--primary')), 'overlay focuses its primary action');
  ok((await get('best')) === 330, 'new best total saved');
  await shot('win');

  /* ---------- Next level ---------- */
  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.level === 1 && s.found.length === 0 && s.hints === 0, 'Next level closes the overlay and loads level 2');
  ok((await text('[data-level]')) === '2' && (await text('[data-found]')) === `0/${LEVELS[1].w.length}` && (await text('[data-score]')) === '330' && (await text('[data-best]')) === '330', 'level 2 HUD: 0 words, score carries over at 330, best 330');
  ok((await wheelLetters()).length === 5 && (await wheelLetters()).split('').sort().join('') === LEVELS[1].l.split('').sort().join('') && (await foundCells()) === 0 && (await revCells()) === 0, 'level 2 renders its own wheel and a clean board');
  ok((await get('maxLevel')) === 1, 'highest level reached saved (level 2 = index 1)');
  ok((await text('[data-hints]')) === '3' && !(await page.locator('[data-hint]').isDisabled()), 'hints reset on the new level');

  /* ---------- reload keeps level 2, then Replay level rollback ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-level]')) === '2' && (await text('[data-score]')) === '330', 'reload stays on level 2 with score 330');
  const lv2 = LEVELS[1];
  const lv2Rest = lv2.w.filter((w) => w !== lv2.w[0]);
  await set('state', mkState(1, lv2Rest, { score: 500, gain: 170, hints: 2 }));
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-found]')) === `${lv2Rest.length}/${lv2.w.length}`, 'crafted level 2 state restores');
  await page.keyboard.type(lv2.w[0].toLowerCase());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(650);
  ok((await overlayTitle()) === 'Board filled.', 'level 2 completes with its longest word');
  await shot('win2');
  await page.click('.result .btn--secondary');
  await page.waitForTimeout(160);
  s = await state();
  ok((await page.locator('.result').count()) === 0 && s.level === 1 && s.found.length === 0 && s.score === 330 && s.gain === 0, `Replay level keeps the level and rolls back its points (score ${s.score})`);
  ok((await text('[data-level]')) === '2' && (await text('[data-found]')) === `0/${lv2.w.length}` && (await text('[data-score]')) === `${500 - 170}` && (await foundCells()) === 0, 'replayed level 2 shows a clean board at score 330');
  ok((await text('[data-best]')) !== '0' && (await get('best')) >= 500, 'best score is not lowered by replaying');

  /* ---------- final level wrap (Start over) ---------- */
  const lastIdx = LEVELS.length - 1;
  const lastLv = LEVELS[lastIdx];
  const lastRest = lastLv.w.filter((w) => w !== lastLv.w[0]);
  await set('state', mkState(lastIdx, lastRest, { score: 2500, gain: 500, hints: 0 }));
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-level]')) === String(lastIdx + 1) && (await text('[data-found]')) === `${lastRest.length}/${lastLv.w.length}`, `last level (${lastIdx + 1}) restores from saved state`);
  await typeWord(lastLv.w[0]);
  await submitUi();
  await page.waitForTimeout(650);
  const lastWordPts = lastLv.w[0].length * 10;
  ok((await overlayTitle()) === 'Final board filled.', `finishing level ${lastIdx + 1} shows the final overlay (${await overlayTitle()})`);
  ok((await text('.result .btn--primary')) === 'Start over', 'final overlay offers Start over');
  await shot('final');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  s = await state();
  ok(s.level === 0 && s.score === 0 && s.found.length === 0 && (await text('[data-level]')) === '1' && (await text('[data-score]')) === '0', 'Start over begins a fresh run at level 1 with score 0');
  ok((await get('best')) >= 2500 + lastWordPts, `best keeps the finished run total (${await get('best')})`);
  ok((await get('maxLevel')) === lastIdx, 'highest level reached stays recorded');

  /* ---------- corrupt saved state falls back to a clean level 1 ---------- */
  for (const badState of [
    { v: 1, level: 0, score: 10, gain: 10, found: ['NOPE'], bonus: [], rev: L.w.map(() => []), hints: 0 },
    { v: 1, level: 0, score: 10, gain: 10, found: ['RAIN', 'RAIN'], bonus: [], rev: L.w.map(() => []), hints: 0 },
    { v: 1, level: 99, score: 10, gain: 10, found: [], bonus: [], rev: [], hints: 0 },
    { v: 1, level: 0, score: 10, gain: 10, found: [], bonus: [], rev: [], hints: 9 },
    { v: 1, level: 0, score: 10, gain: 99, found: [], bonus: [], rev: L.w.map(() => []), hints: 0 },
    'junk',
  ]) {
    await set('state', badState);
    await page.reload({ waitUntil: 'networkidle' });
    s = await state();
    ok((await page.locator('[data-game="word-connect"]').count()) === 1 && s.level === 0 && s.found.length === 0 && (await text('[data-found]')) === `0/${L.w.length}` && (await text('[data-score]')) === '0', `invalid saved state rejected cleanly (${JSON.stringify(badState).slice(0, 34)})`);
  }
  ok((await get('best')) >= 2500, 'best survives corrupt state recovery');

  /* ---------- hint prefers the longest unfound word (fresh 7-letter board) ---------- */
  const li7 = LEVELS.findIndex((lv) => lv.l.length === 7);
  await set('state', mkState(li7, [], { score: 0, gain: 0 }));
  await page.reload({ waitUntil: 'networkidle' });
  ok((await text('[data-level]')) === String(li7 + 1) && (await text('[data-hints]')) === '3' && LEVELS[li7].l.length === 7, `fresh level ${li7 + 1} (7-letter wheel) loads for the hint check`);
  await page.click('[data-hint]');
  await page.waitForTimeout(60);
  s = await state();
  ok(s.rev[0].length === 1 && LEVELS[li7].w[0].length === 7 && s.rev.slice(1).every((a) => a.length === 0), `hint reveals one letter of the longest word ${LEVELS[li7].w[0]} first`);
  await shot('level7');
  await page.click('[data-restart]');
  await page.waitForTimeout(60);
  ok((await text('[data-hints]')) === '3' && (await revCells()) === 0, 'restart clears the revealed letter and restores hints');

  /* ---------- desktop 1280×800 fold + dark theme ---------- */
  await set('state', mkState(0, ['RAIN', 'AIR', 'RAT'], { score: 110, gain: 110 }));
  await page.reload({ waitUntil: 'networkidle' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollTo(0, 0));
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-connect"]');
    const r = root.getBoundingClientRect();
    const b = root.querySelector('.gwc-board').getBoundingClientRect();
    const w = root.querySelector('.gwc-wheel').getBoundingClientRect();
    const ltr = root.querySelector('.gwc-ltr').getBoundingClientRect();
    const cells = [...root.querySelectorAll('.gwc-cell:not(.is-void)')].map((e) => e.getBoundingClientRect());
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight, cell: +cells[0].height.toFixed(1), boardW: Math.round(b.width), wheelD: Math.round(w.width), ltrD: Math.round(ltr.width) };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh})`);
  ok(lap.cell >= 26 && lap.wheelD >= 190 && lap.ltrD >= 44, `desktop sizing comfortable: cells ${lap.cell}px, wheel ${lap.wheelD}px, letters ${lap.ltrD}px`);
  ok(await page.locator('.gwc-stage.is-wide').count() === 1, 'desktop uses the side-by-side stage (grid beside wheel)');
  await shot('laptop');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const contrast = await page.evaluate(() => {
    const el = document.querySelector('.gwc-ltr.is-centre');
    const cs = getComputedStyle(el);
    const c = document.createElement('canvas').getContext('2d');
    const rgb = (v) => { c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (arr) => { const a = arr.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const l1 = lum(rgb(cs.color)), l2 = lum(rgb(cs.backgroundColor));
    const cell = document.querySelector('.gwc-cell.is-found'), ccs = getComputedStyle(cell);
    const l3 = lum(rgb(ccs.color)), l4 = lum(rgb(ccs.backgroundColor));
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    return { centre: +ratio(l1, l2).toFixed(2), found: +ratio(l3, l4).toFixed(2) };
  });
  ok(contrast.centre >= 4.5 && contrast.found >= 4.5, `dark-mode text contrast holds (centre ${contrast.centre}:1, filled cell ${contrast.found}:1)`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);

  /* ---------- mobile 390×844 ---------- */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="word-connect"]');
    const r = root.getBoundingClientRect();
    const q = (s) => root.querySelector(s).getBoundingClientRect();
    const b = q('.gwc-board'), w = q('.gwc-wheel'), st = q('.gwc-stage');
    const ltrs = [...root.querySelectorAll('.gwc-ltr')].map((e) => e.getBoundingClientRect());
    const cells = [...root.querySelectorAll('.gwc-cell:not(.is-void)')].map((e) => e.getBoundingClientRect());
    const ctrls = [q('.gwc-del'), q('.gwc-guess'), q('.gwc-submit'), q('[data-hint]'), q('[data-restart]')];
    const overlap = (a, b2) => !(a.right <= b2.left + 0.5 || a.left >= b2.right - 0.5 || a.bottom <= b2.top + 0.5 || a.top >= b2.bottom - 0.5);
    let collide = 0;
    for (let i = 0; i < ltrs.length; i++) for (let j = i + 1; j < ltrs.length; j++) if (overlap(ltrs[i], ltrs[j])) collide++;
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight, top: Math.round(r.top + window.scrollY),
      boardBottom: Math.round(b.bottom), wheelBottom: Math.round(w.bottom), stageBottom: Math.round(st.bottom),
      cell: +cells[0].height.toFixed(1), cellW: +cells[0].width.toFixed(1), boardW: Math.round(b.width), wheelD: Math.round(w.width),
      minLtr: Math.round(Math.min(...ltrs.map((x) => x.width))), minCtrl: Math.round(Math.min(...ctrls.map((x) => x.height))),
      wheelInRoot: w.left >= r.left - 1 && w.right <= r.right + 1, collide,
      boardInStage: b.left >= st.left && b.right <= st.right + 0.5, cellInsideBoard: cells.every((c) => c.left >= b.left - 0.6 && c.right <= b.right + 0.6 && c.top >= b.top - 0.6 && c.bottom <= b.bottom + 0.6),
    };
  });
  ok(mob.overflow <= 0, `no horizontal overflow at 390×844 (${mob.overflow})`);
  ok(mob.bottom <= mob.vh, `whole game above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh}, top ${mob.top})`);
  ok(mob.cell >= 24 && mob.cell === mob.cellW && mob.cellInsideBoard && mob.boardInStage, `grid cells are square and fit the board on mobile (${mob.cell}px, board ${mob.boardW}px)`);
  ok(mob.minLtr >= 44 && mob.collide === 0 && mob.wheelInRoot, `wheel letters are 44px+ and do not overlap (${mob.minLtr}px, wheel ${mob.wheelD}px)`);
  ok(mob.minCtrl >= 36, `controls stay tappable on mobile (min ${mob.minCtrl}px)`);
  ok(mob.wheelBottom < mob.stageBottom && mob.boardBottom < mob.wheelBottom, 'board, guess row, wheel and message stack in order inside the stage');
  ok(await page.locator('.gwc-stage.is-wide').count() === 0, 'mobile stacks the board above the wheel');
  await shot('mobile');

  /* ---------- play on mobile: tap letters, finish the level ---------- */
  const mobileTargets = L.w.filter((w) => w !== 'RAIN' && w !== 'AIR' && w !== 'RAT');
  for (const w of mobileTargets) {
    await typeWord(w);
    await submitUi();
  }
  ok((await text('[data-found]')) === `${L.w.length}/${L.w.length}` && (await foundCells()) === 22, 'all nine level-1 words found by tapping the wheel on mobile');
  await page.waitForTimeout(650);
  ok((await overlayTitle()) === 'Board filled.', 'level-complete overlay opens on mobile');
  const fit = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    const g = document.querySelector('[data-game="word-connect"]').getBoundingClientRect();
    return { top: Math.round(p.top - g.top), gap: Math.round(g.bottom - p.bottom), vh: Math.round(window.innerHeight - p.bottom) };
  });
  ok(fit.top >= -1 && fit.gap >= -1 && fit.vh >= 0, `result panel fits inside the game on mobile (${JSON.stringify(fit)})`);
  await shot('mobile-win');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'no horizontal overflow with the overlay open');
  await page.click('.result .btn--primary');
  await page.waitForTimeout(160);
  ok((await text('[data-level]')) === '2' && (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'Next level works on mobile without overflow');
}
