// Daily Word (wordle) — per-game test module (WIP harness + `npm run test`).
import { readFileSync } from 'node:fs';

import { daily } from './_daily.mjs';
const DATA = JSON.parse(readFileSync('assets/data/wordle.json', 'utf8'));
const answers = DATA.answers;
const validSet = new Set(DATA.valid);
const EPOCH = Date.UTC(2021, 5, 19);
const EMOJI = ['\u2B1B', '\uD83D\uDFE8', '\uD83D\uDFE9'];
const CODE = ['a', 'p', 'c'];
const pad = (n) => (n < 10 ? '0' + n : '' + n);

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
const codeOf = (arr) => arr.map((v) => CODE[v]).join('');
const emojiRow = (guess, answer) => score(guess, answer).map((v) => EMOJI[v]).join('');
const keyMap = (pairs) => {
  const best = {};
  for (const [w, a] of pairs) {
    const r = score(w, a);
    for (let i = 0; i < 5; i++) {
      const ch = w[i];
      if (best[ch] === undefined || r[i] > best[ch]) best[ch] = r[i];
    }
  }
  const out = {};
  for (const ch in best) out[ch] = CODE[best[ch]];
  return out;
};
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const dayNo = Math.max(1, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 86400000) + 1);
const dailyAnswer = answers[daily.pick(answers.length, 'wordle', dayNo - 1)];
const zero = () => ({ played: 0, wins: 0, streak: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] });
const zeroStats = () => ({ daily: zero(), practice: zero() });
const clone = (o) => JSON.parse(JSON.stringify(o));

export default async function ({ page, ok, shot }) {
  /* ---------- helpers ---------- */
  const getStore = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem('1up:v1:wordle:' + key) || 'null'), k);
  const state = () => getStore('state');
  const stats = () => getStore('stats');
  const caption = async () => (await page.locator('[data-caption]').textContent()).trim();
  const status = async () => (await page.locator('[data-status]').textContent()).trim();
  const tilesRow = (r) => page.locator(`.wdl__row[data-row="${r}"] .wdl-tile`).evaluateAll((els) => els.map((e) => ({
    ch: e.firstElementChild.textContent, s: e.getAttribute('data-s') || '', flip: e.classList.contains('is-flip'), pop: e.classList.contains('is-pop'), filled: e.classList.contains('is-filled')
  })));
  const rowWord = async (r) => (await tilesRow(r)).map((t) => t.ch).join('');
  const rowStates = async (r) => (await tilesRow(r)).map((t) => t.s).join('');
  const keys = () => page.locator('.wdl-key').evaluateAll((els) => {
    const o = {};
    els.forEach((e) => {
      const k = e.getAttribute('data-key');
      if (k.length === 1) o[k] = { s: e.getAttribute('data-s') || '', label: e.getAttribute('aria-label') };
    });
    return o;
  });
  const expectKeys = async (pairs, label) => {
    const k = await keys();
    const want = keyMap(pairs);
    const diffs = [];
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const got = k[ch].s;
      const exp = want[ch] || '';
      if (got !== exp) diffs.push(`${ch}:${got || '-'}≠${exp || '-'}`);
      const word = got === 'c' ? 'correct' : got === 'p' ? 'present' : got === 'a' ? 'absent' : '';
      const expLabel = ch.toUpperCase() + (word ? ', ' + word : '');
      if (k[ch].label !== expLabel) diffs.push(`${ch} aria "${k[ch].label}"≠"${expLabel}"`);
    }
    ok(diffs.length === 0, label + (diffs.length ? ' (' + diffs.slice(0, 6).join(' ') + ')' : ''));
  };
  const ready = async () => {
    await page.waitForSelector('[data-game="wordle"][data-ready="1"]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(40);
  };
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  };
  const craft = async (st, statsObj) => {
    await page.evaluate(({ st, statsObj }) => {
      localStorage.setItem('1up:v1:wordle:state', JSON.stringify(st));
      if (statsObj) localStorage.setItem('1up:v1:wordle:stats', JSON.stringify(statsObj));
    }, { st, statsObj: statsObj || null });
    await reload();
  };
  const typeKeys = async (word) => {
    for (const ch of word) await page.keyboard.press(ch);
  };
  const clearTyped = async (n) => {
    for (let i = 0; i < n; i++) await page.keyboard.press('Backspace');
  };
  const resultTitle = async () => ((await page.locator('.result__title').count()) ? (await page.locator('.result__title').textContent()).trim() : '');
  const resultStats = async () => page.locator('.result__stat').evaluateAll((els) => els.map((e) => e.querySelector('dt').textContent.trim() + ' ' + e.querySelector('dd').textContent.trim()));
  const resultButtons = async () => page.locator('.result__actions button').evaluateAll((els) => els.map((e) => e.textContent.trim()));
  const latestToast = async () => ((await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()).trim() : '');
  const mockClipboard = async (mode = 'write') => {
    await page.evaluate((mode) => {
      window.__copied = null;
      window.__fbText = null;
      window.__exec = null;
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

  /* ---------- init scripts: optional fake clock + optional fetch failure ---------- */
  await page.addInitScript(() => {
    const fixed = sessionStorage.getItem('wdl-fake-now');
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
    if (sessionStorage.getItem('wdl-fail-fetch') === '1') {
      const real = window.fetch.bind(window);
      window.__realFetch = real;
      window.fetch = function (url, opts) {
        if (String(url).indexOf('wordle.json') !== -1) return Promise.reject(new Error('offline test'));
        return real(url, opts);
      };
    }
  });

  await page.evaluate(() => { Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:wordle:')).forEach((k) => localStorage.removeItem(k)); });
  await reload();

  /* ============ 1. initial state, daily determinism, structure ============ */
  ok((await page.locator('[data-game="wordle"]').count()) === 1, 'root element renders');
  ok((await page.locator('.wdl-tile').count()) === 30, '6 × 5 tile grid renders 30 tiles');
  ok((await page.locator('.wdl-key').count()) === 28, 'keyboard renders 26 letters plus Enter and Backspace');
  ok((await page.locator('.wdl__krow').count()) === 3, 'keyboard has three rows');
  ok((await caption()) === `Daily #${dayNo}`, `daily caption shows Daily #${dayNo}`);
  let s = await state();
  ok(s && s.mode === 'daily' && s.daily.d === today && s.daily.a === dailyAnswer && s.daily.g.length === 0 && s.daily.done === 'play', `fresh daily is deterministic from the local date (${dailyAnswer})`);
  ok((await rowWord(0)) === '' && (await rowStates(0)) === '', 'board starts empty');
  ok((await page.locator('.result').count()) === 0, 'no overlay on a fresh daily');
  ok((await page.locator('[data-share]').isDisabled()), 'HUD share is disabled while playing');
  ok((await page.locator('[data-stats]').isEnabled()) && (await page.locator('[data-mode-btn="practice"]').isEnabled()), 'stats and mode controls are enabled');
  await reload();
  s = await state();
  ok(s.daily.a === dailyAnswer && s.daily.d === today && (await caption()) === `Daily #${dayNo}`, 'reload on the same date gives the same daily puzzle');
  ok(answers.length >= 500 && answers.length <= 2500, `answers list holds ${answers.length} words (500–2500)`);
  ok(validSet.has('babes') && validSet.has('acted') && validSet.has('acres') && answers.includes('abbey'), 'ABBEY is an answer and BABES, ACTED and ACRES are valid guesses');

  /* fold at 1280 × 800 */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(180);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const lap = await page.evaluate(() => {
    const root = document.querySelector('[data-game="wordle"]');
    const r = root.getBoundingClientRect();
    const board = root.querySelector('[data-board]').getBoundingClientRect();
    const kb = root.querySelector('[data-kb]').getBoundingClientRect();
    const tile = root.querySelector('.wdl-tile').getBoundingClientRect();
    const key = root.querySelector('.wdl-key').getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight,
      boardBottom: Math.round(board.bottom), kbTop: Math.round(kb.top), kbBottom: Math.round(kb.bottom),
      tile: +tile.width.toFixed(1), keyH: +key.height.toFixed(1)
    };
  });
  ok(lap.overflow <= 0, `no horizontal overflow at 1280×800 (${lap.overflow})`);
  ok(lap.bottom <= lap.vh, `whole game above the fold at 1280×800 (bottom ${lap.bottom} / ${lap.vh}, top ${lap.top})`);
  ok(lap.kbBottom <= lap.vh && lap.boardBottom <= lap.kbTop, `board and keyboard both fit above the fold without overlap (${lap.boardBottom} ≤ ${lap.kbTop}, kb end ${lap.kbBottom})`);
  ok(lap.tile >= 38 && lap.keyH >= 36, `tiles and keys are comfortably sized on desktop (${lap.tile}px tile, ${lap.keyH}px key)`);
  await shot('initial');

  /* ============ 2. invalid guesses shake and cost nothing ============ */
  // modifier combos, form fields and open dialogs never reach the board
  await page.keyboard.press('Control+a');
  ok((await state()).daily.cur === '', 'modifier key combos (Ctrl+A) do not type');
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'wdl-probe'; document.querySelector('[data-game="wordle"]').appendChild(i); i.focus(); });
  await page.keyboard.type('q');
  ok((await state()).daily.cur === '', 'typing into a focused input is ignored by the game');
  await page.evaluate(() => { document.getElementById('wdl-probe').remove(); const d = document.createElement('dialog'); d.id = 'wdl-dlg'; d.setAttribute('open', ''); d.textContent = 'probe'; document.querySelector('[data-game="wordle"]').appendChild(d); });
  await page.keyboard.type('q');
  ok((await state()).daily.cur === '', 'typing while a dialog is open is ignored by the game');
  await page.evaluate(() => document.getElementById('wdl-dlg').remove());
  await page.keyboard.type('abc');
  ok(['a', 'b', 'c'].join('') === (await rowWord(0)).slice(0, 3) && (await rowWord(0)).length === 3, 'physical letter keys fill the current row');
  ok((await page.locator('.wdl-tile.is-pop').count()) > 0, 'typed tiles get a quick pop class');
  ok((await state()).daily.cur === 'abc', 'partial row is saved');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(40);
  ok((await caption()) === 'Not enough letters' && (await page.locator('[data-caption]').getAttribute('class')).includes('is-msg'), 'too-short guess shows "Not enough letters"');
  ok((await status()).includes('Not enough letters'), 'too-short guess is announced in the live region');
  ok((await page.locator('.wdl__row.is-shake').count()) === 1, 'too-short guess shakes the current row');
  s = await state();
  ok(s.daily.g.length === 0 && s.daily.cur === 'abc', 'too-short guess consumes no row and keeps the typed letters');
  ok((await rowStates(0)) === '', 'too-short row has no scored tiles');
  await page.waitForTimeout(520);
  ok((await page.locator('.wdl__row.is-shake').count()) === 0, 'shake class clears itself');
  await clearTyped(3);
  ok((await rowWord(0)) === '' && (await state()).daily.cur === '', 'Backspace deletes typed letters (and their saved buffer)');

  // on-screen keys, pointer input, non-word rejection
  for (let i = 0; i < 5; i++) await page.click('[data-key="z"]');
  ok((await rowWord(0)) === 'zzzzz' && (await state()).daily.cur === 'zzzzz', 'on-screen keys type five letters');
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(40);
  ok((await caption()) === 'Not in word list' && (await page.locator('.wdl__row.is-shake').count()) === 1, 'unknown word shows "Not in word list" and shakes');
  s = await state();
  ok(s.daily.g.length === 0 && s.daily.cur === 'zzzzz', 'unknown word is rejected without using a guess');
  ok((await rowStates(0)) === '', 'unknown word leaves tiles unscored');
  await page.waitForTimeout(480);
  for (let i = 0; i < 5; i++) await page.click('[data-key="back"]');
  ok((await rowWord(0)) === '' && (await state()).daily.cur === '', 'on-screen Backspace clears the row');
  // a sixth letter is ignored
  for (let i = 0; i < 6; i++) await page.keyboard.press('q');
  ok((await rowWord(0)) === 'qqqqq', 'typing stops at five letters');

  /* ============ 3. valid guess: staggered flip, exact scoring, keyboard ============ */
  const G1 = ['crane', 'slate', 'adieu', 'bacon', 'about'].find((w) => w !== dailyAnswer && validSet.has(w));
  await clearTyped(5);
  await page.keyboard.type(G1);
  ok((await rowWord(0)) === G1 && (await state()).daily.cur === G1, `typed ${G1.toUpperCase()} into the row`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(50);
  const flips = await page.locator('.wdl__row[data-row="0"] .wdl-tile').evaluateAll((els) => els.map((e) => {
    const cs = getComputedStyle(e);
    return { flip: e.classList.contains('is-flip'), name: cs.animationName, delay: cs.animationDelay, dur: cs.animationDuration };
  }));
  ok(flips.every((f) => f.flip && f.name.includes('wdl-flip')), 'submitted row tiles flip');
  ok(flips.map((f) => f.delay).join(',') === '0s,0.26s,0.52s,0.78s,1.04s', `flip is staggered ~260ms per tile (${flips.map((f) => f.delay).join(' ')})`);
  ok(flips.every((f) => f.dur === '0.5s'), 'each flip lasts 500ms');
  s = await state();
  ok(s.daily.g.length === 1 && s.daily.g[0].w === G1 && s.daily.g[0].r.join('') === score(G1, dailyAnswer).join('') && s.daily.cur === '', 'guess and exact two-pass result are saved immediately');
  ok((await keys())[G1[0]].s === '' || (await keys())[G1[0]].s === keyMap([[G1, dailyAnswer]])[G1[0]], 'keyboard result waits for the flip to finish');
  // fast typing during the flip animation is queued and lands when the reveal ends
  await page.keyboard.press('x');
  ok((await state()).daily.cur === '', 'fast typing is queued, not applied, while the reveal is running');
  await page.waitForTimeout(1600);
  ok((await state()).daily.cur === 'x', 'the queued keystroke lands when the reveal finishes');
  await page.keyboard.press('Backspace');
  ok((await state()).daily.cur === '' && (await rowWord(1)) === '', 'Backspace removes the queued letter');
  const r1 = await tilesRow(0);
  ok(r1.every((t) => !t.flip), 'flip classes are removed when the reveal ends');
  ok(r1.map((t) => t.s).join('') === codeOf(score(G1, dailyAnswer)), `row 1 tiles show the exact score ${codeOf(score(G1, dailyAnswer))}`);
  ok(r1.map((t) => t.ch).join('') === G1, 'row 1 keeps the guessed letters');
  await expectKeys([[G1, dailyAnswer]], 'keyboard aggregates correct > present > absent');
  ok((await status()).startsWith(G1.toUpperCase() + ': ') && (await status()).includes(' absent'), 'live status spells out the per-letter result');
  ok((await caption()) === `Daily #${dayNo}`, 'caption returns to the puzzle label after the reveal');
  const cues = await page.locator('.wdl-key[data-s]').first().evaluate((e) => {
    const a = getComputedStyle(e, '::after');
    return { content: a.content, w: parseFloat(a.width), h: parseFloat(a.height), bg: a.backgroundColor };
  });
  ok(cues.content !== 'none' && cues.w >= 4 && cues.h >= 2 && cues.bg !== 'rgba(0, 0, 0, 0)', `keyboard keys carry a visible shape cue (${cues.w}×${cues.h} ${cues.bg})`);
  const tileCues = await page.locator('.wdl-tile[data-s]').first().evaluate((e) => {
    const a = getComputedStyle(e, '::after');
    return { content: a.content, w: parseFloat(a.width) };
  });
  ok(tileCues.content !== 'none' && tileCues.w >= 5, `revealed tiles carry a visible shape cue (${tileCues.w}px)`);

  /* ============ 4. reload persistence, reduced-motion instant reveal ============ */
  await reload();
  ok((await rowWord(0)) === G1 && (await rowStates(0)) === codeOf(score(G1, dailyAnswer)), 'reload restores revealed row and its colours');
  ok((await page.locator('.wdl-tile.is-flip').count()) === 0, 'reloaded tiles do not replay the flip');
  await expectKeys([[G1, dailyAnswer]], 'reload restores keyboard states');
  ok((await caption()) === `Daily #${dayNo}` && (await page.locator('.result').count()) === 0, 'reload keeps the daily in progress with no overlay');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  ok(await page.evaluate(() => window.UP.reducedMotion()), 'reduced-motion media is active for the next checks');
  const G2 = ['slate', 'crane', 'adieu', 'bacon', 'about', 'pixel'].find((w) => w !== dailyAnswer && w !== G1 && validSet.has(w));
  for (const ch of G2) await page.click(`[data-key="${ch}"]`);
  await page.click('[data-key="enter"]');
  await page.waitForTimeout(60);
  const r2 = await tilesRow(1);
  ok(r2.map((t) => t.s).join('') === codeOf(score(G2, dailyAnswer)) && r2.every((t) => !t.flip), 'reduced motion reveals the guess instantly without flips');
  s = await state();
  ok(s.daily.g.length === 2 && s.daily.g[1].r.join('') === score(G2, dailyAnswer).join(''), 'second guess is scored and saved');
  await expectKeys([[G1, dailyAnswer], [G2, dailyAnswer]], 'keyboard states aggregate across both guesses');

  /* ============ 5. duplicate letters: ABBEY vs BABES, win overlay + share ============ */
  const craftDaily = (a, gWords, extra = {}) => ({
    v: 1, mode: 'daily', used: [],
    daily: Object.assign({ d: today, a, g: gWords.map((w) => ({ w })), done: 'play', cur: '' }, extra),
    practice: null
  });
  await craft(craftDaily('abbey', []), zeroStats());
  ok((await caption()) === `Daily #${dayNo}` && (await rowWord(0)) === '', 'crafted daily (answer ABBEY) loads with an empty board');
  await page.keyboard.type('babes');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await rowStates(0)) === 'ppcca', 'ABBEY vs BABES: both Bs and the A are scored exactly (present, present, correct, correct, absent)');
  s = await state();
  ok(s.daily.g[0].r.join('') === '11220', 'saved result for BABES is [1,1,2,2,0]');
  ok((await status()).startsWith('BABES: B present, A present, B correct, E correct, S absent.'), `live status spells out the duplicate result (${await status()})`);
  await expectKeys([['babes', 'abbey']], 'B is green once, A amber, E green, S grey on the keyboard');
  ok((await stats()).daily.played === 0, 'stats do not move while the game is still in progress');
  // finish it: ABBEY on guess 2 -> daily win
  await page.keyboard.type('abbey');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  ok((await resultTitle()) === 'Unbelievable.', `daily win overlay appears (${await resultTitle()})`);
  ok((await page.locator('.result__kicker').textContent()).trim().toLowerCase() === `daily #${dayNo} · solved`, 'win kicker names the daily puzzle');
  ok((await page.locator('.result__text').textContent()).trim() === 'The word was ABBEY. Solved in 2 guesses.', 'win text gives the answer and guess count');
  let rs = await resultStats();
  ok(rs.join(' | ') === 'Answer ABBEY | Guesses 2 / 6 | Streak 1 | Win rate 100%', `win overlay stats summary (${rs.join(' | ')})`);
  ok((await resultButtons()).join('|') === 'Share result|Try practice', `win actions are Share + Try practice (${(await resultButtons()).join('|')})`);
  let st = await stats();
  ok(st.daily.played === 1 && st.daily.wins === 1 && st.daily.streak === 1 && st.daily.max === 1 && st.daily.dist.join('') === '010000', `daily stats recorded once on the win (${JSON.stringify(st.daily)})`);
  ok(st.practice.played === 0, 'practice stats stay separate from daily stats');
  const dailyWinShare = [`1UP Daily Word #${dayNo} 2/6`, '', emojiRow('babes', 'abbey'), emojiRow('abbey', 'abbey')].join('\n');
  await mockClipboard('write');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(120);
  ok((await page.evaluate(() => window.__copied)) === dailyWinShare, `share copies the spoiler-free grid + title: ${JSON.stringify(dailyWinShare)}`);
  ok((await latestToast()) === 'Copied', 'share shows the Copied toast');
  ok((await resultTitle()) === 'Unbelievable.', 'overlay returns after sharing so it can be shared again');
  ok((await page.locator('.wdl-tile').first().textContent()) === 'b', 'share text never replaces the board with the answer');
  await shot('win');
  // view the finished board, then check the lock holds
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(60);
  ok((await page.locator('.result').count()) === 0 && (await rowStates(1)) === 'ccccc', 'clicking the active Daily tab closes the overlay and shows the finished board');
  await page.keyboard.type('crane');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  s = await state();
  ok(s.daily.g.length === 2 && s.daily.cur === '' && s.daily.done === 'win', 'finished daily ignores further typing and Enter (locked)');
  // reload restores the finished daily + overlay without double-counting
  await reload();
  ok((await resultTitle()) === 'Unbelievable.' && (await rowStates(0)) === 'ppcca' && (await rowStates(1)) === 'ccccc', 'reload restores the finished daily board and overlay');
  st = await stats();
  ok(st.daily.played === 1 && st.daily.wins === 1 && st.daily.streak === 1, 'reload does not count the finished daily twice');
  ok((await resultStats()).join(' | ').includes('Streak 1') && (await resultStats()).join(' | ').includes('Win rate 100%'), 'restored overlay shows the saved streak and win rate');
  // overlay action: Try practice
  await page.getByRole('button', { name: 'Try practice' }).click();
  await page.waitForTimeout(80);
  s = await state();
  ok(s.mode === 'practice' && s.practice && s.practice.done === 'play' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Try practice switches to a fresh practice word');
  ok(s.used.length === 1 && s.used[0] === answers.indexOf(s.practice.a), 'practice answer is drawn from the answers list and its index is remembered');

  /* ============ 6. more duplicate/two-pass scoring cases ============ */
  const abbeyIdx = answers.indexOf('abbey');
  await craft({ v: 1, mode: 'practice', used: [abbeyIdx], daily: { d: today, a: dailyAnswer, g: [], done: 'play', cur: '' }, practice: { a: 'abbey', i: abbeyIdx, g: [], done: 'play', cur: '' } }, zeroStats());
  await page.keyboard.type('bobby');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await rowStates(0)) === 'pacac', 'ABBEY vs BOBBY: only one of the three Bs turns amber (present, absent, correct, absent, correct)');
  s = await state();
  ok(s.practice.g[0].r.join('') === '10202', 'saved BOBBY result is [1,0,2,0,2]');
  const craneIdx = answers.indexOf('crane');
  await craft({ v: 1, mode: 'practice', used: [craneIdx], daily: { d: today, a: dailyAnswer, g: [], done: 'play', cur: '' }, practice: { a: 'crane', i: craneIdx, g: [], done: 'play', cur: '' } }, zeroStats());
  await page.keyboard.type('eerie');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  ok((await rowStates(0)) === 'aapac', 'CRANE vs EERIE: the spare E turns amber, the green E does not (absent, absent, present, absent, correct)');
  ok((await keys()).e.s === 'c' && (await keys()).r.s === 'p', 'keyboard keeps the best state for a repeated letter (E green, R amber)');

  /* ============ 7. practice never repeats until the list is exhausted ============ */
  const n = answers.length;
  const i1 = 10, i2 = 20;
  const usedAlmostAll = [];
  for (let i = 0; i < n; i++) if (i !== i1 && i !== i2) usedAlmostAll.push(i);
  const practiceStats = { played: 4, wins: 3, streak: 1, max: 2, dist: [0, 1, 1, 1, 0, 0] };
  const pState = (a, done, used, gWords = []) => ({
    v: 1, mode: 'practice', used,
    daily: { d: today, a: dailyAnswer, g: [], done: 'play', cur: '' },
    practice: { a, i: answers.indexOf(a), g: gWords.map((w) => ({ w })), done, cur: '' }
  });
  await craft(pState('abbey', 'win', usedAlmostAll, ['abbey']), { daily: zero(), practice: practiceStats });
  ok((await resultTitle()) === 'Unbelievable.' && (await resultButtons()).join('|') === 'Share result|Play again', 'a finished practice board restores its overlay with Play again');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await state();
  ok(s.practice.done === 'play' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Play again starts a fresh practice word');
  ok(s.practice.a === answers[i1] || s.practice.a === answers[i2], `next practice word is one of the two unused answers (${s.practice.a})`);
  ok(s.used.length === n - 1 && (s.practice.i === i1 || s.practice.i === i2) && s.used.indexOf(s.practice.i) === s.used.length - 1, 'used pool grows by exactly one and keeps the index of the new word');
  ok((await stats()).practice.played === 4 && (await stats()).practice.dist.join('') === '011100', 'practice stats survive Play again untouched');
  const allUsed = Array.from({ length: n }, (_, i) => i);
  await craft(pState('abbey', 'win', allUsed, ['abbey']), { daily: zero(), practice: practiceStats });
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await state();
  ok(s.used.length === 1 && s.used[0] === answers.indexOf(s.practice.a), 'after the whole list is exhausted the used pool resets for the new word');
  ok((await page.locator(answers.includes(s.practice.a) ? '.wdl__row' : '.nope').count()) === 6, 'reset practice word comes from the answers list');

  /* ============ 8. practice loss overlay, fallback copy, Play again ============ */
  const fiveWrong = ['crane', 'slate', 'adieu', 'about', 'above'].filter((w) => w !== 'abbey');
  await craft(pState('abbey', 'play', [abbeyIdx], fiveWrong), zeroStats());
  ok((await rowStates(4)) === codeOf(score(fiveWrong[4], 'abbey')) && (await rowWord(4)) === fiveWrong[4], 'five saved practice guesses are restored and rescored consistently');
  ok((await rowWord(5)) === '' && (await page.locator('.result').count()) === 0, 'sixth row is open with one guess left');
  await page.keyboard.type('bacon');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  ok((await resultTitle()) === 'Out of guesses.', 'practice loss overlay appears after the sixth wrong guess');
  ok((await page.locator('.result__kicker').textContent()).trim().toLowerCase() === 'practice · out of guesses', 'loss kicker names the mode and outcome');
  ok((await page.locator('.result__text').textContent()).trim() === 'The word was ABBEY. Line up another practice word.', 'loss text reveals the answer');
  rs = await resultStats();
  ok(rs.join(' | ') === 'Answer ABBEY | Guesses 6 / 6 | Streak 0 | Win rate 0%', `loss overlay stats (${rs.join(' | ')})`);
  ok((await resultButtons()).join('|') === 'Play again|Share result', 'loss actions are Play again + Share');
  st = await stats();
  ok(st.practice.played === 1 && st.practice.wins === 0 && st.practice.streak === 0 && st.practice.max === 0 && st.practice.dist.every((x) => x === 0), 'practice loss records a played game, breaks the streak and no win');
  const lossShare = ['1UP Daily Word \u00B7 Practice X/6', '', ...fiveWrong.concat('bacon').map((w) => emojiRow(w, 'abbey'))].join('\n');
  await mockClipboard('reject');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(140);
  ok((await page.evaluate(() => window.__exec)) === 'copy' && (await page.evaluate(() => window.__fbText)) === lossShare, 'when the clipboard API rejects, the fallback copy still sends the same spoiler-free text');
  ok((await latestToast()) === 'Copied', 'fallback copy also shows Copied');
  ok((await resultTitle()) === 'Out of guesses.', 'loss overlay returns after sharing');
  await shot('loss');
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.waitForTimeout(80);
  s = await state();
  ok(s.mode === 'practice' && s.practice.done === 'play' && s.practice.g.length === 0 && (await page.locator('.result').count()) === 0, 'Play again from a loss opens a new practice word');
  st = await stats();
  ok(st.practice.played === 1, 'Play again does not change practice stats');

  /* ============ 9. stats panel: separate modes, bars, Esc + focus ============ */
  const richDaily = { played: 5, wins: 4, streak: 3, max: 4, dist: [0, 1, 2, 1, 0, 0] };
  const richPractice = { played: 2, wins: 1, streak: 0, max: 1, dist: [1, 0, 0, 0, 0, 0] };
  await craft({
    v: 1, mode: 'daily', used: [],
    daily: { d: today, a: 'abbey', g: fiveWrong.slice(0, 4).map((w) => ({ w })), done: 'play', cur: '' },
    practice: { a: 'crane', i: craneIdx, g: [], done: 'play', cur: '' }
  }, { daily: richDaily, practice: richPractice });
  ok(await page.locator('[data-streak]').textContent() === '3' && (await page.locator('[data-winpct]').textContent()) === '80%', 'HUD shows the current mode streak and win % (Daily 3, 80%)');
  await page.click('[data-stats]');
  await page.waitForTimeout(100);
  ok((await page.locator('.wdl__statspanel').count()) === 1 && (await page.locator('.wdl__statspanel').getAttribute('role')) === 'dialog', 'Stats opens a dialog over the stage');
  const statCells = async () => page.locator('.wdl__cell').evaluateAll((els) => els.map((e) => e.querySelector('dt').textContent + '=' + e.querySelector('dd').textContent));
  const barCounts = async () => page.locator('.wdl__bar-row').evaluateAll((els) => els.map((e) => Number(e.querySelector('.wdl__barc').textContent)));
  const barWidths = async () => page.locator('.wdl__fill').evaluateAll((els) => els.map((e) => e.style.width || 'auto'));
  ok((await statCells()).join(' ') === 'Played=5 Wins=4 Win %=80% Streak=3 Max streak=4 Best=2/6', `stats grid shows played, wins, win %, streak, max and best (${(await statCells()).join(' ')})`);
  ok((await barCounts()).join(',') === '0,1,2,1,0,0', 'guess distribution bars show counts for guesses 1–6');
  ok((await barWidths()).join(',') === 'auto,50%,100%,50%,auto,auto', `distribution bars are scaled to the largest bucket (${(await barWidths()).join(',')})`);
  ok((await page.locator('[data-stats-tab="daily"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-stats-tab="practice"]').getAttribute('aria-pressed')) === 'false', 'stats panel opens on the active mode tab');
  await page.keyboard.type('crane');
  ok((await state()).daily.cur === '', 'typing is ignored while the stats dialog is open');
  await shot('stats');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  ok((await page.locator('.wdl__statspanel').count()) === 0, 'Escape closes the stats dialog');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-stats')), 'closing stats returns focus to the Stats button');
  await page.click('[data-stats]');
  await page.waitForTimeout(90);
  await page.click('[data-stats-tab="practice"]');
  await page.waitForTimeout(90);
  ok((await statCells()).join(' ') === 'Played=2 Wins=1 Win %=50% Streak=0 Max streak=1 Best=1/6', `Practice tab shows practice stats only (${(await statCells()).join(' ')})`);
  ok((await barCounts()).join(',') === '1,0,0,0,0,0' && (await barWidths()).join(',') === '100%,auto,auto,auto,auto,auto', 'practice distribution bars match practice stats');
  ok((await page.locator('[data-stats-tab="practice"]').getAttribute('aria-pressed')) === 'true', 'Practice tab becomes pressed');
  ok((await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-stats-tab'))) === 'practice', 'mode tab keeps keyboard focus after repaint');
  await page.click('[data-stats-close]');
  await page.waitForTimeout(60);
  ok((await page.locator('.wdl__statspanel').count()) === 0 && (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-stats'))), 'Close button closes stats and restores focus');
  // mode HUD switch keeps stats separate
  await page.click('[data-mode-btn="practice"]');
  await page.waitForTimeout(80);
  ok((await caption()) === 'Practice' && (await page.locator('[data-mode-btn="practice"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-mode-btn="daily"]').getAttribute('aria-pressed')) === 'false', 'Practice tab switches mode and caption');
  ok(await page.locator('[data-streak]').textContent() === '0' && (await page.locator('[data-winpct]').textContent()) === '50%', 'HUD switches to practice stats (streak 0, 50%)');
  s = await state();
  ok(s.mode === 'practice' && s.practice.a === 'crane' && s.practice.g.length === 0, 'switching to an in-progress practice board keeps it');
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(80);
  ok((await caption()) === `Daily #${dayNo}` && (await rowWord(3)) === fiveWrong[3] && (await state()).mode === 'daily', 'switching back restores the daily board in progress');
  ok((await page.locator('[data-stats]').isVisible()), 'HUD stats summary is visible on desktop');

  /* ============ 10. finished daily share (HUD) + daily loss overlay ============ */
  await craft(craftDaily(dailyAnswer, [dailyAnswer], { done: 'win' }), { daily: richDaily, practice: richPractice });
  ok((await resultTitle()) === 'Unbelievable.' && (await resultStats()).join(' | ').includes('Answer ' + dailyAnswer.toUpperCase()), 'finished daily restores its overlay after reload');
  ok((await stats()).daily.played === 5, 'restored finished daily does not touch its stats');
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(60);
  ok((await page.locator('.result').count()) === 0 && (await page.locator('[data-share]').isEnabled()), 'closing the daily overlay leaves the Share button enabled');
  await mockClipboard('write');
  await page.click('[data-share]');
  await page.waitForTimeout(100);
  const oneShare = [`1UP Daily Word #${dayNo} 1/6`, '', '\uD83D\uDFE9\uD83D\uDFE9\uD83D\uDFE9\uD83D\uDFE9\uD83D\uDFE9'].join('\n');
  ok((await page.evaluate(() => window.__copied)) === oneShare, 'HUD Share copies the solved daily grid');
  ok((await latestToast()) === 'Copied' && (await status()).includes('copied'), 'HUD share shows the toast and announces it');
  // daily loss overlay
  const sixWrong = ['crane', 'slate', 'adieu', 'about', 'above', 'bacon'].filter((w) => w !== 'abbey');
  await craft(craftDaily('abbey', sixWrong, { done: 'lose' }), { daily: richDaily, practice: richPractice });
  ok((await resultTitle()) === 'Out of guesses.', 'finished daily loss restores its overlay');
  ok((await page.locator('.result__text').textContent()).trim() === 'The word was ABBEY. A new daily puzzle arrives tomorrow.', 'daily loss text reveals tomorrow’s reset');
  ok((await resultButtons()).join('|') === 'Try practice|Share result', 'daily loss actions are Try practice + Share');
  const dailyLossShare = [`1UP Daily Word #${dayNo} X/6`, '', ...sixWrong.map((w) => emojiRow(w, 'abbey'))].join('\n');
  await mockClipboard('write');
  await page.getByRole('button', { name: 'Share result' }).click();
  await page.waitForTimeout(120);
  ok((await page.evaluate(() => window.__copied)) === dailyLossShare, 'Share works after a daily loss (title shows X/6 and all six rows)');
  ok((await stats()).daily.played === 5 && (await stats()).daily.streak === 3, 'viewing a crafted lost daily does not rewrite stats');
  await page.getByRole('button', { name: 'Try practice' }).click();
  await page.waitForTimeout(80);
  s = await state();
  ok(s.mode === 'practice' && s.practice && (await page.locator('.result').count()) === 0 && (await caption()) === 'Practice', 'Try practice on a lost daily switches to practice');
  // Daily tab while today's daily is lost reopens the overlay
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(80);
  ok((await resultTitle()) === 'Out of guesses.', 'returning to a finished daily shows its result overlay again');

  /* ============ 11. tomorrow: lock lifts, next deterministic puzzle ============ */
  const statsBefore = JSON.stringify(await stats());
  const realNow = new Date();
  const tm = new Date(realNow.getFullYear(), realNow.getMonth(), realNow.getDate() + 1, 12, 0, 0);
  const tmKey = `${tm.getFullYear()}-${pad(tm.getMonth() + 1)}-${pad(tm.getDate())}`;
  const tmNo = Math.max(1, Math.round((Date.UTC(tm.getFullYear(), tm.getMonth(), tm.getDate()) - EPOCH) / 86400000) + 1);
  const tmAnswer = answers[daily.pick(answers.length, 'wordle', tmNo - 1)];
  await page.evaluate((ms) => sessionStorage.setItem('wdl-fake-now', String(ms)), tm.getTime());
  await reload();
  s = await state();
  ok((await caption()) === `Daily #${tmNo}` && s.daily.d === tmKey && s.daily.a === tmAnswer && s.daily.g.length === 0 && s.daily.done === 'play', `a new local date unlocks a fresh deterministic daily (${tmKey} → ${tmAnswer})`);
  ok((await page.locator('.result').count()) === 0 && (await rowWord(0)) === '', 'tomorrow’s daily starts empty with no overlay');
  await page.keyboard.type('abc');
  ok((await state()).daily.cur === 'abc' && (await rowWord(0)).startsWith('abc'), 'typing works again on the new daily');
  ok(JSON.stringify(await stats()) === statsBefore, 'stats carry over untouched to the next day');
  await page.evaluate(() => sessionStorage.removeItem('wdl-fake-now'));
  await reload();
  s = await state();
  ok(s.daily.d === today && s.daily.a === dailyAnswer && s.daily.g.length === 0 && (await caption()) === `Daily #${dayNo}`, 'back on today’s date the game serves today’s daily again');

  /* ============ 12. fetch failure + retry ============ */
  await page.evaluate(() => sessionStorage.setItem('wdl-fail-fetch', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.wdl__notice');
  ok((await page.locator('.wdl__notice').textContent()).includes('could not be loaded') && (await page.locator('.wdl__notice').getAttribute('role')) === 'alert', 'missing word data shows a short error notice');
  ok((await caption()) === 'Word list unavailable', 'caption reports the unavailable word list');
  ok(await page.locator('.wdl-key').first().isDisabled() && (await page.locator('[data-stats]').isDisabled()), 'keyboard and controls stay disabled while loading fails');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.textContent === 'Try again'), 'Try again is focused in the error state');
  await page.evaluate(() => { window.fetch = window.__realFetch; });
  await page.click('.wdl__notice button');
  await ready();
  ok((await caption()) === `Daily #${dayNo}` && (await page.locator('.wdl__notice').count()) === 0 && (await page.locator('.wdl-key').first().isEnabled()), 'Try again recovers and boots the game');
  await page.evaluate(() => sessionStorage.removeItem('wdl-fail-fetch'));
  await reload();

  /* ============ 13. dark mode contrast + screenshots ============ */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const shotGuesses = ['crane', 'slate', 'adieu'].filter((w) => w !== dailyAnswer).slice(0, 3);
  await craft(craftDaily(dailyAnswer, shotGuesses), { daily: richDaily, practice: richPractice });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(160);
  await page.evaluate(() => window.scrollTo(0, 0));
  const contrastOf = () => page.evaluate(() => {
    const lum = (c) => {
      const m = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    const ratio = (el) => { const cs = getComputedStyle(el); const a = lum(cs.color), b = lum(cs.backgroundColor); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
    const tiles = Array.from(document.querySelectorAll('.wdl-tile[data-s]'));
    const keys = Array.from(document.querySelectorAll('.wdl-key[data-s]'));
    return {
      tiles: tiles.map((e) => [e.getAttribute('data-s'), ratio(e)]),
      keys: keys.map((e) => [e.getAttribute('data-s'), ratio(e)]),
      bg: tiles.map((e) => getComputedStyle(e).backgroundColor)
    };
  });
  const light = await contrastOf();
  ok(light.tiles.length >= 9 && light.keys.length >= 6, 'mid-game board shows coloured tiles and keys for both themes');
  ok(light.tiles.every(([, r]) => r >= 4.5) && light.keys.every(([, r]) => r >= 4.5), `light tile/key text meets 4.5:1 (${light.tiles.map((x) => x[0] + ':' + x[1]).join(' ')})`);
  await shot('playing');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  const dark = await contrastOf();
  ok(dark.tiles.every(([, r]) => r >= 4.5) && dark.keys.every(([, r]) => r >= 4.5), `dark tile/key text meets 4.5:1 (${dark.tiles.map((x) => x[0] + ':' + x[1]).join(' ')})`);
  ok(dark.bg.join('|') !== light.bg.join('|'), 'tile palette switches in dark mode');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light before the mobile checks');

  /* ============ 14. mobile 390 × 844: fit, no overflow, overlays fit ============ */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const mob = await page.evaluate(() => {
    const root = document.querySelector('[data-game="wordle"]');
    const r = root.getBoundingClientRect();
    const board = root.querySelector('[data-board]').getBoundingClientRect();
    const kb = root.querySelector('[data-kb]').getBoundingClientRect();
    const tile = root.querySelector('.wdl-tile').getBoundingClientRect();
    const keys = Array.from(root.querySelectorAll('.wdl-key')).map((e) => e.getBoundingClientRect());
    const hud = root.querySelector('.wdl__hud').getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      rootOverflow: root.scrollWidth - root.clientWidth,
      top: Math.round(r.top + window.scrollY), bottom: Math.round(r.bottom + window.scrollY), vh: window.innerHeight,
      boardBottom: Math.round(board.bottom + window.scrollY), kbTop: Math.round(kb.top + window.scrollY), kbBottom: Math.round(kb.bottom + window.scrollY),
      tile: +tile.width.toFixed(1), tileH: +tile.height.toFixed(1),
      keyMinH: Math.min(...keys.map((k) => k.height)), keyMinW: Math.min(...keys.map((k) => k.width)),
      hudBottom: Math.round(hud.bottom + window.scrollY), hudH: Math.round(hud.height)
    };
  });
  ok(mob.overflow <= 0 && mob.rootOverflow <= 0, `no horizontal overflow at 390×844 (page ${mob.overflow}, root ${mob.rootOverflow})`);
  ok(mob.bottom <= mob.vh, `whole game above the fold at 390×844 (bottom ${mob.bottom} / ${mob.vh}, top ${mob.top})`);
  ok(mob.kbBottom <= mob.vh && mob.boardBottom <= mob.kbTop, `board and keyboard fit above the fold without overlap on mobile (${mob.boardBottom} ≤ ${mob.kbTop}, kb end ${mob.kbBottom})`);
  ok(mob.tile >= 42 && mob.tile <= 58 && mob.keyMinH >= 36, `mobile tiles and keys stay usable (${mob.tile}px tile, ${mob.keyMinH}px key height, ${mob.keyMinW.toFixed(1)}px min key width)`);
  ok((await page.locator('.wdl__stats').isHidden()) && mob.hudH <= 40, 'HUD collapses to one compact row on mobile');
  await shot('mobile');

  // mobile win overlay, 4 guesses
  const g4 = ['crane', 'slate', 'adieu'].filter((w) => w !== dailyAnswer);
  await craft(craftDaily(dailyAnswer, g4.concat([dailyAnswer]), { done: 'win' }), { daily: richDaily, practice: richPractice });
  await page.waitForTimeout(80);
  const mobWin = await page.evaluate(() => {
    const panel = document.querySelector('.result__panel').getBoundingClientRect();
    const mount = document.querySelector('[data-overlay]').getBoundingClientRect();
    return { top: Math.round(panel.top), bottom: Math.round(panel.bottom), left: Math.round(panel.left), right: Math.round(panel.right), vw: window.innerWidth, vh: window.innerHeight, mTop: Math.round(mount.top), mBottom: Math.round(mount.bottom), mLeft: Math.round(mount.left), mRight: Math.round(mount.right) };
  });
  ok(mobWin.left >= 0 && mobWin.right <= mobWin.vw && mobWin.top >= 0 && mobWin.bottom <= mobWin.vh, `mobile result overlay fits the viewport (${JSON.stringify(mobWin)})`);
  ok(mobWin.top >= mobWin.mTop - 1 && mobWin.bottom <= mobWin.mBottom + 1 && mobWin.left >= mobWin.mLeft - 1 && mobWin.right <= mobWin.mRight + 1, 'mobile result overlay sits inside the stage overlay mount');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'no horizontal overflow with the overlay open');
  await shot('mobile-win');
  // mobile stats panel fits
  await page.click('[data-mode-btn="daily"]');
  await page.waitForTimeout(60);
  await page.click('[data-stats]');
  await page.waitForTimeout(140);
  const mobStats = await page.evaluate(() => {
    const panel = document.querySelector('.wdl__statspanel').getBoundingClientRect();
    return { top: Math.round(panel.top), bottom: Math.round(panel.bottom), left: Math.round(panel.left), right: Math.round(panel.right), vw: window.innerWidth, vh: window.innerHeight };
  });
  ok(mobStats.top >= 0 && mobStats.bottom <= mobStats.vh && mobStats.left >= 0 && mobStats.right <= mobStats.vw, `mobile stats panel fits the viewport (${JSON.stringify(mobStats)})`);
  await shot('mobile-stats');
  await page.click('[data-stats-close]');
  await page.waitForTimeout(60);

  // mobile dark playing shot: switch theme, reload the mid-game board, check fit again
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(320);
  await craft(craftDaily(dailyAnswer, shotGuesses), { daily: richDaily, practice: richPractice });
  await page.waitForTimeout(80);
  ok((await page.evaluate(() => document.documentElement.classList.contains('dark'))) === true, 'dark theme active on mobile');
  await shot('mobile-dark');
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'no horizontal overflow in dark mobile view');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');
  // touch tap still enters letters through the real click path
  await page.click('[data-key="a"]');
  ok((await rowWord(3)).startsWith('a') && (await state()).daily.cur === 'a', 'on-screen keys remain usable at 390×844');
}
