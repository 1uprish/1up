// Per-game test module: Waffle. Runs inside the WIP harness (and later `npm run test`).
// Contract: export default async function ({ page, ok, shot, url, slug }).
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DATA_FILE = fileURLToPath(new URL('../../assets/data/waffle.json', import.meta.url));
const DAY0 = Date.UTC(2026, 0, 1) / 86400000;
const MAX_SWAPS = 15;
const CLS = ['is-no', 'is-near', 'is-ok'];
const MARK = ['✕', '↔', '✓'];

/* ---------- independent geometry + reference rules ---------- */
const CELLS = [], SLOT = [], WORDS = [];
for (let i = 0; i < 25; i++) SLOT.push(-1);
for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
  if (r % 2 === 1 && c % 2 === 1) continue;
  SLOT[r * 5 + c] = CELLS.length;
  CELLS.push([r, c]);
}
for (let r = 0; r < 5; r += 2) WORDS.push([0, 1, 2, 3, 4].map((c) => SLOT[r * 5 + c]));
for (let c = 0; c < 5; c += 2) WORDS.push([0, 1, 2, 3, 4].map((r) => SLOT[r * 5 + c]));
const K = (r, c) => SLOT[r * 5 + c];

function solveWords(words) {
  let s = '';
  for (const [r, c] of CELLS) s += r % 2 === 0 ? words[r / 2][c] : words[3 + c / 2][r];
  return s;
}
// 2 green, 1 yellow (needed elsewhere in a word through the tile), 0 grey. Per-word counts, greens first.
function refMarks(board, sol) {
  const out = new Array(21).fill(0), yellow = new Array(21).fill(false);
  for (let k = 0; k < 21; k++) out[k] = board[k] === sol[k] ? 2 : 0;
  for (const word of WORDS) {
    const need = {};
    for (const k of word) if (out[k] !== 2) need[sol[k]] = (need[sol[k]] || 0) + 1;
    for (const k of word) {
      if (out[k] === 2) continue;
      const ch = board[k];
      if (need[ch] > 0) { need[ch]--; yellow[k] = true; }
    }
  }
  for (let k = 0; k < 21; k++) out[k] = out[k] === 2 ? 2 : yellow[k] ? 1 : 0;
  return out;
}
function shareGrid(marks) {
  const lines = [];
  for (let r = 0; r < 5; r++) {
    let line = '';
    for (let c = 0; c < 5; c++) {
      const k = K(r, c);
      line += k < 0 ? '⬛' : ['⬜', '🟨', '🟩'][marks[k]];
    }
    lines.push(line);
  }
  return lines.join('\n');
}
function hash32(n) {
  n = n | 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n ^= n >>> 16;
  return n >>> 0;
}
function dailyIndexFor(day, count) {
  let i = hash32(DAY0) % count;
  for (let d = DAY0 + 1; d <= day; d++) {
    let x = hash32(d) % count;
    if (x === i) x = (x + 1) % count;
    i = x;
  }
  return i;
}
const swapStr = (s, a, b) => { const x = s.split(''); [x[a], x[b]] = [x[b], x[a]]; return x.join(''); };
const sortStr = (s) => s.split('').sort().join('');

export default async function ({ page, ok, shot }) {
  /* ======================= A. bundled waffle data ======================= */
  const size = statSync(DATA_FILE).size;
  ok(size <= 110 * 1024, `waffle.json is ${(size / 1024).toFixed(1)} KB (limit 110 KB)`);
  const data = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
  const puzzles = (data.puzzles || []).map((p) => {
    const words = String(p.w || '').toLowerCase().trim().split(/\s+/);
    return { words, sol: solveWords(words), s: p.s };
  });
  ok(puzzles.length >= 30, `at least 30 curated waffles (${puzzles.length})`);
  let badWords = 0, badInterlock = 0, badScramble = 0, solvedScrambles = 0, shortPuzzles = 0;
  for (const pz of puzzles) {
    if (pz.words.length !== 6 || pz.words.some((w) => !/^[a-z]{5}$/.test(w))) badWords++;
    if (new Set(pz.words).size !== 6) shortPuzzles++;
    for (let j = 0; j < 3; j++) for (let r = 0; r < 5; r++) {
      if (r % 2 === 0 && pz.words[3 + j][r] !== pz.words[r / 2][2 * j]) badInterlock++;
    }
    if (!/^[a-z]{21}$/.test(pz.s) || sortStr(pz.s) !== sortStr(pz.sol)) badScramble++;
    if (pz.s === pz.sol) solvedScrambles++;
  }
  ok(badWords === 0, 'every waffle has six five-letter words');
  ok(shortPuzzles === 0, 'the six words in each waffle are distinct');
  ok(badInterlock === 0, 'all crossing letters match between the three across and three down words');
  ok(badScramble === 0, 'every starting scramble is a 21-letter anagram of its solution');
  ok(solvedScrambles === 0, 'no scramble starts solved');
  const S0 = puzzles[0].sol, S1 = puzzles[1].sol, S2 = puzzles[2].sol;
  ok(puzzles[0].words.join(' ') === 'hotel least other hello teach later' && S0 === 'hoteleealeastlceother', 'hand-checked board 1: hotel/least/other across, hello/teach/later down');
  // Reference colour rules: duplicates are count-based per word, greens first.
  // Swap two tiles of the solved board -> both should be yellow only if their words still need the letter.
  {
    const board = swapStr(S0, K(0, 0), K(0, 1));                           // H O -> O H in row 1
    const m = refMarks(board, S0);
    ok(m[K(0, 0)] === 1 && m[K(0, 1)] === 1, 'hand case: swapping two tiles inside a word makes both yellow');
    ok(m[K(0, 2)] === 2 && m[K(2, 0)] === 2, 'untouched tiles stay green');
  }

  /* ======================= page helpers ======================= */
  const day = await page.evaluate(() => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); });
  const puzzleNo = day - DAY0 + 1;
  const dailyIdx = dailyIndexFor(day, puzzles.length);
  const setStore = (key, val) => page.evaluate(([k, v]) => localStorage.setItem('1up:v1:waffle:' + k, JSON.stringify(v)), [key, val]);
  const getStore = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:waffle:' + k) || 'null'), key);
  async function boot() {
    await page.waitForFunction(() => {
      const tiles = document.querySelectorAll('.waffle-tile');
      if (tiles.length !== 21) return false;
      return (tiles[0].querySelector('.waffle-tile__ch').textContent || '').length === 1;
    }, { timeout: 5000 });
  }
  async function reload() {
    await page.reload({ waitUntil: 'networkidle' });
    await boot();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(60);
  }
  const tile = (k) => page.locator(`.waffle-tile[data-k="${k}"]`);
  const clickTile = async (k) => { await tile(k).click(); };
  const boardLetters = () => page.evaluate(() => Array.from(document.querySelectorAll('.waffle-tile')).sort((a, b) => Number(a.getAttribute('data-k')) - Number(b.getAttribute('data-k'))).map((t) => t.querySelector('.waffle-tile__ch').textContent));
  const tileState = (k) => page.evaluate((k) => {
    const t = document.querySelector(`.waffle-tile[data-k="${k}"]`);
    return { cls: t.className, mk: t.querySelector('.waffle-tile__mk').textContent, pressed: t.getAttribute('aria-pressed'), label: t.getAttribute('aria-label'), disabled: t.disabled };
  }, k);
  const allTiles = () => page.evaluate(() => Array.from(document.querySelectorAll('.waffle-tile')).sort((a, b) => Number(a.getAttribute('data-k')) - Number(b.getAttribute('data-k'))).map((t) => ({ cls: t.className, mk: t.querySelector('.waffle-tile__mk').textContent, ch: t.querySelector('.waffle-tile__ch').textContent, label: t.getAttribute('aria-label'), disabled: t.disabled })));
  const marksDom = async () => (await allTiles()).map((t) => CLS.findIndex((c) => t.cls.split(' ').includes(c)));
  const hud = () => page.evaluate(() => ({
    left: document.querySelector('[data-left]').textContent,
    streak: document.querySelector('[data-streak]').textContent,
    cap: document.querySelector('[data-cap]').textContent,
    best: document.querySelector('[data-best]').textContent,
    msg: document.querySelector('[data-msg]').textContent,
    resetDisabled: document.querySelector('[data-reset]').disabled,
    shareHidden: document.querySelector('[data-share]').hidden,
    newHidden: document.querySelector('[data-new]').hidden,
    revealHidden: document.querySelector('[data-reveal]').hidden
  }));
  const overlay = () => page.evaluate(() => {
    const r = document.querySelector('.waffle-overlay .result');
    if (!r) return null;
    return {
      kicker: r.querySelector('.result__kicker') && r.querySelector('.result__kicker').textContent,
      title: r.querySelector('.result__title').textContent,
      text: r.querySelector('.result__text') ? r.querySelector('.result__text').textContent : '',
      stats: Array.from(r.querySelectorAll('.result__stat')).map((s) => [s.querySelector('dt').textContent, s.querySelector('dd').textContent]),
      actions: Array.from(r.querySelectorAll('.result__actions .btn')).map((b) => b.textContent)
    };
  });
  const fit = () => page.evaluate(() => {
    const g = document.querySelector('[data-game="waffle"]').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, top: Math.round(g.top), bottom: Math.round(g.bottom), ih: window.innerHeight };
  });
  async function stubClipboard() {
    await page.evaluate(() => {
      window.__copied = null;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } });
    });
  }
  const dailyState = (idx, board, left, used, extra = {}) => Object.assign({ day, idx, board, start: puzzles[idx].s, left, used, status: 'playing', share: '' }, extra);

  /* ======================= B. initial state @ 1280x800 ======================= */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await reload();
  ok(await page.locator('[data-game="waffle"]').count() === 1, 'root renders');
  ok(await page.locator('.waffle-board > *').count() === 25, '5x5 board: 25 cells including the four holes');
  ok(await page.locator('.waffle-hole').count() === 4, 'four holes at the odd row/column intersections');
  ok(await page.locator('.waffle-tile').count() === 21, '21 letter tiles on the board');
  ok(await page.locator('.waffle-legend li').count() === 3, 'legend explains green, yellow and grey tiles');
  const h0 = await hud();
  ok(h0.left === '15' && h0.streak === '0' && h0.cap === `Daily #${puzzleNo}` && h0.best === 'Best · –', `fresh HUD: 15 swaps, streak 0, Daily #${puzzleNo}, no best (${JSON.stringify(h0)})`);
  ok(h0.resetDisabled === true && h0.shareHidden === true && h0.newHidden === true && h0.revealHidden === true, 'Reset disabled at start; Share, Solution and New hidden in Daily');
  const st0 = await getStore('daily');
  ok(st0.idx === dailyIdx, 'daily puzzle index derives from the local date');
  ok(st0.board === puzzles[dailyIdx].s && st0.start === puzzles[dailyIdx].s && st0.left === 15 && st0.used === 0 && st0.status === 'playing', 'daily state persisted with the stored scramble');
  ok(puzzles[dailyIdx].sol !== puzzles[dailyIndexFor(day + 1, puzzles.length)] && dailyIndexFor(day, puzzles.length) !== dailyIndexFor(day + 1, puzzles.length), 'next day serves a different waffle');
  let adjSame = 0;
  for (let d = day; d < day + 40; d++) if (dailyIndexFor(d, puzzles.length) === dailyIndexFor(d + 1, puzzles.length)) adjSame++;
  ok(adjSame === 0, 'no consecutive daily repeats over 40 days');
  const f0 = await fit();
  ok(f0.sw <= f0.iw && f0.top >= 0 && f0.bottom <= f0.ih, `fits 1280x800 without scrolling (${f0.top}-${f0.bottom} in 0-${f0.ih})`);
  const tb0 = await tile(0).boundingBox();
  ok(tb0.width >= 52, `desktop tiles are ${tb0.width.toFixed(1)}px square`);
  const letters0 = await boardLetters();
  ok(letters0.join('') === puzzles[dailyIdx].s.toUpperCase(), 'board shows the starting scramble');
  await shot('initial');

  /* ======================= C. colour rules (combinations, crossings, duplicates) ======================= */
  await setStore('daily', dailyState(0, S0, 15, 0));
  await reload();
  let mDom = await marksDom();
  ok(mDom.join('') === '2'.repeat(21), 'finished grid: all 21 tiles green');
  ok((await allTiles()).every((t) => t.mk === '✓' && t.disabled === true), 'won board shows ✓ marks and locks tiles');
  ok((await overlay()) !== null, 'solved saved state opens the win overlay');
  await page.click('.waffle-overlay .btn--primary');   // Share result → closes overlay (clipboard may be unavailable, still closes)
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);

  const boards = [
    S0.split('').reverse().join(''),
    S0.slice(7) + S0.slice(0, 7),
    swapStr(S0, K(0, 0), K(0, 1)),
    swapStr(swapStr(S0, K(0, 0), K(4, 4)), K(0, 3), K(3, 0)),
    S0.split('').sort().join('')
  ];
  for (let bi = 0; bi < boards.length; bi++) {
    const bd = boards[bi];
    await setStore('daily', dailyState(0, bd, 15, 0));
    await reload();
    mDom = await marksDom();
    const exp = refMarks(bd, S0);
    const marksOk = (await allTiles()).every((t, k) => t.mk === MARK[exp[k]] && t.cls.split(' ').includes(CLS[exp[k]]) && t.label.includes(['not needed here', 'needed elsewhere in a word here', 'in place'][exp[k]]));
    ok(mDom.join('') === exp.join('') && marksOk, `board ${bi + 1} colours + marks match the per-word rules (${exp.join('')})`);
  }
  // A crossing tile is yellow when either word through it needs the letter.
  {
    // Swap the crossing H at (0,0) (HOTEL + HELLO) with the crossing L at (2,0) (LEAST + HELLO).
    // (0,0)=L is needed elsewhere by HOTEL, and (2,0)=H is needed elsewhere by HELLO, so both turn yellow.
    const bd = swapStr(S0, K(0, 0), K(2, 0));
    ok(refMarks(bd, S0)[K(0, 0)] === 1 && refMarks(bd, S0)[K(2, 0)] === 1, 'hand case: swapped crossing letters are yellow in the words that need them');
    // A crossing tile that is green can still be "not needed" for the other word without losing its green.
    ok(refMarks(S0, S0).every((m) => m === 2), 'solved crossings are green for both words');
  }
  // Duplicate letters: puzzle 4 (fired given three / fight river dance) repeats I, R and E across its words.
  {
    const S3 = puzzles[3].sol;
    const bd = swapStr(S3, 0, 1);
    const exp = refMarks(bd, S3);
    await setStore('daily', dailyState(3, bd, 15, 0));
    await reload();
    ok((await marksDom()).join('') === exp.join(''), `duplicate-letter waffle marks match (${exp.join('')})`);
  }

  /* ======================= D. tap-to-swap, win, stars, share, reload ======================= */
  const a = 0, b = S0[0] !== S0[4] ? 4 : 1;              // two tiles with different letters
  const near0 = swapStr(S0, a, b);
  ok(near0 !== S0 && near0 !== puzzles[0].s, 'near-solved fixture is neither solved nor the scramble');
  await setStore('daily', dailyState(0, near0, 6, 9));
  await setStore('statsDay', -5);
  await reload();
  const hInit = await hud();
  ok(hInit.left === '6' && hInit.msg === '', 'mid-game HUD shows 6 swaps left with a quiet hint line');
  await clickTile(a);
  const selA = await tileState(a);
  ok(selA.cls.includes('is-sel') && selA.pressed === 'true' && selA.label.includes('Selected'), 'first tap selects the tile (ring + aria-pressed + label)');
  ok((await hud()).msg.includes('Tile selected'), 'hint explains the pending selection');
  ok((await getStore('daily')).used === 9, 'selecting a tile does not use a swap');
  await clickTile(b);
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  const ovWin = await overlay();
  ok(ovWin.kicker === `Daily #${puzzleNo}` && ovWin.title === 'Five stars.', `win overlay: ${ovWin.kicker} / ${ovWin.title}`);
  ok(ovWin.text.includes('Across: HOTEL · LEAST · OTHER.') && ovWin.text.includes('Down: HELLO · TEACH · LATER.'), 'win overlay reveals the six words');
  ok(ovWin.stats.some((r) => r[0] === 'Swaps used' && r[1] === '10') && ovWin.stats.some((r) => r[0] === 'Stars' && r[1] === '★★★★★') && ovWin.stats.some((r) => r[0] === 'Streak' && r[1] === '1'), `win overlay stats (${JSON.stringify(ovWin.stats)})`);
  ok(ovWin.actions.join('|') === 'Share result|Play practice', 'win overlay actions: Share result then Play practice');
  const stWin = await getStore('daily');
  ok(stWin.status === 'won' && stWin.board === S0 && stWin.used === 10 && stWin.left === 5, 'won state persisted: 10 swaps used, 5 left');
  const stats1 = await getStore('stats');
  ok(stats1.played === 1 && stats1.wins === 1 && stats1.streak === 1 && stats1.max === 1 && stats1.stars.join('') === '000001' && stats1.best === 10, `daily win recorded: played 1, 5-star, best 10 (${JSON.stringify(stats1)})`);
  const hWin = await hud();
  ok(hWin.left === '5' && hWin.streak === '1' && hWin.best === 'Best · 10 swaps' && hWin.shareHidden === false && hWin.msg === 'Solved in 10 swaps · 5 stars.', `HUD after win (${JSON.stringify(hWin)})`);
  ok((await allTiles()).every((t) => t.mk === '✓' && t.disabled && t.cls.includes('is-ok')), 'winning board is all green with ✓ marks and locked');
  await page.waitForTimeout(320);
  await shot('win');
  await stubClipboard();
  await page.click('.waffle-overlay .btn--primary');
  await page.waitForFunction(() => window.__copied !== null, { timeout: 2000 });
  const expShare = `Waffle #${puzzleNo} · solved in 10 swaps · 5/5 ★\n` + shareGrid(refMarks(S0, S0));
  ok((await page.evaluate(() => window.__copied)) === expShare, 'Share copies header + 5x5 emoji waffle grid');
  ok((await page.locator('.toast').last().textContent()) === 'Result copied to clipboard', 'share confirms with a toast');
  ok(await page.locator('.result').count() === 0, 'share closes the overlay');
  await page.click('[data-share]');
  ok((await overlay()) !== null, 'HUD Share button reopens the result overlay');
  await page.click('.waffle-overlay .btn--primary');
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);

  await reload();
  ok((await overlay()) !== null && (await overlay()).title === 'Five stars.', 'reload after finishing reopens the win overlay');
  ok((await getStore('stats')).played === 1, 'stats are not double-counted on reload');
  ok((await getStore('daily')).status === 'won' && (await hintsDone()), 'won state survives reload');

  /* ======================= E. selection, swap, Escape, keyboard, drag, reset ======================= */
  const scr0 = puzzles[0].s;
  await setStore('daily', dailyState(0, scr0, 15, 0));
  await reload();
  ok(await page.locator('.result').count() === 0, 'in-progress state shows no overlay');
  // same tile twice deselects without swapping
  await clickTile(2);
  ok((await tileState(2)).cls.includes('is-sel'), 'tile 2 selected');
  await clickTile(2);
  ok(!(await tileState(2)).cls.includes('is-sel') && (await getStore('daily')).used === 0, 'tapping the same tile deselects without using a swap');
  // Escape clears the selection
  await clickTile(2);
  await page.keyboard.press('Escape');
  ok(!(await tileState(2)).cls.includes('is-sel') && (await getStore('daily')).used === 0, 'Escape clears the selection');
  // tap two tiles to swap
  const before1 = scr0.toUpperCase().split('');
  await clickTile(2);
  await clickTile(5);
  const after1 = swapStr(scr0, 2, 5).toUpperCase().split('');
  ok((await boardLetters()).join('') === after1.join(''), 'tap tile 2 then tile 5 swaps their letters');
  ok(before1[2] !== before1[5] ? (await boardLetters())[2] === before1[5] : true, 'letters traded places');
  const stE1 = await getStore('daily');
  ok(stE1.used === 1 && stE1.left === 14 && stE1.board === swapStr(scr0, 2, 5), 'swap persisted (used 1, left 14)');
  ok((await hud()).left === '14' && (await hud()).resetDisabled === false, 'HUD swaps left 14, Reset enabled');
  // marks after the swap: check against the daily puzzle solution
  const solD = puzzles[0].sol;
  const expAfter1 = refMarks(swapStr(scr0, 2, 5), solD);
  ok((await marksDom()).join('') === expAfter1.join(''), 'marks recompute after a swap');

  // keyboard: focus a tile, Enter selects, arrow moves, Enter swaps
  await tile(K(0, 0)).focus();
  await page.keyboard.press('Enter');
  ok((await tileState(K(0, 0))).cls.includes('is-sel'), 'Enter on a focused tile selects it');
  await page.keyboard.press('ArrowDown');
  const focusK = await page.evaluate(() => Number(document.activeElement.getAttribute('data-k')));
  ok(focusK === K(1, 0), 'ArrowDown moves focus to the tile below');
  await page.keyboard.press('ArrowRight');
  const focusK2 = await page.evaluate(() => Number(document.activeElement.getAttribute('data-k')));
  ok(focusK2 === K(1, 2), 'ArrowRight from a down-only tile jumps two columns to the next tile');
  await page.keyboard.press('ArrowRight');
  ok((await page.evaluate(() => Number(document.activeElement.getAttribute('data-k')))) === K(1, 4), 'ArrowRight moves to the next tile in the row');
  const boardBeforeKb = (await getStore('daily')).board;
  await page.keyboard.press('Enter');
  ok((await getStore('daily')).board === swapStr(boardBeforeKb, K(0, 0), K(1, 4)), 'Enter on a second focused tile swaps the pair (K(0,0) with K(1,4))');
  ok((await getStore('daily')).used === 2 && (await getStore('daily')).left === 13, 'second swap used: used 2, left 13');
  await tile(K(0, 1)).focus();
  await page.keyboard.press('Space');
  ok((await tileState(K(0, 1))).cls.includes('is-sel'), 'Space on a focused tile selects it');
  await page.keyboard.press('Escape');
  ok(!(await tileState(K(0, 1))).cls.includes('is-sel'), 'Escape clears a keyboard selection');

  // drag: mouse drag tile 4 onto tile 7
  const bbA = await tile(4).boundingBox(), bbB = await tile(7).boundingBox();
  const boardBeforeDrag = (await getStore('daily')).board;
  await page.mouse.move(bbA.x + bbA.width / 2, bbA.y + bbA.height / 2);
  await page.mouse.down();
  await page.mouse.move(bbA.x + bbA.width / 2 + 20, bbA.y + bbA.height / 2 + 6, { steps: 3 });
  ok(await page.evaluate(() => document.querySelector('[data-game="waffle"]').classList.contains('is-drag')), 'drag threshold adds the dragging state');
  await page.mouse.move(bbB.x + bbB.width / 2, bbB.y + bbB.height / 2, { steps: 8 });
  ok((await tile(7)).evaluate((t) => t.classList.contains('is-over')), 'drop target highlights under the pointer');
  await page.mouse.up();
  ok((await getStore('daily')).board === swapStr(boardBeforeDrag, 4, 7), 'drag from tile 4 to tile 7 swaps them');
  ok((await getStore('daily')).used === 3 && (await page.evaluate(() => document.querySelector('[data-game="waffle"]').classList.contains('is-drag'))) === false, 'drag swap counts once and clears the drag state');

  // reload keeps the swapped board
  const boardMid = (await getStore('daily')).board;
  await reload();
  ok((await boardLetters()).join('') === boardMid.toUpperCase().split('').join('') && (await hud()).left === '12', 'reload restores the swapped board and swaps left');
  ok((await marksDom()).join('') === refMarks(boardMid, puzzles[0].sol).join(''), 'reload recomputes the same colours');

  // Reset returns to start and restores swaps
  await page.click('[data-reset]');
  const stR = await getStore('daily');
  ok(stR.board === scr0 && stR.left === 15 && stR.used === 0 && stR.status === 'playing', 'Reset restores the starting letters and 15 swaps');
  ok((await hud()).resetDisabled === true && (await hud()).left === '15', 'Reset disables again once the board is back at its start');

  /* ======================= F. out of swaps → keep trying → reveal + share ======================= */
  const rev1 = S1.split('').reverse().join('');
  await setStore('daily', dailyState(1, rev1, 1, 14));
  await setStore('statsDay', -5);          // pretend yesterday's result so today's loss is recorded
  await reload();
  await clickTile(0);
  await clickTile(1);
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  const ovOut = await overlay();
  ok(ovOut.title === 'Out of swaps.' && ovOut.kicker === `Daily #${puzzleNo}`, '15th swap without a solve opens the out-of-swaps overlay');
  ok(ovOut.text.includes('No stars this time') && ovOut.text.includes('reveal the six words'), 'out-of-swaps overlay explains the options');
  ok(ovOut.stats.some((r) => r[0] === 'Swaps used' && r[1] === '15') && ovOut.stats.some((r) => r[0] === 'Tiles in place' && r[1] === refMarks(swapStr(rev1, 0, 1), S1).filter((x) => x === 2).length + ' / 21'), `out-of-swaps stats (${JSON.stringify(ovOut.stats)})`);
  ok(ovOut.actions.join('|') === 'Keep trying|Show solution', 'out-of-swaps actions: Keep trying then Show solution');
  const stats2 = await getStore('stats');
  ok(stats2.played === 2 && stats2.wins === 1 && stats2.streak === 0 && stats2.max === 1 && stats2.stars.join('') === '100001' && stats2.best === 10, `loss recorded: played 2, streak reset, 0-star bucket counted (${JSON.stringify(stats2)})`);
  const stOut = await getStore('daily');
  ok(stOut.status === 'out' && stOut.left === 0 && stOut.used === 15 && /^[0-2]{21}$/.test(stOut.share), 'out state persisted with a share snapshot');
  ok((await hud()).shareHidden === true && (await hud()).revealHidden === false && (await allTiles()).every((t) => t.disabled === false), 'out of swaps: tiles stay playable, HUD Share stays hidden and the Solution button is ready');
  await page.waitForTimeout(300);
  await shot('out');

  await page.click('.waffle-overlay .btn--primary');   // Keep trying
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  ok((await hud()).msg.includes('Out of swaps') && (await hud()).shareHidden === true && (await hud()).revealHidden === false, 'Keep trying closes the overlay, leaves the board open and offers a Solution button');
  await clickTile(2);
  await clickTile(3);
  const stKeep = await getStore('daily');
  ok(stKeep.left === 0 && stKeep.used === 16 && stKeep.status === 'out', 'extra swaps after running out do not go negative and count towards swaps used');
  ok(await page.locator('.result').count() === 0, 'no overlay while continuing after running out');

  // Reload brings the out-of-swaps overlay back; Keep trying again, then use the HUD Solution button.
  await reload();
  ok((await overlay()) !== null && (await overlay()).title === 'Out of swaps.', 'reloading an out-of-swaps board reopens the overlay');
  const beforeReveal = (await getStore('daily')).board;
  const expRevealShare = `Waffle #${puzzleNo} · 16 swaps · no stars\n` + shareGrid(refMarks(beforeReveal, S1));
  await page.click('.waffle-overlay .btn--primary');    // Keep trying
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  ok((await hud()).revealHidden === false, 'out-of-swaps board shows the HUD Solution button');
  await page.click('[data-reveal]');
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  ok((await overlay()).title === 'Out of swaps.', 'HUD Solution button reopens the out-of-swaps overlay');
  await page.click('.waffle-overlay .btn--secondary');   // Show solution
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  const ovRev = await overlay();
  ok(ovRev.title === 'The finished waffle.' && ovRev.text.includes('Across: EXTRA · GREAT · THEIR.') && ovRev.text.includes('Down: EIGHT · THERE · AFTER.'), 'reveal overlay lists all six words');
  ok(ovRev.stats.some((r) => r[0] === 'Stars' && r[1] === '☆☆☆☆☆') && ovRev.stats.some((r) => r[0] === 'In place when revealed'), `reveal overlay stats (${JSON.stringify(ovRev.stats)})`);
  ok(ovRev.actions.join('|') === 'Play practice|Share result', 'reveal overlay actions: Play practice then Share result');
  const stRev = await getStore('daily');
  ok(stRev.status === 'revealed' && stRev.board === S1, 'revealed state stores the solved board');
  ok((await boardLetters()).join('') === S1.toUpperCase() && (await marksDom()).join('') === '2'.repeat(21) && (await allTiles()).every((t) => t.disabled), 'revealed board shows the solved grid, all green and locked');
  await page.waitForTimeout(320);
  await shot('reveal');
  await stubClipboard();
  await page.click('.waffle-overlay .btn--secondary');
  await page.waitForFunction(() => window.__copied !== null, { timeout: 2000 });
  ok((await page.evaluate(() => window.__copied)) === expRevealShare, 'share after reveal reports the swaps used and the board at the moment swaps ran out');
  ok((await getStore('stats')).played === 2, 'revealing does not change stats');

  /* ======================= G. practice mode ======================= */
  // Reopen the reveal overlay via HUD Share and switch to Practice.
  ok((await hud()).shareHidden === false, 'HUD Share visible once revealed');
  await page.click('[data-share]');
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  await page.click('.waffle-overlay .btn--primary');    // Play practice
  await page.waitForFunction(() => document.querySelector('[data-cap]').textContent === 'Practice');
  const hp = await hud();
  ok(hp.cap === 'Practice' && hp.left === '15' && hp.newHidden === false && hp.shareHidden === true, 'Practice: caption, 15 swaps, New offered, Share hidden');
  const pr1 = await getStore('practice');
  ok(pr1.idx !== dailyIdx && pr1.left === 15 && pr1.used === 0 && pr1.status === 'playing', 'Practice avoids the daily puzzle and the previous one');
  ok(pr1.board === pr1.start && pr1.board !== puzzles[pr1.idx].sol && sortStr(pr1.board) === sortStr(puzzles[pr1.idx].sol), 'Practice starts from a fresh unsolved scramble of a bundled waffle');
  ok((await getStore('mode')) === 'practice', 'mode persisted');
  let lastIdx = pr1.idx, repeats = 0, dailyHits = 0, sameBoard = 0;
  for (let i = 0; i < 8; i++) {
    await page.click('[data-new]');
    const pr = await getStore('practice');
    if (pr.idx === lastIdx) repeats++;
    if (pr.idx === dailyIdx) dailyHits++;
    if (pr.board === puzzles[pr.idx].s) sameBoard++;
    lastIdx = pr.idx;
  }
  ok(repeats === 0 && dailyHits === 0, 'New practice never repeats the previous waffle or the daily one (8 draws)');
  ok(sameBoard <= 2, 'practice scrambles vary rather than always reusing the bundled scramble');
  ok((await getStore('stats')).played === 2, 'practice does not change daily played count');

  // Reset and reload persistence in Practice
  const prA = await getStore('practice');
  await clickTile(0);
  await clickTile(1);
  const prB = await getStore('practice');
  ok(prB.used === 1 && prB.left === 14 && prB.board === swapStr(prA.board, 0, 1), 'practice swap counts and persists');
  await reload();
  ok((await hud()).cap === 'Practice' && (await getStore('practice')).board === prB.board && (await hud()).left === '14', 'practice board and swaps survive reload');
  await page.click('[data-reset]');
  const prC = await getStore('practice');
  ok(prC.board === prC.start && prC.left === 15 && prC.used === 0, 'Reset works in Practice');

  // Practice win via crafted one-swap state
  const a2 = 0, b2 = S2[0] !== S2[4] ? 4 : 1;
  await setStore('mode', 'practice');
  await setStore('practice', { idx: 2, board: swapStr(S2, a2, b2), start: puzzles[2].s, left: 6, used: 9, status: 'playing', share: '' });
  await reload();
  await clickTile(a2);
  await clickTile(b2);
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  const ovP = await overlay();
  ok(ovP.kicker === 'Practice' && ovP.title === 'Five stars.' && ovP.stats.some((r) => r[0] === 'Practice solved' && r[1] === '1'), `practice win overlay (${JSON.stringify(ovP.stats)})`);
  ok(ovP.actions.join('|') === 'New puzzle|Share result', 'practice win actions: New puzzle then Share result');
  const stats3 = await getStore('stats');
  ok(stats3.played === 2 && stats3.practice === 1 && stats3.streak === 0, 'practice solved counted separately; daily stats untouched');
  await page.click('.waffle-overlay .btn--primary');    // New puzzle
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  const prN = await getStore('practice');
  ok(prN.idx !== 2 && prN.used === 0 && prN.left === 15 && prN.board === prN.start, 'New puzzle starts a different waffle from its scramble');
  ok((await hud()).resetDisabled === true, 'Reset disabled again on the fresh practice board');

  /* ======================= H. daily result is recorded once per day ======================= */
  await setStore('mode', 'daily');
  await setStore('daily', dailyState(0, near0, 6, 9));
  // A same-day win after an out-of-swaps loss upgrades the record to a win.
  const playedBefore = (await getStore('stats')).played;
  await reload();
  await clickTile(a);
  await clickTile(b);
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  ok((await overlay()).title === 'Five stars.', 'crafted near-solved daily wins again');
  const stats4 = await getStore('stats');
  ok(stats4.played === playedBefore && stats4.wins === 2 && stats4.streak === 2 && stats4.max === 2 && stats4.stars.join('') === '000002' && stats4.best === 10, `same-day loss upgrades to a win with five stars (${JSON.stringify(stats4)})`);
  await page.click('.waffle-overlay .btn--primary');   // Share result
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  ok((await hud()).resetDisabled === false, 'Reset enabled on a finished board');
  await page.click('[data-reset]');
  const stResetAfter = await getStore('daily');
  ok(stResetAfter.status === 'playing' && stResetAfter.board === puzzles[0].s && stResetAfter.used === 0 && stResetAfter.left === 15 && (await page.locator('.result').count()) === 0, 'Reset after finishing reopens the daily for practice');

  /* ======================= I. mobile 390x844 ======================= */
  await setStore('daily', dailyState(3, puzzles[3].s, 15, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await reload();
  const fm = await fit();
  ok(fm.sw <= fm.iw, `no horizontal overflow at 390px (${fm.sw} <= ${fm.iw})`);
  ok(fm.top >= 0 && fm.bottom <= fm.ih, `game fits above the fold on mobile (${fm.top}-${fm.bottom} in 0-${fm.ih})`);
  const mt = await tile(0).boundingBox();
  ok(mt.width >= 52 && mt.height >= 52, `mobile tiles are ${mt.width.toFixed(1)} x ${mt.height.toFixed(1)}px`);
  const hMob = await hud();
  ok(hMob.cap === `Daily #${puzzleNo}` && hMob.left === '15', 'mobile HUD shows puzzle and swaps');
  const legVis = await page.evaluate(() => { const l = document.querySelector('.waffle-legend').getBoundingClientRect(); const g = document.querySelector('[data-game="waffle"]').getBoundingClientRect(); return l.top >= g.top && l.bottom <= g.bottom; });
  ok(legVis, 'legend visible inside the game on mobile');
  await shot('mobile');
  await clickTile(0);
  ok((await tileState(0)).cls.includes('is-sel'), 'tap selects a tile on mobile');
  await clickTile(1);
  ok((await getStore('daily')).used === 1 && (await getStore('daily')).board === swapStr(puzzles[3].s, 0, 1), 'tap-tap swaps on mobile');
  await page.waitForTimeout(300);
  await shot('mobile-mid');

  // Out-of-swaps HUD on mobile (Solution + Reset)
  await setStore('daily', dailyState(3, puzzles[3].s.split('').reverse().join(''), 0, 15, { status: 'out', share: refMarks(puzzles[3].s.split('').reverse().join(''), puzzles[3].sol).join('') }));
  await reload();
  await page.click('.waffle-overlay .btn--primary');   // Keep trying
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  const fout = await fit();
  ok(fout.sw <= fout.iw && fout.bottom <= fout.ih && (await hud()).revealHidden === false, `mobile out-of-swaps HUD with Solution + Reset still fits (bottom ${fout.bottom})`);
  await shot('mobile-out');

  // Mobile win overlay
  const S4 = puzzles[4].sol;
  const a4 = 0, b4 = S4[0] !== S4[4] ? 4 : 1;
  await setStore('daily', dailyState(4, swapStr(S4, a4, b4), 6, 9));
  await reload();
  await clickTile(a4);
  await clickTile(b4);
  await page.waitForSelector('.waffle-overlay .result__title', { timeout: 2500 });
  await page.waitForTimeout(320);
  const fitsM = await page.evaluate(() => {
    const o = document.querySelector('.waffle-overlay .result__panel').getBoundingClientRect();
    const w = document.querySelector('.waffle-wrap').getBoundingClientRect();
    return { ot: Math.round(o.top), ob: Math.round(o.bottom), wt: Math.round(w.top), wb: Math.round(w.bottom), ih: window.innerHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok(fitsM.ot >= fitsM.wt && fitsM.ob <= fitsM.wb && fitsM.ob <= fitsM.ih && fitsM.sw <= fitsM.iw, `mobile win overlay fits inside the game (${fitsM.ot}-${fitsM.ob} in ${fitsM.wt}-${fitsM.wb})`);
  ok((await overlay()).actions.join('|') === 'Share result|Play practice', 'mobile win overlay keeps both actions');
  await shot('mobile-win');
  // practice HUD wraps gracefully on mobile
  await setStore('mode', 'practice');
  await reload();
  const fp = await fit();
  ok(fp.sw <= fp.iw && fp.bottom <= fp.ih, `mobile Practice layout (HUD with New + Reset) still fits (bottom ${fp.bottom})`);

  /* ======================= J. dark theme @ 1280x800 ======================= */
  await page.setViewportSize({ width: 1280, height: 800 });
  await setStore('mode', 'daily');
  await setStore('daily', dailyState(5, swapStr(puzzles[5].s, 0, 4), 10, 5));
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await reload();
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active');
  const dk = await page.evaluate(() => {
    const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
    return { ok: bg('.waffle-sw--ok'), near: bg('.waffle-sw--near'), no: bg('.waffle-sw--no'), tile: bg('.waffle-tile.is-no') };
  });
  ok(dk.ok === 'rgb(44, 106, 69)' && dk.near === 'rgb(217, 161, 68)' && dk.no === 'rgb(42, 41, 37)' && dk.tile === 'rgb(42, 41, 37)', `dark tile palette applied (${JSON.stringify(dk)})`);
  const fd = await fit();
  ok(fd.sw <= fd.iw && fd.bottom <= fd.ih, `dark layout fits 1280x800 (bottom ${fd.bottom})`);
  ok((await marksDom()).join('') === refMarks(swapStr(puzzles[5].s, 0, 4), puzzles[5].sol).join(''), 'dark mid-game colours match the reference');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'theme toggled back to light');

  /* ======================= K. reduced motion ======================= */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setStore('mode', 'daily');
  await setStore('daily', dailyState(0, near0, 6, 9));
  await reload();
  await clickTile(a);
  await clickTile(b);
  ok(await page.locator('.waffle-overlay .result__title').count() === 1, 'reduced motion: win overlay opens immediately after the final swap');
  ok(await page.locator('.waffle-tile.is-pop').count() === 0, 'reduced motion: no swap pop animation class is added');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  async function hintsDone() {
    const t = await allTiles();
    return t.every((x) => x.mk === '✓' && x.disabled);
  }
}
