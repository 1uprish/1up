// Quordle — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync('assets/data/wordle.json', 'utf8'));
const answers = DATA.answers;
const validSet = new Set(DATA.valid);
const EPOCH = Date.UTC(2021, 5, 19);
const EMOJI = ['\u2B1B', '\uD83D\uDFE8', '\uD83D\uDFE9'];
const CODE = ['a', 'p', 'c'];
const pad = (n) => (n < 10 ? '0' + n : '' + n);
const clone = (o) => JSON.parse(JSON.stringify(o));

function score(guess, answer) {
  const out = [0, 0, 0, 0, 0];
  const left = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) out[i] = 2;
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (out[i] === 2) continue;
    if (left[guess[i]] > 0) { out[i] = 1; left[guess[i]]--; }
  }
  return out;
}
function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dailyWords(dayNo) {
  const rnd = seededRng(dayNo), out = [], seen = {}, n = answers.length;
  while (out.length < 4) {
    const idx = Math.floor(rnd() * n);
    if (!seen[idx]) { seen[idx] = 1; out.push(answers[idx]); }
  }
  return out;
}
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const dayNo = Math.max(1, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 86400000) + 1);
const expectedDaily = dailyWords(dayNo);

/* reconstruct what the saved state should produce (its r arrays are recomputed on load) */
function calcBoards(ans, guessWords) {
  const solved = [false, false, false, false];
  const rows = [];
  for (const w of guessWords) {
    const r = [null, null, null, null];
    let any = false;
    for (let b = 0; b < 4; b++) {
      if (solved[b]) continue;
      r[b] = score(w, ans[b]);
      any = true;
      if (w === ans[b]) solved[b] = true;
    }
    if (!any) break;
    rows.push({ w, r });
  }
  return { rows, solved, done: solved.every(Boolean) ? 'win' : rows.length >= 9 ? 'lose' : 'play' };
}
function rowsFor(ans, guessWords, b) {
  return calcBoards(ans, guessWords).rows.filter((g) => g.r[b]).map((g) => ({ w: g.w, s: g.r[b].map((v) => CODE[v]).join('') }));
}
function keyMap(ans, guessWords) {
  const cal = calcBoards(ans, guessWords);
  const best = {};
  for (const g of cal.rows) {
    for (let b = 0; b < 4; b++) {
      const r = g.r[b];
      if (!r) continue;
      for (let c = 0; c < 5; c++) {
        const ch = g.w[c];
        if (best[ch] === undefined || r[c] > best[ch]) best[ch] = r[c];
      }
    }
  }
  const out = {};
  for (const ch in best) out[ch] = CODE[best[ch]];
  return out;
}
function shareText(ans, guessWords, head) {
  const cal = calcBoards(ans, guessWords);
  const blocks = [];
  for (let b = 0; b < 4; b++) {
    blocks.push(cal.rows.filter((g) => g.r[b]).map((g) => g.r[b].map((v) => EMOJI[v]).join('')).join('\n'));
  }
  return head + '\n\n' + blocks.join('\n\n');
}
const zero = () => ({ played: 0, won: 0, streak: 0, best: 0 });
const zeroStats = () => ({ daily: zero(), practice: zero() });
const KNOWN = ['abbey', 'crane', 'slate', 'adieu'];

export default async function ({ page, ok, shot }) {
  /* ---------- helpers ---------- */
  const getStore = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('1up:v1:quordle:' + key) || 'null'), k);
  const state = () => getStore('state');
  const stats = () => getStore('stats');
  const caption = async () => (await page.locator('[data-caption]').textContent()).trim();
  const status = async () => (await page.locator('[data-status]').textContent()).trim();
  const ready = async () => {
    await page.waitForSelector('[data-game="quordle"][data-ready="1"]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(40);
  };
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  };
  const craft = async (st, statsObj) => {
    await page.evaluate(({ st, statsObj }) => {
      localStorage.setItem('1up:v1:quordle:state', JSON.stringify(st));
      if (statsObj) localStorage.setItem('1up:v1:quordle:stats', JSON.stringify(statsObj));
    }, { st, statsObj: statsObj || null });
    await reload();
  };
  const boards = () => page.locator('[data-board]').evaluateAll((wraps) => wraps.map((w) => ({
    solved: w.classList.contains('is-solved'),
    tag: w.querySelector('[data-tag]').textContent,
    label: w.querySelector('[data-grid]').getAttribute('aria-label'),
    rows: Array.from(w.querySelectorAll('.qdl-board__row')).map((row) => ({
      active: row.classList.contains('is-active'),
      shake: row.classList.contains('is-shake'),
      tiles: Array.from(row.querySelectorAll('.qdl-tile')).map((t) => ({
        ch: t.textContent, s: t.getAttribute('data-s') || '', cursor: t.classList.contains('is-cursor'),
        flip: t.classList.contains('is-flip'), pop: t.classList.contains('is-pop'), filled: t.classList.contains('is-filled')
      }))
    }))
  })));
  const scoredRows = (b) => b.rows.filter((r) => !r.active);
  const activeRow = (b) => b.rows.find((r) => r.active);
  const checkBoards = async (ans, guessed, label) => {
    const bs = await boards();
    const cal = calcBoards(ans, guessed);
    const errs = [];
    for (let i = 0; i < 4; i++) {
      const want = rowsFor(ans, guessed, i);
      const got = scoredRows(bs[i]).map((r) => ({ w: r.tiles.map((t) => t.ch).join(''), s: r.tiles.map((t) => t.s).join('') }));
      if (JSON.stringify(got) !== JSON.stringify(want)) errs.push(`b${i + 1} rows ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
      const solved = cal.solved[i];
      if (bs[i].solved !== solved) errs.push(`b${i + 1} solved ${bs[i].solved} ≠ ${solved}`);
      if ((bs[i].tag === '\u2713 Solved') !== solved) errs.push(`b${i + 1} tag "${bs[i].tag}"`);
      if (bs[i].label.indexOf(solved ? 'solved as ' + ans[i].toUpperCase() : 'unsolved') === -1) errs.push(`b${i + 1} label "${bs[i].label}"`);
    }
    ok(errs.length === 0, label + (errs.length ? ' (' + errs.slice(0, 4).join('; ') + ')' : ''));
  };
  const keysInfo = () => page.locator('.qdl-key').evaluateAll((els) => {
    const o = {};
    els.forEach((e) => {
      const k = e.getAttribute('data-key');
      if (k.length === 1) o[k] = { s: e.getAttribute('data-s') || '', label: e.getAttribute('aria-label') };
    });
    return o;
  });
  const expectKeys = async (ans, guessed, label) => {
    const k = await keysInfo();
    const want = keyMap(ans, guessed);
    const diffs = [];
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const got = k[ch].s, exp = want[ch] || '';
      if (got !== exp) diffs.push(`${ch}:${got || '-'}\u2260${exp || '-'}`);
      const word = got === 'c' ? 'correct' : got === 'p' ? 'present' : got === 'a' ? 'absent' : '';
      const expLabel = ch.toUpperCase() + (word ? ', ' + word : '');
      if (k[ch].label !== expLabel) diffs.push(`${ch} aria "${k[ch].label}"\u2260"${expLabel}"`);
    }
    ok(diffs.length === 0, label + (diffs.length ? ' (' + diffs.slice(0, 6).join(' ') + ')' : ''));
  };
  const mockClipboard = async (mode = 'write') => {
    await page.evaluate((mode) => {
      window.__copied = null; window.__fbText = null; window.__exec = null;
      const value = mode === 'reject'
        ? { writeText: function () { return Promise.reject(new Error('denied by test')); } }
        : { writeText: function (t) { window.__copied = t; return Promise.resolve(); } };
      try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value }); } catch (e) { Object.defineProperty(Navigator.prototype, 'clipboard', { configurable: true, get: () => value }); }
      if (mode === 'reject') {
        document.execCommand = function (cmd) {
          window.__exec = cmd;
          const ta = document.querySelector('textarea[readonly]');
          window.__fbText = ta ? ta.value : null;
          return true;
        };
      }
    }, mode);
  };
  const resultTitle = async () => ((await page.locator('.result__title').count()) ? (await page.locator('.result__title').textContent()).trim() : '');
  const resultStats = async () => page.locator('.result__stat').evaluateAll((els) => els.map((e) => e.querySelector('dt').textContent.trim() + ' ' + e.querySelector('dd').textContent.trim()));
  const resultButtons = async () => page.locator('.result__actions button').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  const latestToast = async () => ((await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()).trim() : '');
  const typeWord = async (w) => { for (const ch of w) await page.keyboard.press(ch); };
  const clickWord = async (w) => { for (const ch of w) await page.click(`[data-key="${ch}"]`); };
  const pressBack = async (n) => { for (let i = 0; i < n; i++) await page.keyboard.press('Backspace'); };
  const dailyState = (a, gWords, extra = {}) => Object.assign({ d: today, a: a.slice(), g: gWords.map((w) => ({ w })), done: 'play', cur: '' }, extra);
  const practiceState = (a, gWords, extra = {}) => Object.assign({ i: a.map((x) => answers.indexOf(x)), a: a.slice(), g: gWords.map((w) => ({ w })), done: 'play', cur: '' }, extra);
  const fullState = (mode, daily, practice, used = []) => ({ v: 1, mode, used, daily, practice });

  /* ---------- init scripts: fake clock + fetch failure, same keys as in-game flags ---------- */
  await page.addInitScript(() => {
    const fixed = sessionStorage.getItem('qdl-fake-now');
    if (fixed) {
      const Real = Date, ms = Number(fixed);
      function FakeDate(...args) {
        if (!new.target) return new Real(ms).toString();
        if (args.length === 0) return new Real(ms);
        if (args.length === 1) return new Real(args[0]);
        return new Real(args[0], args[1], args[2] === undefined ? 1 : args[2], args[3] || 0, args[4] || 0, args[5] || 0, args[6] || 0);
      }
      FakeDate.prototype = Real.prototype;
      FakeDate.now = () => ms;
      FakeDate.parse = Real.parse;
      FakeDate.UTC = Real.UTC;
      window.Date = FakeDate;
    }
    if (sessionStorage.getItem('qdl-fail-fetch') === '1') {
      const real = window.fetch.bind(window);
      window.__realFetch = real;
      window.fetch = function (url, opts) {
        if (String(url).indexOf('wordle.json') !== -1) return Promise.reject(new Error('offline test'));
        return real(url, opts);
      };
    }
  });

  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:quordle:')).forEach((k) => localStorage.removeItem(k)); });
  await reload();

  /* ============ 1. initial daily: deterministic four words, 2×2 empty boards ============ */
  ok((await page.locator('[data-game="quordle"]').count()) === 1, 'root element renders');
  ok((await page.locator('[data-board]').count()) === 4 && (await page.locator('[data-grid]').count()) === 4, 'four boards render in a 2 × 2 grid');
  ok((await page.locator('.qdl-key').count()) === 28 && (await page.locator('.qdl__krow').count()) === 3, 'shared keyboard renders 26 letters plus Enter and Backspace in three rows');
  ok((await caption()) === `Daily #${dayNo}`, `daily caption shows Daily #${dayNo}`);
  let s = await state();
  ok(s && s.mode === 'daily' && s.daily.d === today && s.daily.g.length === 0 && s.daily.done === 'play', 'fresh daily state is saved');
  ok(JSON.stringify(s.daily.a) === JSON.stringify(expectedDaily), `daily draws four deterministic seeded words (${s.daily.a.join(', ')})`);
  ok(s.daily.a.length === 4 && new Set(s.daily.a).size === 4 && s.daily.a.every((w) => answers.includes(w)), 'daily answers are four distinct words from the answers list');
  let bs = await boards();
  ok(bs.every((b) => b.rows.length === 1 && b.rows[0].active && b.rows[0].tiles.every((t) => !t.ch && !t.s) && b.rows[0].tiles[0].cursor), 'each board starts with one empty row and a cursor on the first tile');
  ok(bs.every((b) => !b.solved && b.tag === ''), 'no board is marked solved yet');
  ok((await page.locator('.result').count()) === 0, 'no overlay on a fresh daily');
  ok(await page.locator('[data-share]').isDisabled(), 'HUD share is disabled while playing');
  ok((await page.locator('[data-new]').isEnabled()) && (await page.locator('[data-new]').textContent()).trim() === 'Practice', 'HUD New/Practice button is enabled and reads Practice in daily mode');
  ok((await page.locator('[data-mode-btn="daily"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode-btn="practice"]').getAttribute('aria-pressed')) === 'false', 'Daily mode tab is pressed');
  await reload();
  s = await state();
  ok(JSON.stringify(s.daily.a) === JSON.stringify(expectedDaily) && (await caption()) === `Daily #${dayNo}`, 'reload on the same date gives the same four daily words');
  for (const w of ['bobby', 'eerie', 'about', 'above', 'adopt', 'adult', 'after', 'agent', 'agree', 'abbey', 'crane', 'slate', 'adieu']) {
    if (!validSet.has(w) || w.length !== 5) ok(false, `test word ${w} must be a valid five-letter guess`);
  }

  /* desktop 1280 × 800 fit */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(180);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    const r = root.getBoundingClientRect();
    const boards = root.querySelector('[data-boards]').getBoundingClientRect();
    const kb = root.querySelector('[data-kb]').getBoundingClientRect();
    const tile = root.querySelector('.qdl-tile').getBoundingClientRect();
    const key = root.querySelector('.qdl-key').getBoundingClientRect();
    const bs = Array.from(root.querySelectorAll('[data-board]')).map((b) => b.getBoundingClientRect());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight,
      boardsBottom: Math.round(boards.bottom + window.scrollY), kbTop: Math.round(kb.top + window.scrollY), kbBottom: Math.round(kb.bottom + window.scrollY),
      tile: +tile.width.toFixed(1), keyH: +key.height.toFixed(1),
      grid: bs.map((x) => ({ l: Math.round(x.left), t: Math.round(x.top), r: Math.round(x.right), b: Math.round(x.bottom) }))
    };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh}, top ${lap.top})`);
  ok(lap.kbBottom <= lap.vh && lap.boardsBottom <= lap.kbTop, `boards and keyboard both fit above the fold without overlap (${lap.boardsBottom} ≤ ${lap.kbTop}, kb end ${lap.kbBottom})`);
  ok(lap.tile >= 26 && lap.tile <= 40 && lap.keyH >= 36, `desktop tiles and keys are usable (${lap.tile}px tile, ${lap.keyH}px key)`);
  ok(lap.grid[0].t === lap.grid[1].t && lap.grid[1].l > lap.grid[0].r && lap.grid[2].t > lap.grid[0].b && lap.grid[0].l === lap.grid[2].l && lap.grid[1].l === lap.grid[3].l, `boards lay out as a 2 × 2 grid (${JSON.stringify(lap.grid)})`);
  await shot('initial');

  /* ============ 2. invalid guesses, shared typing, cursor ============ */
  // modifier combos, form fields and open dialogs never reach the board
  await page.keyboard.press('Control+a');
  ok((await state()).daily.cur === '', 'modifier key combos (Ctrl+A) do not type');
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'qdl-probe'; document.querySelector('[data-game="quordle"]').appendChild(i); i.focus(); });
  await page.keyboard.type('q');
  ok((await state()).daily.cur === '', 'typing into a focused input is ignored by the game');
  await page.evaluate(() => { document.getElementById('qdl-probe').remove(); const d = document.createElement('dialog'); d.id = 'qdl-dlg'; d.setAttribute('open', ''); d.textContent = 'probe'; document.querySelector('[data-game="quordle"]').appendChild(d); });
  await page.keyboard.type('q');
  ok((await state()).daily.cur === '', 'typing while a dialog is open is ignored by the game');
  await page.evaluate(() => document.getElementById('qdl-dlg').remove());
  await page.keyboard.type('abc');
  bs = await boards();
  ok(bs.every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'abc' && activeRow(b).tiles.slice(0, 3).every((t) => t.filled) && activeRow(b).tiles[3].cursor && !activeRow(b).tiles[2].cursor), 'typed letters appear on all four open boards and the cursor advances');
  ok((await state()).daily.cur === 'abc', 'shared partial row is saved');
  ok((await page.locator('.qdl-tile.is-pop').count()) >= 4, 'typed tiles pop on every open board');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(40);
  ok((await caption()) === 'Not enough letters' && (await status()).includes('Not enough letters'), 'too-short guess shows and announces "Not enough letters"');
  bs = await boards();
  ok(bs.every((b) => b.rows.length === 1 && activeRow(b).shake), 'too-short guess shakes the active row on every open board');
  s = await state();
  ok(s.daily.g.length === 0 && s.daily.cur === 'abc', 'too-short guess consumes no guess and keeps the typed letters');
  await page.waitForTimeout(520);
  ok((await page.locator('.qdl-board__row.is-shake').count()) === 0, 'shake clears itself');
  await page.keyboard.press('Backspace');
  ok((await state()).daily.cur === 'ab' && (await boards()).every((b) => activeRow(b).tiles[2].cursor), 'Backspace deletes one letter on every open board and moves the cursor back');
  await typeWord('zzz');
  ok((await state()).daily.cur === 'abzzz', 'typing refills to five letters');
  await page.keyboard.type('q');
  ok((await state()).daily.cur === 'abzzz', 'a sixth letter is ignored');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(40);
  ok((await caption()) === 'Not in word list' && (await page.locator('.qdl-board__row.is-shake').count()) === 4, 'unknown word shows "Not in word list" and shakes all four active rows');
  s = await state();
  ok(s.daily.g.length === 0 && s.daily.cur === 'abzzz', 'unknown word is rejected without using a guess');
  ok((await boards()).every((b) => b.rows.length === 1 && scoredRows(b).length === 0), 'rejected guesses add no scored rows');
  await page.waitForTimeout(500);
  await pressBack(5);
  ok((await state()).daily.cur === '', 'Backspace clears the shared row');
  for (let i = 0; i < 5; i++) await page.click('[data-key="z"]');
  ok((await state()).daily.cur === 'zzzzz' && (await boards()).every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'zzzzz'), 'on-screen keys type on all four boards');
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(40);
  ok((await caption()) === 'Not in word list' && (await state()).daily.g.length === 0, 'on-screen Enter rejects unknown words too');
  await page.waitForTimeout(500);
  for (let i = 0; i < 5; i++) await page.click('[data-key="back"]');
  ok((await state()).daily.cur === '' && (await boards()).every((b) => activeRow(b).tiles[0].cursor), 'on-screen Backspace clears the row and resets the cursor');

  /* ============ 3. valid guess: staggered flip on every open board, keyboard waits ============ */
  const daily2 = fullState('daily', dailyState(KNOWN, []), practiceState(['about', 'above', 'adult', 'after'], []));
  await craft(daily2, zeroStats());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  ok(!(await page.evaluate(() => window.UP.reducedMotion())), 'normal motion is active for the flip check');
  await typeWord('bobby');
  bs = await boards();
  ok(bs.every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'bobby'), 'BOBBY is typed on all four open boards');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  const flips = await page.locator('[data-board="0"] .qdl-board__row:not(.is-active)').first().evaluate((row) => Array.from(row.querySelectorAll('.qdl-tile')).map((e) => {
    const cs = getComputedStyle(e);
    return { flip: e.classList.contains('is-flip'), name: cs.animationName, delay: cs.animationDelay, dur: cs.animationDuration };
  }));
  ok(flips.every((f) => f.flip && f.name.includes('qdl-flip')), 'submitted row tiles flip');
  ok(flips.map((f) => f.delay).join(',') === '0s,0.26s,0.52s,0.78s,1.04s', `flip is staggered ~260ms per tile (${flips.map((f) => f.delay).join(' ')})`);
  ok(flips.every((f) => f.dur === '0.5s'), 'each flip lasts 500ms');
  const flipBoards = await page.locator('.qdl-board__row:not(.is-active)').evaluateAll((rows) => rows.map((r) => Array.from(r.querySelectorAll('.qdl-tile.is-flip')).length));
  ok(flipBoards.length === 4 && flipBoards.every((n) => n === 5), `the new row flips on all four open boards (${flipBoards.join(',')})`);
  s = await state();
  const exp0 = score('bobby', KNOWN[0]);
  ok(s.daily.g.length === 1 && JSON.stringify(s.daily.g[0].r) === JSON.stringify([exp0, score('bobby', KNOWN[1]), score('bobby', KNOWN[2]), score('bobby', KNOWN[3])]), 'guess is scored on each board and saved immediately');
  ok(JSON.stringify(s.daily.g[0].r) === JSON.stringify([[1, 0, 2, 0, 2], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), 'BOBBY scores [1,0,2,0,2] on ABBEY and all-absent on the other three');
  ok((await keysInfo()).b.s === '', 'keyboard keeps its old state while tiles flip');
  await typeWord('x');
  ok((await state()).daily.cur === '', 'typing is locked during the reveal');
  await page.waitForTimeout(1650);
  await checkBoards(KNOWN, ['bobby'], 'after the reveal every board shows its exact scored row');
  bs = await boards();
  ok(bs.every((b) => !b.rows.some((r) => r.tiles.some((t) => t.flip))), 'flip classes are removed when the reveal ends');
  ok(scoredRows(bs[0])[0].tiles.map((t) => t.s).join('') === 'pacac' && scoredRows(bs[1])[0].tiles.map((t) => t.s).join('') === 'aaaaa', 'ABBEY board reads p a c a c; CRANE board reads five greys');
  await expectKeys(KNOWN, ['bobby'], 'keyboard shows the best state across boards (B green, Y green, O grey)');
  ok((await keysInfo()).b.s === 'c' && (await keysInfo()).y.s === 'c' && (await keysInfo()).o.s === 'a', 'aggregated keys: B correct (board 1), Y correct (board 1), O absent');
  ok((await status()).includes('Board 1: B present, O absent, B correct, B absent, Y correct.') && (await status()).includes('Board 2: B absent, O absent, B absent, B absent, Y absent.'), 'live status spells out the per-letter result for each board');
  ok((await caption()) === `Daily #${dayNo}`, 'caption returns to the daily label after the reveal');
  const cue = await page.locator('.qdl-key[data-s]').first().evaluate((e) => {
    const a = getComputedStyle(e, '::after');
    return { content: a.content, w: parseFloat(a.width), h: parseFloat(a.height), bg: a.backgroundColor };
  });
  ok(cue.content !== 'none' && cue.w >= 4 && cue.h >= 2 && cue.bg !== 'rgba(0, 0, 0, 0)', `keyboard keys carry a shape cue (${cue.w}×${cue.h})`);
  const tileCue = await page.locator('.qdl-tile[data-s]').first().evaluate((e) => {
    const a = getComputedStyle(e, '::after');
    return { content: a.content, w: parseFloat(a.width) };
  });
  ok(tileCue.content !== 'none' && tileCue.w >= 4, `scored tiles carry a shape cue (${tileCue.w}px)`);

  /* ============ 4. reduced motion: on-screen EERIE, duplicate letters per board ============ */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  ok(await page.evaluate(() => window.UP.reducedMotion()), 'reduced-motion media is active');
  await clickWord('eerie');
  ok((await boards()).every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'eerie'), 'on-screen keys fill every open board');
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(60);
  bs = await boards();
  ok(bs.every((b) => !b.rows.some((r) => r.tiles.some((t) => t.flip))), 'reduced motion reveals without flips');
  ok(scoredRows(bs[0])[1].tiles.map((t) => t.s).join('') === 'paaaa' && scoredRows(bs[1])[1].tiles.map((t) => t.s).join('') === 'aapac' && scoredRows(bs[2])[1].tiles.map((t) => t.s).join('') === 'aaaac' && scoredRows(bs[3])[1].tiles.map((t) => t.s).join('') === 'paapa', 'EERIE scores differently on each board: ABBEY paaaa, CRANE aapac, SLATE aaaac, ADIEU paapa');
  ok(JSON.stringify((await state()).daily.g[1].r) === JSON.stringify([[1, 0, 0, 0, 0], [0, 0, 1, 0, 2], [0, 0, 0, 0, 2], [1, 0, 0, 1, 0]]), 'EERIE results saved for all four boards');
  await expectKeys(KNOWN, ['bobby', 'eerie'], 'keyboard aggregates both guesses across all boards');
  const kk = await keysInfo();
  ok(kk.e.s === 'c' && kk.r.s === 'p' && kk.i.s === 'p' && kk.b.s === 'c' && kk.y.s === 'c' && kk.o.s === 'a', 'E green (boards 3/4), R amber (CRANE), I amber (ADIEU), B/Y green, O grey');

  /* ============ 5. reload persistence, including the partial row ============ */
  await reload();
  ok((await caption()) === `Daily #${dayNo}` && (await page.locator('.result').count()) === 0, 'reload keeps the daily in progress');
  await checkBoards(KNOWN, ['bobby', 'eerie'], 'reload restores both scored rows on every board with exact colours');
  await expectKeys(KNOWN, ['bobby', 'eerie'], 'reload restores the aggregated keyboard');
  await page.keyboard.type('ab');
  ok((await state()).daily.cur === 'ab', 'partial row saved again');
  await reload();
  bs = await boards();
  ok((await state()).daily.cur === 'ab' && bs.every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'ab' && activeRow(b).tiles[2].cursor), 'reload restores the partially typed row and its cursor on every open board');
  await pressBack(2);
  ok((await state()).daily.cur === '', 'partial row cleared');

  /* ============ 6. solved boards lock, keep their rows and lose the cursor ============ */
  await typeWord('abbey');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  const g3 = ['bobby', 'eerie', 'abbey'];
  await checkBoards(KNOWN, g3, 'guessing ABBEY solves board 1 and scores on the other three');
  bs = await boards();
  ok(bs[0].solved && bs[0].tag === '\u2713 Solved' && !bs[0].rows.some((r) => r.active) && bs[0].rows.length === 3, 'board 1 shows three rows, is tagged Solved and has no active row');
  ok(bs.slice(1).every((b) => !b.solved && b.rows.length === 4 && activeRow(b).tiles[0].cursor), 'the three open boards show the new row plus an empty active row with a cursor');
  ok((await page.locator('.qdl-tile.is-cursor').count()) === 3, 'cursor tiles exist only on the three open boards');
  ok((await caption()) === 'Board 1 solved', `a solved board is announced in the caption (${await caption()})`);
  ok((await status()).includes('Board 1 solved.'), 'live status announces which board was solved');
  s = await state();
  ok(s.daily.done === 'play' && s.daily.g.length === 3, 'game continues while boards remain open');
  await typeWord('sl');
  bs = await boards();
  ok(activeRow(bs[0]) === undefined && bs[0].rows.length === 3 && bs.slice(1).every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'sl' && activeRow(b).tiles[2].cursor), 'typing appears on open boards only; the solved board stays locked');
  await pressBack(2);
  await clickWord('crane');
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(60);
  await checkBoards(KNOWN, ['bobby', 'eerie', 'abbey', 'crane'], 'guessing CRANE solves board 2 only on the open boards');
  bs = await boards();
  ok(bs[0].rows.length === 3 && bs[1].rows.length === 4 && bs[1].solved && bs[2].rows.length === 5 && bs[3].rows.length === 5, 'board 1 stays at 3 rows, board 2 locks at 4 rows, open boards grow to 5');
  ok(bs[0].solved && bs[1].solved && !bs[2].solved && !bs[3].solved && (await page.locator('.qdl-tile.is-cursor').count()) === 2, 'solved boards 1 and 2 are locked; only boards 3 and 4 have cursors');
  ok((await caption()) === 'Board 2 solved', 'second solved board is named in the caption');

  /* ============ 7. win on the ninth guess, overlay, share, stats ============ */
  const dailyStats = { played: 2, won: 1, streak: 0, best: 5 };
  const practiceStats = { played: 3, won: 2, streak: 1, best: 6 };
  const eight = ['abbey', 'crane', 'slate', 'bobby', 'eerie', 'about', 'above', 'adopt'];
  const winState = fullState('practice', dailyState(expectedDaily, []), practiceState(KNOWN, eight), [0, 1, 2, 3]);
  await craft(winState, { daily: dailyStats, practice: practiceStats });
  await reload();
  ok((await page.locator('.result').count()) === 0 && (await caption()) === 'Practice', 'eight-guess practice state loads in progress');
  await checkBoards(KNOWN, eight, 'eight saved guesses rebuild the boards: boards 1–3 solved, board 4 open');
  bs = await boards();
  ok(bs[0].rows.length === 1 && bs[1].rows.length === 2 && bs[2].rows.length === 3 && bs[3].rows.length === 9 && activeRow(bs[3]) !== undefined, 'solved boards keep short histories; the open board has eight rows plus its active row');
  ok((await page.locator('.qdl-tile.is-cursor').count()) === 1, 'only the open board has a cursor');
  await expectKeys(KNOWN, eight, 'keyboard aggregates the eight saved guesses across boards');
  await typeWord('adieu');
  bs = await boards();
  ok(activeRow(bs[3]).tiles.map((t) => t.ch).join('') === 'adieu' && bs.slice(0, 3).every((b) => !b.rows.some((r) => r.active)), 'ADIEU appears only on the last open board');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await resultTitle()) === 'Down to the wire.', `win overlay appears after the ninth guess (${await resultTitle()})`);
  ok((await page.locator('.result__kicker').textContent()).trim().toLowerCase() === 'practice \u00b7 solved in 9', 'win kicker names the mode and guess count');
  ok((await page.locator('.result__text').textContent()).trim() === 'All four words cleared. Streak 2, best 6.', `win text summarises streak and best (${(await page.locator('.result__text').textContent()).trim()})`);
  let rs = await resultStats();
  ok(rs.join(' | ') === 'Word 1 ABBEY | Word 2 CRANE | Word 3 SLATE | Word 4 ADIEU | Guesses 9 / 9', `win overlay lists the four words and guesses used (${rs.join(' | ')})`);
  ok((await resultButtons()).join('|') === 'Share result|Play again', `win actions are Share + Play again (${(await resultButtons()).join('|')})`);
  let st = await stats();
  ok(st.practice.played === 4 && st.practice.won === 3 && st.practice.streak === 2 && st.practice.best === 6, `practice stats update on the ninth-guess win (${JSON.stringify(st.practice)})`);
  ok(JSON.stringify(st.daily) === JSON.stringify(dailyStats), 'daily stats stay separate from practice stats');
  await checkBoards(KNOWN, eight.concat(['adieu']), 'after the win all four boards show their solved rows');
  bs = await boards();
  ok(bs.every((b) => b.solved && !b.rows.some((r) => r.active)) && (await page.locator('.qdl-tile.is-cursor').count()) === 0, 'every board is locked and no cursor remains after the win');
  await expectKeys(KNOWN, eight.concat(['adieu']), 'post-win keyboard includes the final guess');
  const fitWin = await page.evaluate(() => {
    const panel = document.querySelector('.result__panel').getBoundingClientRect();
    const mount = document.querySelector('[data-overlay]').getBoundingClientRect();
    return { top: Math.round(panel.top), bottom: Math.round(panel.bottom), left: Math.round(panel.left), right: Math.round(panel.right), vw: window.innerWidth, vh: window.innerHeight, mTop: Math.round(mount.top), mBottom: Math.round(mount.bottom), mH: Math.round(mount.height) };
  });
  ok(fitWin.top >= 0 && fitWin.bottom <= fitWin.vh && fitWin.left >= 0 && fitWin.right <= fitWin.vw, `win overlay fits the viewport after auto-scroll (${JSON.stringify(fitWin)})`);
  ok(fitWin.top >= fitWin.mTop - 1 && fitWin.bottom <= fitWin.mBottom + 1, 'win overlay panel sits inside its stage mount');
  await shot('win');
  const winShare = shareText(KNOWN, eight.concat(['adieu']), '1UP Quordle \u00B7 Practice 9/9');
  await mockClipboard('write');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(140);
  ok((await page.evaluate(() => window.__copied)) === winShare, 'win Share copies the title plus four board blocks (one per board)');
  ok(winShare.split('\n\n').length === 5 && winShare.split('\n\n')[0] === '1UP Quordle \u00B7 Practice 9/9', 'share text has a header and four board blocks');
  ok(!/[A-Z]{5}/.test(winShare), 'share text contains no letters or answers, only emoji grids');
  ok((await latestToast()) === 'Copied' && (await resultTitle()) === 'Down to the wire.', 'share shows Copied and reopens the overlay');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.mode === 'practice' && s.practice.done === 'play' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Play again starts a fresh practice round');
  ok(s.practice.a.length === 4 && new Set(s.practice.a).size === 4 && s.used.length === 8, 'new practice round has four distinct answers and grew the used pool by four');
  ok(s.practice.i.every((k) => !winState.used.includes(k)), 'new practice answers avoid every index already used in the pool');
  ok(JSON.stringify(await stats()) === JSON.stringify({ daily: dailyStats, practice: { played: 4, won: 3, streak: 2, best: 6 } }), 'Play again leaves both stat records untouched');

  /* ============ 8. practice pool: avoid repeats, reset when fewer than four remain ============ */
  const n = answers.length;
  const spareIdx = [5, 40, 80, 120, 160, 200];
  const usedMinusSix = [];
  for (let i = 0; i < n; i++) if (!spareIdx.includes(i)) usedMinusSix.push(i);
  const donePractice = { v: 1, mode: 'practice', used: usedMinusSix, daily: dailyState(expectedDaily, []), practice: practiceState(KNOWN, KNOWN, { done: 'win' }) };
  await craft(donePractice, { daily: zero(), practice: { played: 1, won: 1, streak: 1, best: 4 } });
  await reload();
  ok((await resultTitle()) === 'Sharp.' && (await resultButtons()).join('|') === 'Share result|Play again', 'finished practice board restores its overlay after reload');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.practice.i.length === 4 && new Set(s.practice.i).size === 4 && s.practice.i.every((k) => spareIdx.includes(k)), `new practice round draws only from the unused answers (${s.practice.i.join(',')})`);
  ok(s.used.length === n - 2 && new Set(s.used).size === n - 2, 'used pool records all previous plus the four new picks');
  ok((await stats()).practice.played === 1, 'practice stats survive the pool check');
  const usedMinusTwo = [];
  for (let i = 0; i < n; i++) if (i !== 7 && i !== 8) usedMinusTwo.push(i);
  await craft({ v: 1, mode: 'practice', used: usedMinusTwo, daily: dailyState(expectedDaily, []), practice: practiceState(KNOWN, KNOWN, { done: 'win' }) }, { daily: zero(), practice: { played: 1, won: 1, streak: 1, best: 4 } });
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.used.length === 4 && new Set(s.used).size === 4 && s.practice.i.every((k) => s.used.includes(k)) && new Set(s.practice.i).size === 4, 'when fewer than four unused answers remain the pool resets and four new distinct words are drawn');
  ok((await stats()).practice.played === 1, 'pool reset does not touch stats');

  /* ============ 9. practice loss on the ninth wrong guess, share fallback, replay ============ */
  const eightWrong = ['bobby', 'eerie', 'about', 'above', 'adopt', 'adult', 'after', 'agent'];
  const lossPractice = { played: 4, won: 2, streak: 3, best: 5 };
  await craft(fullState('practice', dailyState(expectedDaily, []), practiceState(KNOWN, eightWrong), [0, 1]), { daily: dailyStats, practice: lossPractice });
  ok((await page.locator('.result').count()) === 0, 'eight wrong practice guesses still leave one guess');
  await typeWord('agree');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await resultTitle()) === 'Out of guesses.', 'ninth wrong guess shows the loss overlay');
  ok((await page.locator('.result__kicker').textContent()).trim().toLowerCase() === 'practice \u00b7 out of guesses', 'loss kicker names the mode and outcome');
  ok((await page.locator('.result__text').textContent()).trim() === 'The ninth guess is spent. All four words are below.', 'loss text explains the outcome');
  rs = await resultStats();
  ok(rs.join(' | ') === 'Word 1 ABBEY | Word 2 CRANE | Word 3 SLATE | Word 4 ADIEU | Guesses 9 / 9', 'loss overlay reveals all four words and the guesses used');
  ok((await resultButtons()).join('|') === 'Play again|Share result', 'loss actions are Play again + Share');
  st = await stats();
  ok(st.practice.played === 5 && st.practice.won === 2 && st.practice.streak === 0 && st.practice.best === 5, `practice loss records a played game, resets the streak and keeps the best (${JSON.stringify(st.practice)})`);
  ok(JSON.stringify(st.daily) === JSON.stringify(dailyStats), 'practice loss leaves daily stats alone');
  const lossWords = eightWrong.concat(['agree']);
  await checkBoards(KNOWN, lossWords, 'loss boards keep all nine scored rows on every unsolved board');
  bs = await boards();
  ok(bs.every((b) => !b.solved && b.rows.length === 9 && !b.rows.some((r) => r.active)) && (await page.locator('.qdl-tile.is-cursor').count()) === 0, 'no cursors remain on a lost game and boards show nine rows each');
  const lossShare = shareText(KNOWN, lossWords, '1UP Quordle \u00B7 Practice X/9');
  await mockClipboard('reject');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(140);
  ok((await page.evaluate(() => window.__exec)) === 'copy' && (await page.evaluate(() => window.__fbText)) === lossShare, 'fallback copy sends the same four-board loss grid when the clipboard API rejects');
  ok((await latestToast()) === 'Copied' && (await resultTitle()) === 'Out of guesses.', 'loss share shows Copied and reopens the overlay');
  const fitLoss = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect(), m = document.querySelector('[data-overlay]').getBoundingClientRect();
    return { top: Math.round(p.top), bottom: Math.round(p.bottom), vh: window.innerHeight, mTop: Math.round(m.top), mBottom: Math.round(m.bottom) };
  });
  ok(fitLoss.top >= 0 && fitLoss.bottom <= fitLoss.vh && fitLoss.top >= fitLoss.mTop - 1 && fitLoss.bottom <= fitLoss.mBottom + 1, `loss overlay fits the viewport and mount (${JSON.stringify(fitLoss)})`);
  await shot('loss');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.practice.done === 'play' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Play again from a loss opens a new practice round');
  ok((await stats()).practice.played === 5 && (await stats()).practice.streak === 0, 'Play again does not rewrite practice stats');

  /* ============ 10. HUD stats, mode switching, Daily win, lock, reload, share ============ */
  const richDaily = { played: 2, won: 2, streak: 2, best: 7 };
  const richPractice = { played: 5, won: 5, streak: 5, best: 4 };
  const dailyMid = fullState('daily', dailyState(KNOWN, ['bobby', 'eerie']), practiceState(['about', 'above', 'adult', 'after'], []), [0, 1]);
  await craft(dailyMid, { daily: richDaily, practice: richPractice });
  ok((await page.locator('[data-streak]').textContent()) === '2' && (await page.locator('[data-best]').textContent()) === '7/9', 'HUD shows the daily streak and best guesses (2, 7/9)');
  ok((await page.locator('[data-new]').textContent()).trim() === 'Practice', 'HUD action reads Practice in daily mode');
  await page.click('[data-mode-btn="practice"]');
  await page.waitForTimeout(80);
  s = await state();
  ok(s.mode === 'practice' && (await caption()) === 'Practice' && (await page.locator('[data-mode-btn="practice"]').getAttribute('aria-pressed')) === 'true', 'Practice tab switches mode and caption');
  ok((await page.locator('[data-streak]').textContent()) === '5' && (await page.locator('[data-best]').textContent()) === '4/9', 'HUD switches to practice stats (streak 5, best 4/9)');
  ok(JSON.stringify(s.practice.a) === JSON.stringify(['about', 'above', 'adult', 'after']) && s.practice.g.length === 0 && (await page.locator('[data-new]').textContent()).trim() === 'New', 'switching to an in-progress practice board keeps it and relabels the HUD action to New');
  await page.keyboard.type('ab');
  ok((await state()).practice.cur === 'ab', 'practice typing is saved');
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(80);
  ok((await caption()) === `Daily #${dayNo}` && (await state()).mode === 'daily' && (await boards())[0].rows.length === 3, 'switching back restores the daily board in progress');
  // finish the daily from here: ABBEY, CRANE, SLATE, ADIEU -> 6 guesses
  for (const w of ['abbey', 'crane', 'slate', 'adieu']) {
    await typeWord(w);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(70);
  }
  ok((await resultTitle()) === 'Well played.', `daily win overlay appears after six guesses (${await resultTitle()})`);
  ok((await page.locator('.result__kicker').textContent()).trim().toLowerCase() === `daily #${dayNo} \u00b7 solved in 6`, 'daily win kicker names the puzzle number and guess count');
  ok((await page.locator('.result__text').textContent()).trim() === 'All four words cleared. Streak 3, best 6.', `daily win text uses updated streak and best (${(await page.locator('.result__text').textContent()).trim()})`);
  st = await stats();
  ok(st.daily.played === 3 && st.daily.won === 3 && st.daily.streak === 3 && st.daily.best === 6, `daily stats update once (${JSON.stringify(st.daily)})`);
  ok(JSON.stringify(st.practice) === JSON.stringify(richPractice), 'practice stats untouched by the daily result');
  const six = ['bobby', 'eerie', 'abbey', 'crane', 'slate', 'adieu'];
  const dailyShare = shareText(KNOWN, six, `1UP Quordle #${dayNo} 6/9`);
  await mockClipboard('write');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(140);
  ok((await page.evaluate(() => window.__copied)) === dailyShare, 'daily Share copies the puzzle-numbered four-board grid');
  ok(dailyShare.split('\n\n')[0] === `1UP Quordle #${dayNo} 6/9` && dailyShare.split('\n\n').length === 5, 'daily share layout: header plus four board blocks');
  await page.getByRole('button', { name: 'Try practice' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.mode === 'practice' && s.practice.cur === 'ab' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Try practice resumes the open practice board');
  // return to daily: finished daily shows its overlay again
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(90);
  ok((await resultTitle()) === 'Well played.', 'returning to the finished daily shows its overlay again');
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(70);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('[data-share]').isEnabled()), 'clicking the active Daily tab closes the overlay; HUD Share is enabled for a finished game');
  await page.keyboard.type('crane');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  s = await state();
  ok(s.daily.g.length === 6 && s.daily.cur === '' && (await page.locator('.qdl-tile.is-cursor').count()) === 0, 'finished daily locks input and has no cursor tiles');
  await mockClipboard('write');
  await page.click('[data-share]');
  await page.waitForTimeout(120);
  ok((await page.evaluate(() => window.__copied)) === dailyShare && (await latestToast()) === 'Copied', 'HUD Share copies the same daily grid and shows Copied');
  ok((await status()).includes('Share grid copied'), 'HUD share is announced in the live region');
  await reload();
  ok((await resultTitle()) === 'Well played.' && (await page.locator('.result__kicker').textContent()).trim().toLowerCase() === `daily #${dayNo} \u00b7 solved in 6`, 'reload restores the finished daily overlay');
  ok(JSON.stringify(await stats()) === JSON.stringify({ daily: { played: 3, won: 3, streak: 3, best: 6 }, practice: richPractice }), 'reload does not count the finished daily twice');
  ok((await page.locator('.result__stat').count()) === 5, 'restored overlay lists the four words plus guesses');

  /* ============ 11. daily loss via the ninth guess + daily stats ============ */
  const dailyLossStats = { played: 4, won: 2, streak: 3, best: 6 };
  await craft(fullState('daily', dailyState(KNOWN, eightWrong), practiceState(['about', 'above', 'adult', 'after'], []), [0, 1]), { daily: dailyLossStats, practice: richPractice });
  ok((await page.locator('.result').count()) === 0, 'daily with eight wrong guesses is still in progress');
  await typeWord('agree');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
  ok((await resultTitle()) === 'Out of guesses.' && (await page.locator('.result__kicker').textContent()).trim().toLowerCase() === `daily #${dayNo} \u00b7 out of guesses`, 'daily loss overlay names the daily puzzle');
  ok((await resultButtons()).join('|') === 'Try practice|Share result', 'daily loss actions are Try practice + Share');
  st = await stats();
  ok(st.daily.played === 5 && st.daily.won === 2 && st.daily.streak === 0 && st.daily.best === 6, `daily loss records a played game, breaks the streak and keeps best (${JSON.stringify(st.daily)})`);
  const dailyLossShare = shareText(KNOWN, lossWords, `1UP Quordle #${dayNo} X/9`);
  await mockClipboard('write');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(130);
  ok((await page.evaluate(() => window.__copied)) === dailyLossShare, 'daily loss Share copies X/9 with all four nine-row boards');
  await page.getByRole('button', { name: 'Try practice' }).click();
  await page.waitForTimeout(90);
  s = await state();
  ok(s.mode === 'practice' && s.practice.done === 'play' && s.practice.g.length === 0 && s.practice.cur === '' && (await page.locator('.result').count()) === 0, 'Try practice opens a fresh practice round from a finished daily');
  // HUD New in practice mode rotates the word immediately
  const beforeNew = clone(s.practice.a);
  const usedBeforeNew = s.used.length;
  await page.click('[data-new]');
  await page.waitForTimeout(90);
  s = await state();
  ok(s.practice.g.length === 0 && s.practice.done === 'play' && s.used.length === usedBeforeNew + 4 && (await caption()) === 'Practice', 'HUD New starts a fresh practice round and adds four words to the pool');
  ok(beforeNew.length === 4 && s.practice.a.length === 4, 'practice round always has four answers');

  /* ============ 12. mobile 390 × 844 ============ */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const mob0 = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    const r = root.getBoundingClientRect();
    const bs = Array.from(root.querySelectorAll('[data-board]')).map((b) => b.getBoundingClientRect());
    const grid = root.querySelector('[data-grid]').getBoundingClientRect();
    const tile = root.querySelector('.qdl-tile').getBoundingClientRect();
    const boardRow = root.querySelector('.qdl-board__row').getBoundingClientRect();
    const kb = root.querySelector('[data-kb]').getBoundingClientRect();
    const keys = Array.from(root.querySelectorAll('.qdl-key')).map((k) => k.getBoundingClientRect());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth, rootOverflow: root.scrollWidth - root.clientWidth,
      top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight,
      bg: grid.bottom + window.scrollY, kbTop: kb.top + window.scrollY, kbBottom: kb.bottom + window.scrollY,
      tile: +tile.width.toFixed(1), tileH: +tile.height.toFixed(1), rowW: +boardRow.width.toFixed(1),
      keyMinH: Math.min(...keys.map((k) => k.height)), keyMinW: Math.min(...keys.map((k) => k.width)),
      bs: bs.map((x) => ({ l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top + window.scrollY), b: Math.round(x.bottom + window.scrollY), w: +x.width.toFixed(1) })),
      hudH: Math.round(root.querySelector('.qdl__hud').getBoundingClientRect().height)
    };
  });
  ok(mob0.overflow <= 0 && mob0.rootOverflow <= 0, `no horizontal overflow at 390×844 (page ${mob0.overflow}, root ${mob0.rootOverflow})`);
  ok(mob0.tile >= 26 && mob0.tile <= 34 && Math.abs(mob0.tile - mob0.tileH) < 0.6, `mobile tiles are square and 26–34px (${mob0.tile}px)`);
  ok(mob0.bs.every((b) => b.w <= 172) && mob0.bs[0].t === mob0.bs[1].t && mob0.bs[1].l > mob0.bs[0].r && mob0.bs[2].t > mob0.bs[0].b && mob0.bs[0].l === mob0.bs[2].l, `four boards lay out 2 × 2 on mobile, each within ~172px (${mob0.bs.map((b) => b.w).join(',')}px wide)`);
  ok(mob0.bottom <= mob0.vh, `fresh mobile game fits above the fold at 390×844 (bottom ${mob0.bottom} / ${mob0.vh}, top ${mob0.top})`);
  ok(mob0.kbBottom <= mob0.vh && mob0.bg <= mob0.kbTop, `boards and keyboard both fit above the fold on mobile (${Math.round(mob0.bg)} ≤ ${Math.round(mob0.kbTop)}, kb end ${Math.round(mob0.kbBottom)})`);
  ok(mob0.keyMinH >= 36 && mob0.keyMinW >= 26, `mobile keys stay tappable (${mob0.keyMinH}px high, ${mob0.keyMinW.toFixed(1)}px min width)`);
  ok((await page.locator('.qdl__stats').isHidden()) && mob0.hudH <= 40, 'HUD collapses to one compact row on mobile');
  await shot('mobile');

  // mobile mid-game (four scored rows) still fits the fold and stays light theme
  const fourWrong = ['bobby', 'eerie', 'about', 'above'];
  await craft(fullState('daily', dailyState(KNOWN, fourWrong), practiceState(['about', 'above', 'adult', 'after'], []), []), { daily: richDaily, practice: richPractice });
  await page.waitForTimeout(80);
  await checkBoards(KNOWN, fourWrong, 'four scored rows render on every board at mobile width');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const mob4 = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    const r = root.getBoundingClientRect();
    const bs = Array.from(root.querySelectorAll('[data-board]')).map((b) => b.getBoundingClientRect());
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight, bsW: Math.max(...bs.map((b) => b.width)), tile: +root.querySelector('.qdl-tile').getBoundingClientRect().width.toFixed(1) };
  });
  ok(mob4.overflow <= 0, 'no horizontal overflow with four scored rows at 390px');
  ok(mob4.bsW <= 172, `boards stay within ~172px each as rows accumulate (${mob4.bsW.toFixed(1)}px)`);
  const fold3 = mob4.bottom;
  await shot('mobile-mid');
  await page.evaluate(() => {
    const kb = document.querySelector('[data-game="quordle"] [data-kb]');
    window.scrollTo(0, Math.max(0, kb.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2));
  });
  await page.waitForTimeout(40);
  const kbSeen = await page.evaluate(() => {
    const kb = document.querySelector('[data-game="quordle"] [data-kb]').getBoundingClientRect();
    return { top: Math.round(kb.top), bottom: Math.round(kb.bottom), vh: window.innerHeight, scrollY: Math.round(window.scrollY) };
  });
  ok(kbSeen.bottom <= kbSeen.vh + 1 && kbSeen.top >= 0, `keyboard can be brought fully into view with a short scroll when the boards grow (top ${kbSeen.top}, bottom ${kbSeen.bottom}, scrollY ${kbSeen.scrollY})`);
  void fold3;
  await page.evaluate(() => window.scrollTo(0, 0));

  // mobile late game (8 guesses, 3 solved, 1 open) -> finish on-screen -> overlay appears & scrolls into view
  await craft(fullState('practice', dailyState(expectedDaily, []), practiceState(KNOWN, eight), [0, 1]), { daily: richDaily, practice: { played: 3, won: 2, streak: 1, best: 6 } });
  await page.waitForTimeout(80);
  const mob8 = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    const r = root.getBoundingClientRect();
    const keys = Array.from(root.querySelectorAll('.qdl-key')).map((k) => k.getBoundingClientRect());
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, rootOverflow: root.scrollWidth - root.clientWidth, h: Math.round(r.height), tile: +root.querySelector('.qdl-tile').getBoundingClientRect().width.toFixed(1), kbW: Math.round(root.querySelector('[data-kb]').getBoundingClientRect().width), keyMinW: Math.min(...keys.map((k) => k.width)) };
  });
  ok(mob8.overflow <= 0 && mob8.rootOverflow <= 0, 'late mobile game with eight rows on the open board has no horizontal overflow');
  ok(mob8.tile >= 26 && mob8.tile <= 34 && mob8.keyMinW >= 26, `late-game tiles and keys keep their usable size (${mob8.tile}px tile, ${mob8.keyMinW.toFixed(1)}px min key)`);
  await clickWord('adieu');
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(160);
  ok((await resultTitle()) === 'Down to the wire.', 'mobile ninth-guess win shows the result overlay');
  const mobWin = await page.evaluate(() => {
    const panel = document.querySelector('.result__panel').getBoundingClientRect();
    const mount = document.querySelector('[data-overlay]').getBoundingClientRect();
    return { top: Math.round(panel.top), bottom: Math.round(panel.bottom), left: Math.round(panel.left), right: Math.round(panel.right), vw: window.innerWidth, vh: window.innerHeight, scrollY: Math.round(window.scrollY), mTop: Math.round(mount.top), mBottom: Math.round(mount.bottom), overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  ok(mobWin.left >= 0 && mobWin.right <= mobWin.vw && mobWin.top >= 0 && mobWin.bottom <= mobWin.vh, `mobile win overlay is fully inside the viewport after auto-scroll (${JSON.stringify(mobWin)})`);
  ok(mobWin.top >= mobWin.mTop - 1 && mobWin.bottom <= mobWin.mBottom + 1, 'mobile win overlay fits inside its stage mount');
  ok(mobWin.overflow <= 0, 'no horizontal overflow with the mobile overlay open');
  await shot('mobile-win');

  // mobile dark mode mid-game
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(90);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on at mobile width');
  await craft(fullState('daily', dailyState(KNOWN, ['bobby', 'eerie', 'about']), practiceState(['about', 'above', 'adult', 'after'], []), []), { daily: richDaily, practice: richPractice });
  await checkBoards(KNOWN, ['bobby', 'eerie', 'about'], 'three scored rows render for the dark mobile contrast check');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const contrast = await page.evaluate(() => {
    const lum = (c) => {
      const m = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    const ratio = (el) => { const cs = getComputedStyle(el); const a = lum(cs.color), b = lum(cs.backgroundColor); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
    return { tiles: Array.from(document.querySelectorAll('.qdl-tile[data-s]')).map(ratio), keys: Array.from(document.querySelectorAll('.qdl-key[data-s]')).map(ratio), overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  ok(contrast.tiles.length >= 20 && contrast.keys.length >= 6 && contrast.tiles.every((r) => r >= 4.5) && contrast.keys.every((r) => r >= 4.5), `dark mode tile and key text meets 4.5:1 on mobile (min tile ${Math.min(...contrast.tiles)}, min key ${Math.min(...contrast.keys)})`);
  ok(contrast.overflow <= 0, 'no horizontal overflow in dark mobile view');
  await shot('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);

  /* ============ 13. desktop dark mid-game screenshot + light playing shot ============ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  await craft(fullState('daily', dailyState(KNOWN, ['bobby', 'eerie']), practiceState(['about', 'above', 'adult', 'after'], []), []), { daily: richDaily, practice: richPractice });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const deskFold = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, bottom: Math.round(root.getBoundingClientRect().bottom + window.scrollY), vh: window.innerHeight };
  });
  ok(deskFold.overflow <= 0 && deskFold.bottom <= deskFold.vh, `two guesses still fit above the fold at 1280×800 (bottom ${deskFold.bottom} / ${deskFold.vh})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme on at desktop width');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(300);
  await shot('playing');

  /* ============ 14. tomorrow: lock lifts, next seeded daily ============ */
  const statsBefore = JSON.stringify(await stats());
  const realNow = new Date();
  const tm = new Date(realNow.getFullYear(), realNow.getMonth(), realNow.getDate() + 1, 12, 0, 0);
  const tmKey = `${tm.getFullYear()}-${pad(tm.getMonth() + 1)}-${pad(tm.getDate())}`;
  const tmNo = Math.max(1, Math.round((Date.UTC(tm.getFullYear(), tm.getMonth(), tm.getDate()) - EPOCH) / 86400000) + 1);
  const tmWords = dailyWords(tmNo);
  await page.evaluate((ms) => sessionStorage.setItem('qdl-fake-now', String(ms)), tm.getTime());
  await reload();
  s = await state();
  ok((await caption()) === `Daily #${tmNo}` && s.daily.d === tmKey && JSON.stringify(s.daily.a) === JSON.stringify(tmWords) && s.daily.g.length === 0 && s.daily.done === 'play', `a new local date unlocks a fresh deterministic daily (${tmKey} → ${tmWords.join(', ')})`);
  ok((await page.locator('.result').count()) === 0 && (await boards()).every((b) => b.rows.length === 1 && b.rows[0].active), 'tomorrow’s daily starts with four empty boards and no overlay');
  await typeWord('ab');
  ok((await state()).daily.cur === 'ab' && (await boards()).every((b) => activeRow(b).tiles.map((t) => t.ch).join('') === 'ab'), 'typing works again on the new daily');
  ok(JSON.stringify(await stats()) === statsBefore, 'stats carry over to the next day untouched');
  await page.evaluate(() => sessionStorage.removeItem('qdl-fake-now'));
  await reload();
  s = await state();
  ok(s.daily.d === today && JSON.stringify(s.daily.a) === JSON.stringify(expectedDaily) && s.daily.g.length === 0 && (await caption()) === `Daily #${dayNo}`, 'back on today’s date the game serves today’s daily again');

  /* ============ 15. fetch failure + retry ============ */
  await page.evaluate(() => sessionStorage.setItem('qdl-fail-fetch', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.qdl__notice');
  ok((await page.locator('.qdl__notice').textContent()).includes('could not be loaded') && (await page.locator('.qdl__notice').getAttribute('role')) === 'alert', 'missing word data shows a short error notice');
  ok((await caption()) === 'Word list unavailable' && (await page.locator('.qdl-key').first().isDisabled()) && (await page.locator('[data-new]').isDisabled()) && (await page.locator('[data-mode-btn="daily"]').isDisabled()), 'error state disables the keyboard and controls and updates the caption');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Try again'), 'Try again is focused in the error state');
  await page.evaluate(() => window.scrollTo(0, 0));
  const mobErr = await page.evaluate(() => {
    const root = document.querySelector('[data-game="quordle"]');
    const box = root.querySelector('.qdl__notice').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, top: Math.round(box.top), bottom: Math.round(box.bottom), vh: window.innerHeight };
  });
  ok(mobErr.overflow <= 0 && mobErr.top >= 0 && mobErr.bottom <= mobErr.vh, `error notice fits the mobile viewport (${JSON.stringify(mobErr)})`);
  await page.evaluate(() => { window.fetch = window.__realFetch; });
  await page.click('.qdl__notice button');
  await ready();
  ok((await caption()) === `Daily #${dayNo}` && (await page.locator('.qdl__notice').count()) === 0 && (await page.locator('.qdl-key').first().isEnabled()) && (await page.locator('[data-new]').isEnabled()), 'Try again recovers and boots the game');
  await page.evaluate(() => sessionStorage.removeItem('qdl-fail-fetch'));
  await reload();
  ok((await page.locator('[data-board]').count()) === 4 && (await page.locator('.qdl-key').first().isEnabled()), 'clean reload after the failure test is healthy');
}
