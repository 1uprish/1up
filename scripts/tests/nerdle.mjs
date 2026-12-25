// Per-game test module: Nerdle. Runs inside the WIP harness (and later `npm run test`).
// Contract: export default async function ({ page, ok, shot, url, slug }).
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { daily } from './_daily.mjs';
const DATA_FILE = fileURLToPath(new URL('../../assets/data/nerdle.json', import.meta.url));
const LEN = 8, MAX = 6;
const DAY0 = Date.UTC(2026, 0, 1) / 86400000;
const MARK = ['✕', '↔', '✓'];
const CLS = ['is-no', 'is-near', 'is-ok'];

/* ---------- independent reference maths (not shared with the game) ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const norm = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
const add = (a, b) => norm(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => norm(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => (b[0] === 0 ? null : norm(a[0] * b[1], a[1] * b[0]));

function parseGuess(eq) {
  if (typeof eq !== 'string' || eq.length !== LEN) return { ok: false, why: 'length' };
  if (!/^[0-9+\-*/=]+$/.test(eq)) return { ok: false, why: 'chars' };
  const parts = eq.split('=');
  if (parts.length !== 2) return { ok: false, why: 'equals count' };
  const [lhs, rhs] = parts;
  if (!/^(0|[1-9][0-9]*)$/.test(rhs)) return { ok: false, why: 'rhs' };
  if (!lhs) return { ok: false, why: 'lhs empty' };
  const tokens = [];
  let num = '';
  for (const ch of lhs) {
    if (ch >= '0' && ch <= '9') { num += ch; continue; }
    if (!'+-*/'.includes(ch) || !num) return { ok: false, why: 'lhs tokens' };
    if (num.length > 1 && num[0] === '0') return { ok: false, why: 'leading zero' };
    tokens.push(Number(num), ch);
    num = '';
  }
  if (!num) return { ok: false, why: 'lhs ends with operator' };
  if (num.length > 1 && num[0] === '0') return { ok: false, why: 'leading zero' };
  tokens.push(Number(num));
  if (tokens.length < 3) return { ok: false, why: 'no operator' };
  return { ok: true, tokens, rhs: Number(rhs) };
}

// Returns { value: [n, d], whole: bool } or null when dividing by zero.
// whole = every intermediate step under standard precedence is a non-negative integer.
function evaluate(tokens) {
  let total = [0, 1], cur = [tokens[0], 1], sign = 1, whole = tokens[0] > 0;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i], v = tokens[i + 1];
    if (op === '*' || op === '/') {
      const nx = op === '*' ? mul(cur, [v, 1]) : div(cur, [v, 1]);
      if (!nx) return null;
      if (nx[1] !== 1 || nx[0] < 0) whole = false;
      cur = nx;
    } else {
      total = add(total, [sign * cur[0], cur[1]]);
      if (total[1] !== 1 || total[0] < 0) whole = false;
      cur = [v, 1];
      sign = op === '+' ? 1 : -1;
    }
  }
  total = add(total, [sign * cur[0], cur[1]]);
  if (total[1] !== 1 || total[0] < 0) whole = false;
  return { value: total, whole };
}

function validGuess(eq) {
  const p = parseGuess(eq);
  if (!p.ok) return false;
  const ev = evaluate(p.tokens);
  return !!ev && ev.value[1] === 1 && ev.value[0] === p.rhs;
}

// Answer-safe: valid guess, no zero operand on the left, every step a non-negative whole number.
function answerSafe(eq) {
  if (!validGuess(eq)) return false;
  const p = parseGuess(eq);
  for (let i = 0; i < p.tokens.length; i += 2) if (typeof p.tokens[i] === 'number' && p.tokens[i] === 0) return false;
  return evaluate(p.tokens).whole;
}

// 2 = green, 1 = purple, 0 = grey (count-based, greens first, then left to right).
function marks(guess, answer) {
  const res = new Array(LEN).fill(0);
  if (guess === answer) return res.fill(2);
  const need = {};
  for (let i = 0; i < LEN; i++) {
    if (guess[i] === answer[i]) res[i] = 2;
    else need[answer[i]] = (need[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < LEN; i++) {
    if (res[i] === 2) continue;
    if (need[guess[i]] > 0) { need[guess[i]]--; res[i] = 1; }
  }
  return res;
}
const emoji = (m) => m.map((x) => ['⬛', '🟪', '🟩'][x]).join('');

function dailyIndexFor(day, count) {
  return daily.pick(count, 'nerdle', day - DAY0);
}

export default async function ({ page, ok, shot }) {
  /* ======================= A. bundled equation list ======================= */
  const rawData = readFileSync(DATA_FILE, 'utf8');
  const size = statSync(DATA_FILE).size;
  ok(size <= 110 * 1024, `nerdle.json is ${(size / 1024).toFixed(1)} KB (limit 110 KB)`);
  const data = JSON.parse(rawData);
  const answers = String(data.answers || '').trim().split(/\s+/);
  ok(answers.length >= 300, `equation list has ${answers.length} entries (>= 300)`);
  ok(new Set(answers).size === answers.length, 'equation list has no duplicates');
  const badShape = answers.filter((e) => e.length !== LEN || !/^[0-9+\-*/=]+$/.test(e));
  ok(badShape.length === 0, `every entry is 8 allowed characters (${badShape.slice(0, 3).join(', ')})`);
  const badValid = answers.filter((e) => !validGuess(e));
  ok(badValid.length === 0, `every entry is a true equation under precedence (${badValid.slice(0, 3).join(', ')})`);
  const notSafe = answers.filter((e) => !answerSafe(e));
  ok(notSafe.length === 0, `every entry is answer-safe: no zero operand, non-negative whole steps (${notSafe.slice(0, 3).join(', ')})`);
  const patterns = new Set(answers.map((e) => e.split('=')[0].replace(/\d+/g, 'N')));
  ok(patterns.size >= 15, `list covers ${patterns.size} equation shapes (single and double operator)`);
  ok(['12+35=47', '3+6*8=51', '12/3-4=0'].every((e) => answers.includes(e)), 'list includes familiar equations and =0 answers');
  // Validator edge cases (reference maths matches the documented rules).
  ok(validGuess('9/6*8=12') && validGuess('2-10+9=1'), 'fraction and negative intermediates are valid guesses');
  ok(!validGuess('12+35=48') && !validGuess('12+3=15'), 'wrong sums and short equations rejected');
  ok(validGuess('0+5+5=10') && !answerSafe('0+5+5=10') && !answerSafe('9/6*8=12'), 'zero operands / fraction steps are guesses but never answers');
  ok(!validGuess('12/0+3=3') && !validGuess('12=3+4+5') && !validGuess('1+2=03') && !validGuess('1++2+3=6') && !validGuess('-1+2+3=4'), 'division by zero, operator on the right, leading zeros, stacked operators and unary signs rejected');

  /* ======================= page helpers ======================= */
  const dayNow = () => page.evaluate(() => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); });
  const setStore = (key, val) => page.evaluate(([k, v]) => localStorage.setItem('1up:v1:nerdle:' + k, JSON.stringify(v)), [key, val]);
  const getStore = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem('1up:v1:nerdle:' + k) || 'null'), key);
  async function boot() {
    await page.waitForSelector('.nerdle-key[data-k="1"]', { timeout: 5000 });
    await page.waitForFunction(() => {
      const rows = document.querySelectorAll('.nerdle-row');
      if (rows.length !== 6) return false;
      const l = rows[0].getAttribute('aria-label') || '';
      return l.startsWith('Guess') || l.startsWith('Current') || !!document.querySelector('.nerdle-overlay .result');
    }, { timeout: 5000 });
  }
  async function reload() { await page.reload({ waitUntil: 'networkidle' }); await boot(); }
  async function typeEq(s) { await page.keyboard.type(s); }
  async function wipe() { for (let i = 0; i < LEN; i++) await page.keyboard.press('Backspace'); }
  async function pressKey(k) { await page.click(`.nerdle-key[data-k="${k}"]`); }
  async function pressKeys(str) {
    const map = { '*': '*', '/': '/', '+': '+', '-': '-', '=': '=' };
    for (const ch of str) await pressKey(map[ch] || ch);
  }
  const rowState = (r) => page.evaluate((r) => {
    const row = document.querySelectorAll('.nerdle-row')[r];
    return {
      label: row.getAttribute('aria-label'),
      cls: Array.from(row.querySelectorAll('.nerdle-tile')).map((t) => t.className),
      ch: Array.from(row.querySelectorAll('.nerdle-tile__ch')).map((t) => t.textContent),
      mk: Array.from(row.querySelectorAll('.nerdle-tile__mk')).map((t) => t.textContent)
    };
  }, r);
  const tileClasses = async (r) => (await rowState(r)).cls.map((c) => CLS.find((x) => c.split(' ').includes(x)) || '');
  const msg = () => page.locator('[data-msg]').textContent();
  const overlayTitle = () => page.locator('.nerdle-overlay .result__title').textContent();
  const overlayStats = () => page.evaluate(() => Array.from(document.querySelectorAll('.nerdle-overlay .result__stat')).map((r) => [r.querySelector('dt').textContent, r.querySelector('dd').textContent]));
  const statRows = () => page.evaluate(() => Array.from(document.querySelectorAll('.hud .stat')).map((s) => [s.querySelector('.t-label').textContent, s.querySelector('.stat__v').textContent]));
  async function stubClipboard() {
    await page.evaluate(() => {
      window.__copied = null;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } });
    });
  }
  const fit = () => page.evaluate(() => {
    const g = document.querySelector('[data-game="nerdle"]').getBoundingClientRect();
    return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bottom: Math.round(g.bottom), top: Math.round(g.top), ih: window.innerHeight };
  });

  /* ======================= B. initial state @ 1280x800 ======================= */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => localStorage.clear());
  await reload();
  ok(await page.locator('[data-game="nerdle"]').count() === 1, 'root renders');
  ok(await page.locator('.nerdle-row').count() === 6, 'six rows on the board');
  ok((await page.locator('.nerdle-row').first().locator('.nerdle-tile').count()) === 8, 'eight tiles per row');
  ok(await page.locator('.nerdle-key').count() === 17, 'keypad has 10 digits, 4 operators, =, Enter and Del');
  ok(await page.locator('.nerdle-legend li').count() === 3, 'symbol legend lists three tile states');
  const day = await dayNow();
  const puzzleNo = day - DAY0 + 1;
  ok((await page.locator('[data-cap]').textContent()) === `Daily #${puzzleNo}`, `caption shows Daily #${puzzleNo}`);
  ok((await statRows()).map((r) => r[1]).join(',') === '0,0%', 'HUD starts at streak 0, win 0%');
  const daily0 = await getStore('daily');
  ok(daily0.answer === answers[dailyIndexFor(day, answers.length)], 'daily answer matches the date-derived pick');
  ok(dailyIndexFor(day, answers.length) !== dailyIndexFor(day + 1, answers.length), 'next day gets a different equation');
  let adjSame = 0;
  for (let d = day; d < day + 40; d++) if (dailyIndexFor(d, answers.length) === dailyIndexFor(d + 1, answers.length)) adjSame++;
  ok(adjSame === 0, 'no consecutive daily repeats over 40 days');
  const f0 = await fit();
  ok(f0.sw <= f0.iw && f0.bottom <= f0.ih, `game fits 1280x800 without scroll (bottom ${f0.bottom}/${f0.ih})`);
  const tileBox = await page.locator('.nerdle-tile').first().boundingBox();
  ok(tileBox.width >= 40, `desktop tiles are ${tileBox.width.toFixed(1)}px wide`);
  await shot('initial');

  /* ======================= C. keyboard flow, invalid rejection, persistence ======================= */
  await typeEq('11111111');
  await page.keyboard.press('Enter');
  ok((await msg()).length > 0, `invalid guess shows a message ("${await msg()}")`);
  ok((await tileClasses(0)).join(',') === ',,,,,,,', 'invalid guess does not commit a row');
  ok(await page.locator('.nerdle-row').first().evaluate((r) => r.classList.contains('is-shake')), 'invalid row shakes');
  ok((await getStore('daily')).guesses.length === 0, 'invalid guess is not saved as a try');
  await shot('invalid');

  await wipe();
  await typeEq('1234567=');
  ok((await page.locator('.nerdle-row').first().locator('.nerdle-tile__ch').allTextContents()).join('') === '1234567=', 'physical keyboard types digits and =');
  await page.keyboard.press('Backspace');
  ok((await page.locator('.nerdle-row').first().locator('.nerdle-tile__ch').allTextContents()).join('') === '1234567', 'Backspace deletes the last symbol');
  await wipe();
  await typeEq('12+35=48');
  await page.keyboard.press('Enter');
  ok(/compute/.test(await msg()), `false sum rejected ("${await msg()}")`);
  ok((await page.locator('.nerdle-row').first().locator('.nerdle-tile__ch').allTextContents()).join('') === '12+35=48', 'rejected guess stays in the row for editing');
  await wipe();
  await typeEq('12/0+3=3');
  ok((await page.locator('.nerdle-row').first().locator('.nerdle-tile__ch').allTextContents()).join('') === '12÷0+3=3', '÷ is entered from the keyboard and shown as a glyph');
  await page.keyboard.press('Enter');
  ok(/divide/.test(await msg()), `division by zero rejected ("${await msg()}")`);
  ok((await tileClasses(0)).join(',') === ',,,,,,,', 'still no row consumed after three rejected guesses');

  await wipe();
  await typeEq('9/6*8=12');                     // fraction intermediate: valid guess, never an answer
  await page.keyboard.press('Enter');
  ok((await msg()) === '', 'valid fraction guess clears the message');
  ok((await rowState(0)).ch.join('') === '9÷6×8=12', 'committed row shows operator glyphs × ÷');
  const exp0 = marks('9/6*8=12', daily0.answer);
  ok((await tileClasses(0)).join(',') === exp0.map((x) => CLS[x]).join(','), `row 1 colours match count-based scoring (${exp0.join('')})`);
  ok((await rowState(0)).mk.join('') === exp0.map((x) => MARK[x]).join(''), 'row 1 carries ✓ ↔ ✕ marks on every tile');
  ok((await rowState(0)).label.includes(`${exp0.filter((x) => x === 2).length} right`) && (await rowState(0)).label.startsWith('Guess 1: 9 ÷ 6 × 8 = 1 2.'), 'row aria-label summarises the guess');
  ok((await page.locator('[data-status]').textContent()).includes('5 guesses left'), 'screen-reader status announces guesses left');
  const keyCls = await page.evaluate(() => { const o = {}; document.querySelectorAll('.nerdle-key').forEach((b) => { o[b.getAttribute('data-k')] = b.className; }); return o; });
  const eqState = exp0['9/6*8=12'.indexOf('=')], eqCls = ['is-no', 'is-near', 'is-ok'][eqState];
  ok(keyCls['='].includes(eqCls), `= key reflects its best scored state (${eqCls})`);
  ok(keyCls['1'].includes('is-near') || keyCls['1'].includes('is-no') || keyCls['1'].includes('is-ok'), 'used digit keys take the best state seen');

  await reload();
  ok((await rowState(0)).ch.join('') === '9÷6×8=12' && (await tileClasses(0)).join(',') === exp0.map((x) => CLS[x]).join(','), 'reload restores the committed row from storage');

  await typeEq('2-10+9=1');                      // negative intermediate: valid guess, never an answer
  await page.keyboard.press('Enter');
  ok((await rowState(1)).ch.join('') === '2−10+9=1', 'negative-intermediate guess is accepted and rendered with −');
  ok((await getStore('daily')).guesses.join('|') === '9/6*8=12|2-10+9=1', 'both guesses persist in daily state');
  await page.waitForTimeout(550);
  await shot('mid');

  /* ======================= D. keypad input, duplicate scoring, win overlay, share ======================= */
  await setStore('daily', { day, answer: '12+35=47', guesses: [] });
  await reload();
  await pressKeys('11+11=22');
  ok((await rowState(0)).label.startsWith('Current guess: 11+11=22. 8 of 8 characters.'), 'keypad fills the active row (8 of 8)');
  await pressKey('enter');
  const expDup = marks('11+11=22', '12+35=47');
  ok(expDup.join('') === '20200210', 'reference duplicate scoring for 11+11=22 vs 12+35=47 is 2,0,2,0,0,2,1,0');
  ok((await tileClasses(0)).join(',') === expDup.map((x) => CLS[x]).join(','), `duplicate handling matches (${expDup.join('')})`);
  ok((await rowState(0)).mk.join('') === '✓✕✓✕✕✓↔✕', 'duplicate row marks are ✓ ✕ ✓ ✕ ✕ ✓ ↔ ✕');
  const keyCls2 = await page.evaluate(() => { const o = {}; document.querySelectorAll('.nerdle-key').forEach((b) => { o[b.getAttribute('data-k')] = b.className; }); return o; });
  ok(keyCls2['2'].includes('is-near') && keyCls2['+'].includes('is-ok') && keyCls2['='].includes('is-ok') && keyCls2['1'].includes('is-ok'), 'keypad keys show ok / near / absent states');
  ok(keyCls2['9'].includes('is-no') === false && keyCls2['7'].includes('is-no') === false, 'unused keys stay neutral');
  // Backspace + Del key, Enter on a physically focused key must still activate that key, not submit
  await pressKeys('123');
  await page.keyboard.press('Backspace');
  ok((await rowState(1)).label.startsWith('Current guess: 12. 2 of 8 characters.'), 'physical Backspace deletes on the keypad-built row');
  await pressKey('back');
  await pressKey('back');
  ok((await rowState(1)).label.startsWith('Current row, empty.'), 'Del key clears the row');
  // keyboard Enter while a keypad key has focus should press that key (focus was blurred by pointer press; tab to be sure)
  await page.locator('.nerdle-key[data-k="9"]').focus();
  await page.keyboard.press('Enter');
  ok((await rowState(1)).label.startsWith('Current guess: 9. 1 of 8 characters.'), 'Enter on a focused keypad button presses that key instead of submitting');
  await page.locator('.nerdle-key[data-k="back"]').focus();
  await page.keyboard.press('Enter');
  ok((await rowState(1)).label.startsWith('Current row, empty.'), 'Del focused + Enter clears the row');

  await typeEq('12+35=47');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.nerdle-overlay .result__title', { timeout: 2000 });
  ok((await overlayTitle()) === 'Solved in 2.', 'win overlay title reports guesses used');
  ok((await page.locator('.nerdle-overlay .result__kicker').textContent()) === `Daily #${puzzleNo}`, 'win overlay kicker shows the puzzle number');
  ok((await page.locator('.nerdle-overlay .result__text').textContent()).includes('12+35=47'), 'win overlay reveals the equation');
  const st1 = await getStore('stats');
  ok(st1.played === 1 && st1.wins === 1 && st1.streak === 1 && st1.max === 1 && st1.dist.join('') === '010000', `daily win recorded in stats (${JSON.stringify(st1)})`);
  ok((await statRows()).join('|') === 'Streak,1|Win %,100%', 'HUD updates to streak 1 and 100%');
  await page.waitForTimeout(260);
  const fitsD = await page.evaluate(() => { const o = document.querySelector('.nerdle-overlay .result__panel').getBoundingClientRect(); const w = document.querySelector('.nerdle-wrap').getBoundingClientRect(); return { top: Math.round(o.top), bottom: Math.round(o.bottom), wt: Math.round(w.top), wb: Math.round(w.bottom), left: Math.round(o.left), right: Math.round(o.right), wl: Math.round(w.left), wr: Math.round(w.right), vh: window.innerHeight }; });
  ok(fitsD.top >= 0 && fitsD.bottom <= fitsD.vh && fitsD.left >= fitsD.wl - 1 && fitsD.right <= fitsD.wr + 1, `result panel stays on screen and within the stage width (${fitsD.top}-${fitsD.bottom} of ${fitsD.vh}, x ${fitsD.left}-${fitsD.right} in ${fitsD.wl}-${fitsD.wr})`);
  await page.waitForTimeout(550);
  await shot('win');

  await stubClipboard();
  await page.click('.nerdle-overlay .btn--primary');
  await page.waitForFunction(() => window.__copied !== null, { timeout: 2000 });
  const expectShare = `Nerdle #${puzzleNo} 2/6\n${emoji(marks('11+11=22', '12+35=47'))}\n${emoji(marks('12+35=47', '12+35=47'))}`;
  ok((await page.evaluate(() => window.__copied)) === expectShare, 'Share copies the emoji grid + score');
  ok(await page.locator('.result').count() === 0, 'share closes the overlay');
  ok((await page.locator('.toast').last().textContent()) === 'Result copied to clipboard', 'share confirms with a toast');
  ok(await page.locator('[data-share]').isVisible(), 'HUD Share button appears once the daily is finished');
  await page.click('[data-share]');
  ok(await page.locator('.nerdle-overlay .result__title').isVisible(), 'HUD Share button reopens the result overlay');
  await page.click('.nerdle-overlay .btn--primary');
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);

  await reload();
  ok(await page.locator('.nerdle-overlay .result__title').isVisible(), 'reload after finishing reopens the result overlay');
  ok((await getStore('stats')).played === 1, 'stats are not double-counted on reload');
  ok((await tileClasses(0)).join(',') === expDup.map((x) => CLS[x]).join(',') && (await tileClasses(1)).every((c) => c === 'is-ok'), 'completed rows restored all green on the winning line');

  /* ======================= E. commutative win ======================= */
  await setStore('mode', 'daily');
  await setStore('daily', { day, answer: '10+20=30', guesses: ['2*3*4=24', '48-11=37', '12+35=47'] });
  await reload();
  ok(await page.locator('.result').count() === 0, '3 guesses in does not show the overlay');
  await typeEq('20+10=30');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.nerdle-overlay .result__title', { timeout: 2000 });
  ok((await overlayTitle()) === 'Solved in 4.', 'commutative equivalent wins');
  ok((await rowState(3)).ch.join('') === '10+20=30', 'winning row is rewritten to the hidden order');
  ok((await tileClasses(3)).every((c) => c === 'is-ok'), 'rewritten row is all green');
  const st2 = await getStore('stats');
  ok(st2.played === 2 && st2.wins === 2 && st2.streak === 2 && st2.max === 2 && st2.dist.join('') === '010100', `second daily win and distribution updated (${JSON.stringify(st2)})`);
  await page.click('.nerdle-overlay .btn--secondary');   // Play practice
  await page.waitForSelector('.nerdle-key[data-k="1"]');
  ok((await page.locator('[data-cap]').textContent()) === 'Practice', 'Play practice switches to Practice mode');
  ok((await getStore('mode')) === 'practice', 'mode persisted');
  ok(await page.locator('[data-new]').isVisible(), 'New button is offered in Practice');

  /* ======================= F. practice mode ======================= */
  const p1 = (await getStore('practice')).answer;
  ok(answers.includes(p1) && p1 !== '10+20=30', 'practice draws a valid equation from the bundled list');
  ok(p1 !== answers[dailyIndexFor(day, answers.length)], 'practice avoids repeating the daily equation');
  let prevP = p1, repeats = 0, dailyHit = 0;
  for (let i = 0; i < 8; i++) {
    await page.click('[data-new]');
    const p = (await getStore('practice')).answer;
    if (p === prevP) repeats++;
    if (p === answers[dailyIndexFor(day, answers.length)]) dailyHit++;
    prevP = p;
  }
  ok(repeats === 0 && dailyHit === 0, 'New never repeats the previous practice equation or the daily one (8 draws)');
  // practice does not touch daily stats
  ok((await getStore('stats')).played === 2, 'practice games do not change daily played count');

  await setStore('practice', { answer: '10-2*3=4', guesses: ['12+35=47', '48-11=37', '2*3*4=24', '8+8+8=24', '2+3*4=14'] });
  await reload();
  await typeEq('10-2*3=4');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.nerdle-overlay .result__title', { timeout: 2000 });
  ok((await page.locator('.nerdle-overlay .result__kicker').textContent()) === 'Practice', 'practice win overlay is labelled Practice');
  ok((await overlayStats()).some((r) => r[0] === 'Guesses used' && r[1] === '6 of 6'), 'practice overlay reports guesses used');
  const st3 = await getStore('stats');
  ok(st3.practice === 1 && st3.played === 2, `practice solved counted separately, daily stats untouched (${JSON.stringify(st3)})`);
  await page.click('.nerdle-overlay .btn--primary');      // New equation
  await page.waitForFunction(() => document.querySelectorAll('.result').length === 0);
  ok((await rowState(0)).label.startsWith('Current row, empty.'), 'New equation clears the board');
  const pAfter = (await getStore('practice')).answer;
  ok(pAfter !== '10-2*3=4', 'new practice equation differs from the one just solved');

  // practice progress persists across reload
  const guessSafe = pAfter === '12+35=47' ? '48-11=37' : '12+35=47';
  await typeEq(guessSafe);
  await page.keyboard.press('Enter');
  await reload();
  ok((await page.locator('[data-cap]').textContent()) === 'Practice' && (await rowState(0)).ch.join('') === guessSafe.replace('*', '×').replace('/', '÷').replace('-', '−'), 'practice mode and its committed guess survive reload');

  /* ======================= G. out of guesses ======================= */
  await setStore('mode', 'daily');
  await setStore('daily', { day, answer: '12+35=47', guesses: ['2*3*4=24', '48-11=37', '2-10+9=1', '2+3*4=14', '8+8+8=24'] });
  await reload();
  await typeEq('13+35=49');
  await page.keyboard.press('Enter');
  ok(/compute/.test(await msg()) && await page.locator('.result').count() === 0, 'invalid sixth guess is rejected without ending the game');
  ok((await getStore('daily')).guesses.length === 5, 'rejected sixth guess is not stored');
  await wipe();
  await typeEq('13+35=48');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.nerdle-overlay .result__title', { timeout: 2000 });
  ok((await overlayTitle()) === 'Out of guesses.', 'losing overlay appears after six wrong valid guesses');
  ok((await page.locator('.nerdle-overlay .result__text').textContent()).includes('12+35=47'), 'losing overlay reveals the equation');
  const st4 = await getStore('stats');
  ok(st4.played === 3 && st4.wins === 2 && st4.streak === 0 && st4.max === 2 && st4.dist.join('') === '010100', `loss updates played and resets streak (${JSON.stringify(st4)})`);
  ok(await page.locator('.nerdle-overlay .btn--primary').textContent() === 'Share result', 'losing overlay offers Share as primary action');
  await stubClipboard();
  await page.click('.nerdle-overlay .btn--primary');
  await page.waitForFunction(() => window.__copied !== null, { timeout: 2000 });
  const loseShare = `Nerdle #${puzzleNo} X/6`;
  const copiedLose = await page.evaluate(() => window.__copied);
  ok(copiedLose.startsWith(loseShare + '\n') && copiedLose.split('\n').length === 7, 'loss share text is X/6 plus six emoji rows');
  ok((await statRows()).join('|') === 'Streak,0|Win %,67%', 'HUD shows streak 0 and 2/3 = 67%');

  /* ======================= H. mobile 390x844 ======================= */
  await setStore('mode', 'daily');
  await setStore('daily', { day, answer: '12+35=47', guesses: [] });
  await page.setViewportSize({ width: 390, height: 844 });
  await reload();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  const fm = await fit();
  ok(fm.sw <= fm.iw, `no horizontal overflow at 390px (${fm.sw} <= ${fm.iw})`);
  ok(fm.top >= 0 && fm.bottom <= fm.ih, `game fits above the fold on mobile (${fm.top}-${fm.bottom} in 0-${fm.ih})`);
  const mt = await page.locator('.nerdle-tile').first().boundingBox();
  const mk = await page.locator('.nerdle-key[data-k="1"]').boundingBox();
  const men = await page.locator('.nerdle-key[data-k="enter"]').boundingBox();
  ok(mt.width >= 34 && mt.width >= 34, `mobile tiles are ${mt.width.toFixed(1)} x ${mt.height.toFixed(1)}px`);
  ok(mk.height >= 36 && men.height >= 36, `mobile keys are ${mk.width.toFixed(1)} x ${mk.height.toFixed(1)}px (>= 36px tall)`);
  const ctrlFit = await page.evaluate(() => { const h = document.querySelector('.gnerdle .hud').getBoundingClientRect(); const hb = document.querySelector('.nerdle-wrap').getBoundingClientRect(); return Math.round(h.height); });
  ok(ctrlFit <= 50, `mobile HUD stays on one line (${ctrlFit}px)`);
  await shot('mobile');
  await pressKeys('9/6*8=12');
  await pressKey('enter');
  ok((await tileClasses(0)).join(',') === marks('9/6*8=12', '12+35=47').map((x) => CLS[x]).join(','), 'tap-input guess scores correctly on mobile');
  await pressKeys('2-10+9=1');
  await pressKey('enter');
  ok((await tileClasses(1)).join(',') === marks('2-10+9=1', '12+35=47').map((x) => CLS[x]).join(','), 'second tap-input guess scores correctly');
  await page.waitForTimeout(600);
  await shot('mobile-mid');
  await pressKeys('12+35=47');
  await pressKey('enter');
  await page.waitForSelector('.nerdle-overlay .result__title', { timeout: 2000 });
  ok((await overlayTitle()) === 'Solved in 3.', 'tapping the final equation wins on mobile');
  await page.waitForTimeout(550);
  const mov = await page.evaluate(() => {
    const o = document.querySelector('.nerdle-overlay .result__panel').getBoundingClientRect();
    const w = document.querySelector('.nerdle-wrap').getBoundingClientRect();
    return { ot: Math.round(o.top), ob: Math.round(o.bottom), ol: Math.round(o.left), or: Math.round(o.right), wl: Math.round(w.left), wr: Math.round(w.right), ih: window.innerHeight };
  });
  ok(mov.ot >= 0 && mov.ob <= mov.ih && mov.ol >= mov.wl - 1 && mov.or <= mov.wr + 1, `mobile result panel stays on screen within the game width (${mov.ot}-${mov.ob} of ${mov.ih})`);
  await shot('mobile-win');

  /* ======================= I. dark theme ======================= */
  await page.setViewportSize({ width: 1280, height: 800 });
  await setStore('daily', { day, answer: '48-11=37', guesses: ['9/6*8=12', '2-10+9=1', '2+3*4=14'] });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(150);
  await reload();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active');
  const darkCols = await page.evaluate(() => {
    const bg = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).backgroundColor : 'none'; };
    return { ok: bg('.nerdle-tile.is-ok'), near: bg('.nerdle-tile.is-near'), no: bg('.nerdle-tile.is-no'), swOk: bg('.nerdle-sw--ok'), swNear: bg('.nerdle-sw--near') };
  });
  ok(darkCols.ok === 'rgb(44, 106, 69)' && darkCols.near === 'rgb(88, 60, 133)' && darkCols.no === 'rgb(44, 43, 38)' && darkCols.swOk === 'rgb(44, 106, 69)' && darkCols.swNear === 'rgb(88, 60, 133)', `dark tile palette applied (ok ${darkCols.ok}, near ${darkCols.near}, no ${darkCols.no})`);
  const fd = await fit();
  ok(fd.sw <= fd.iw && fd.bottom <= fd.ih, `dark layout fits 1280x800 (bottom ${fd.bottom})`);
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'theme toggled back to light');

  /* ======================= J. reduced motion ======================= */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setStore('mode', 'daily');
  await setStore('daily', { day, answer: '12+35=47', guesses: ['2*3*4=24', '48-11=37', '2-10+9=1', '2+3*4=14', '8+8+8=24'] });
  await reload();
  await typeEq('12+35=47');
  await page.keyboard.press('Enter');
  ok(await page.locator('.nerdle-overlay .result__title').count() === 1, 'reduced motion: win overlay opens immediately without the reveal delay');
  ok(await page.locator('.nerdle-tile.is-pop').count() === 0, 'reduced motion: no reveal animation class is added');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
}
