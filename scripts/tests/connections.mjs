// Per-game test module: Connections. Runs inside the WIP harness and the full test run.
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DATA_FILE = fileURLToPath(new URL('../../assets/data/connections.json', import.meta.url));
const BANK = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
const PUZZLES = BANK.puzzles;
const N = PUZZLES.length;
const TIERS = ['yellow', 'green', 'blue', 'purple'];
const SYMBOLS = ['●', '◆', '▲', '■'];
const EMOJI = ['🟨', '🟩', '🟦', '🟪'];
const LABELS = ['Yellow · Straightforward', 'Green · Medium', 'Blue · Difficult', 'Purple · Tricky'];
const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 86400000;

const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
const keyOf = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const noOf = (key) => { const p = key.split('-').map(Number); return Math.max(1, Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - EPOCH) / DAY) + 1); };
// Reference copy of the game's seeded shuffle (mulberry32 + Fisher–Yates over 0..15).
function seededOrder(seed) {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6D2B79F5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const arr = Array.from({ length: 16 }, (_, i) => i);
  for (let i = 15; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
const dailyIndex = (key) => (noOf(key) - 1) % N;
const dailySeed = (key) => noOf(key) * 31 + dailyIndex(key);
const sameSet = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
const inc = (h, n) => String(h).toLowerCase().includes(String(n).toLowerCase());
const wids = (g) => [g * 4, g * 4 + 1, g * 4 + 2, g * 4 + 3];

export default async function ({ page, ok, shot }) {
  const base = Date.now();
  const day = (k) => keyOf(base + k * DAY);
  const no = (k) => noOf(day(k));
  const idx = (k) => dailyIndex(day(k));

  /* ---------- helpers ---------- */
  const latestToast = async () => ((await page.locator('.toast').count()) ? (await page.locator('.toast').last().textContent()).trim() : '');
  const msg = async () => ((await page.locator('[data-msg]').textContent()) || '').trim();
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:connections:state') || 'null'));
  const stats = () => page.evaluate(() => JSON.parse(localStorage.getItem('1up:v1:connections:stats') || 'null'));
  const ready = async () => {
    await page.waitForSelector('[data-game="connections"][data-ready="1"]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(40);
  };
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await ready(); };
  const setClock = async (k) => { await page.evaluate((ms) => sessionStorage.setItem('conn-fake-now', String(ms)), base + k * DAY); };
  const clearGame = async () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:connections:')).forEach((k) => localStorage.removeItem(k)));
  const craft = async (st, stStats) => {
    await page.evaluate(({ st, stStats }) => {
      if (st) localStorage.setItem('1up:v1:connections:state', JSON.stringify(st)); else localStorage.removeItem('1up:v1:connections:state');
      if (stStats) localStorage.setItem('1up:v1:connections:stats', JSON.stringify(stStats)); else localStorage.removeItem('1up:v1:connections:stats');
    }, { st, stStats });
    await reload();
  };
  const mockClipboard = async (mode = 'write') => page.evaluate((mode) => {
    window.__copied = null;
    const value = { writeText: (t) => { if (mode === 'reject') return Promise.reject(new Error('denied')); window.__copied = t; return Promise.resolve(); } };
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value }); }
    catch (e) { Object.defineProperty(Navigator.prototype, 'clipboard', { configurable: true, get: () => value }); }
  }, mode);
  const dom = () => page.locator('.conn-word').evaluateAll((els) => els.map((e) => ({
    wid: e.getAttribute('data-wid'), text: e.textContent, cls: e.className, pressed: e.getAttribute('aria-pressed'), disabled: e.disabled, len: e.getAttribute('data-len')
  })));
  const order = async () => (await dom()).map((c) => c.wid);
  const cell = (wid) => page.locator(`.conn-word[data-wid="${wid}"]`);
  const pick = async (ids) => { for (const id of ids) await cell(id).click(); };
  const clearSel = async () => { if (await page.locator('[data-deselect]').isEnabled()) await page.locator('[data-deselect]').click(); };
  const submit = async () => { await page.locator('[data-submit]').click(); await page.waitForTimeout(30); };
  const banners = () => page.locator('.conn-group').evaluateAll((els) => els.map((e) => ({
    tier: e.getAttribute('data-tier'), group: e.getAttribute('data-group'), revealed: e.classList.contains('is-revealed'),
    text: e.innerText.replace(/\s+/g, ' ').trim(), badge: e.querySelector('.conn-group__badge').textContent,
    bg: getComputedStyle(e).backgroundColor, fg: getComputedStyle(e).color
  })));
  const lives = async () => ({ label: await page.locator('[data-lives]').getAttribute('aria-label'), lost: await page.locator('.conn-lives i.is-lost').count() });
  const result = async () => ({
    open: (await page.locator('.result').count()) > 0,
    title: (await page.locator('.result__title').count()) ? (await page.locator('.result__title').textContent()).trim() : '',
    kicker: (await page.locator('.result__kicker').count()) ? (await page.locator('.result__kicker').textContent()).trim() : '',
    text: (await page.locator('.result__text').count()) ? (await page.locator('.result__text').textContent()).trim() : '',
    stats: await page.locator('.result__stat').evaluateAll((els) => els.map((e) => e.querySelector('dt').textContent.trim() + '=' + e.querySelector('dd').textContent.trim())),
    actions: await page.locator('.result__actions button').evaluateAll((els) => els.map((e) => e.textContent.trim()))
  });
  const clickAction = async (label) => { await page.locator('.result__actions button', { hasText: label }).first().click(); await page.waitForTimeout(60); };
  const solve = async (g) => { await pick(wids(g)); await submit(); };
  const measure = () => page.evaluate(() => {
    const root = document.querySelector('[data-game="connections"]');
    const box = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), width: +b.width.toFixed(1), height: +b.height.toFixed(1) }; };
    const r = root.getBoundingClientRect();
    const panel = root.querySelector('.conn-panel'), res = root.querySelector('.result__panel');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth, rootOverflow: root.scrollWidth - root.clientWidth,
      top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), vh: innerHeight, vw: innerWidth,
      grid: box(root.querySelector('[data-grid]')), tile: box(root.querySelector('.conn-word:not(.is-out)')),
      hud: box(root.querySelector('.conn-hud')), ctrls: box(root.querySelector('.conn-controls')),
      mount: box(root.querySelector('[data-overlay]')), panel: box(panel), res: box(res),
      panelScrolls: panel ? panel.scrollHeight >= panel.clientHeight : false,
      ctrlsVisible: !!root.querySelector('[data-submit]').offsetParent
    };
  });
  const fit = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(80); return measure(); };

  /* init scripts: optional fake clock + optional fetch failure */
  await page.addInitScript(() => {
    const fixed = sessionStorage.getItem('conn-fake-now');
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
    if (sessionStorage.getItem('conn-fail-fetch') === '1') {
      const real = window.fetch.bind(window);
      window.fetch = function (url, opts) { if (sessionStorage.getItem('conn-fail-fetch') === '1' && String(url).indexOf('connections.json') !== -1) return Promise.reject(new Error('offline test')); return real(url, opts); };
    }
  });

  /* ============ A. puzzle bank validation ============ */
  ok(BANK.v === 1 && Array.isArray(PUZZLES), 'bank file parses with a version and puzzle list');
  ok(N >= 32 && N <= 48, `bank holds ${N} original puzzles (need at least 32)`);
  {
    const errs = [], namesAll = new Set(), wordsAll = new Set();
    PUZZLES.forEach((p, i) => {
      const tag = `#${p.id}`;
      if (p.id !== i + 1) errs.push(`${tag}: id out of sequence`);
      if (!Array.isArray(p.groups) || p.groups.length !== 4) { errs.push(`${tag}: needs 4 groups`); return; }
      const seen = new Set(), names = new Set();
      p.groups.forEach((g, gi) => {
        if (g.tier !== TIERS[gi]) errs.push(`${tag}: group ${gi} tier ${g.tier}`);
        if (typeof g.name !== 'string' || g.name.trim().length < 3) errs.push(`${tag}: group ${gi} name`);
        if (names.has(g.name)) errs.push(`${tag}: duplicate category name ${g.name}`);
        names.add(g.name); namesAll.add(g.name);
        if (!Array.isArray(g.words) || g.words.length !== 4) { errs.push(`${tag}: group ${gi} needs 4 words`); return; }
        g.words.forEach((w) => {
          if (typeof w !== 'string' || !/^[A-Z]{2,11}$/.test(w)) errs.push(`${tag}: bad word "${w}"`);
          if (seen.has(w)) errs.push(`${tag}: duplicate word ${w}`);
          seen.add(w); wordsAll.add(w);
        });
      });
      if (seen.size !== 16) errs.push(`${tag}: ${seen.size} unique words, expected 16`);
    });
    ok(errs.length === 0, 'every puzzle has 4 groups (yellow→purple), 4 valid words each and 16 unique words' + (errs.length ? ' — ' + errs.slice(0, 5).join('; ') : ''));
    ok(wordsAll.size >= 250 && namesAll.size >= 100, `bank vocabulary is varied (${wordsAll.size} distinct words, ${namesAll.size} distinct categories)`);
    // Heuristic ambiguity check: no word of one group equals (or is a simple plural/singular of) a word in another group of the same puzzle.
    const amb = [];
    PUZZLES.forEach((p) => {
      const all = p.groups.flatMap((g, gi) => g.words.map((w) => ({ w, gi })));
      for (const a of all) for (const b of all) {
        if (a.gi === b.gi) continue;
        if (a.w === b.w || a.w === b.w + 'S' || b.w === a.w + 'S' || a.w + 'S' === b.w + 'S') amb.push(`#${p.id}:${a.w}/${b.w}`);
      }
    });
    ok(amb.length === 0, 'no group shares a word (or its plural) with another group in the same puzzle' + (amb.length ? ' — ' + amb.slice(0, 4).join(', ') : ''));
  }

  /* ============ B. fresh daily: determinism, structure ============ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => sessionStorage.removeItem('conn-fail-fetch'));
  await page.evaluate((ms) => sessionStorage.setItem('conn-fake-now', String(ms)), base);
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('1up:v1:connections:')).forEach((k) => localStorage.removeItem(k)));
  await reload();
  const P0 = PUZZLES[idx(0)];
  ok(await page.locator('[data-game="connections"]').count() === 1, 'root element renders');
  ok(await page.locator('.conn-word').count() === 16, '16 word tiles render in the grid');
  let cs = await dom();
  ok(cs.every((c) => c.text === P0.groups[Math.floor(Number(c.wid) / 4)].words[Number(c.wid) % 4]), 'each tile shows the word for its bank id');
  ok(sameSet(cs.map((c) => c.wid).filter(Boolean), Array.from({ length: 16 }, (_, i) => String(i))), 'all 16 distinct words are on the board');
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Daily #${no(0)}`, `bar shows Daily #${no(0)}`);
  ok((await page.locator('[data-solved]').textContent()).trim() === '0/4', 'HUD solved starts 0/4');
  ok((await lives()).lost === 0 && (await lives()).label === '4 of 4 lives left', 'HUD shows four lives');
  ok((await page.locator('[data-streak]').textContent()).trim() === '0', 'HUD streak starts at 0');
  ok((await msg()) === 'Group the 16 words into four sets of four.', 'message line gives the instruction');
  ok(await page.locator('[data-submit]').isDisabled() && await page.locator('[data-deselect]').isDisabled(), 'Submit and Deselect all start disabled');
  ok(await page.locator('[data-shuffle]').isEnabled() && await page.locator('[data-share]').isDisabled(), 'Shuffle enabled; Share disabled until finished');
  let st = await state();
  ok(st.mode === 'daily' && st.daily.d === day(0) && st.daily.p === idx(0) && st.daily.done === 'play' && st.daily.solved.length === 0 && st.daily.mistakes === 0, 'fresh daily is stored with today key, puzzle index and clean progress');
  const exp0 = seededOrder(dailySeed(day(0)));
  ok(st.daily.order.join() === exp0.join() && (await order()).join() === exp0.join(), 'opening order is the deterministic seeded shuffle for the daily puzzle number');
  ok(await stats() === null, 'no stats written before a puzzle is finished');
  await reload();
  ok((await order()).join() === exp0.join() && (await page.locator('[data-puzzle]').textContent()).trim() === `Daily #${no(0)}`, 'reload on the same date restores the same daily board');
  // keep a copy of the pristine daily state for later sections
  const pristineDaily = JSON.parse(JSON.stringify(await state()));

  /* ============ C. desktop fit at 1280 × 800 ============ */
  let m = await fit();
  ok(m.overflow <= 0 && m.rootOverflow <= 0, `no horizontal overflow at 1280×800 (page ${m.overflow}, root ${m.rootOverflow})`);
  ok(m.bottom <= m.vh && m.top >= 0, `whole game above the fold at 1280×800 (${m.top}–${m.bottom} in 0–${m.vh})`);
  ok(m.tile.width >= 80 && m.tile.height >= 60, `desktop word tiles are ${m.tile.width}×${m.tile.height}px`);
  await shot('initial');

  /* ============ D. selection, toggle, 5th word, deselect, keyboard ============ */
  await cell(0).click(); await cell(1).click(); await cell(2).click();
  cs = await dom();
  ok(cs.filter((c) => c.pressed === 'true').length === 3 && cs.find((c) => c.wid === '0').pressed === 'true', 'clicking words selects them (aria-pressed=true)');
  ok(await page.locator('[data-submit]').isDisabled(), 'Submit stays disabled with only three words');
  ok((await msg()) === '3 of 4 selected.', 'message line counts the selection');
  const selStyle = await page.locator('.conn-word[data-wid="0"]').evaluate((e) => { const s = getComputedStyle(e); return { border: s.borderColor, shadow: s.boxShadow, after: getComputedStyle(e, '::after').content }; });
  const unselStyle = await page.locator('.conn-word[data-wid="5"]').evaluate((e) => { const s = getComputedStyle(e); return { border: s.borderColor, shadow: s.boxShadow }; });
  ok(selStyle.border !== unselStyle.border && selStyle.shadow !== unselStyle.shadow, 'selected tiles get the accent outline + inset ring, not just a fill');
  ok(selStyle.after.includes('✓'), 'selected tiles carry a check marker');
  await cell(3).click();
  ok(await page.locator('[data-submit]').isEnabled(), 'Submit enables once four words are selected');
  ok((await msg()) === '4 of 4 selected.', 'message line shows four of four selected');
  await cell(4).click();
  cs = await dom();
  ok(cs.filter((c) => c.pressed === 'true').length === 4 && cs.find((c) => c.wid === '4').pressed === 'false', 'a fifth word is refused while four are selected');
  ok((await msg()).startsWith('Four words at a time'), 'fifth word shows the four-at-a-time notice');
  await cell(1).click();
  ok((await dom()).filter((c) => c.pressed === 'true').length === 3 && await page.locator('[data-submit]').isDisabled(), 'clicking a selected word again deselects it');
  await page.locator('[data-deselect]').click();
  ok((await dom()).filter((c) => c.pressed === 'true').length === 0 && await page.locator('[data-deselect]').isDisabled(), 'Deselect all clears the selection');
  // keyboard: Space/Enter on a focused tile toggles natively; D deselects; modifiers are ignored
  await cell(0).focus();
  await page.keyboard.press('Space');
  ok((await dom()).find((c) => c.wid === '0').pressed === 'true', 'Space on a focused tile selects it (keyboard parity)');
  await page.keyboard.press('Enter');
  ok((await dom()).find((c) => c.wid === '0').pressed === 'false', 'Enter on a focused tile toggles it back off');
  await cell(0).click(); await cell(1).click();
  await page.keyboard.press('d');
  ok((await dom()).filter((c) => c.pressed === 'true').length === 0, 'D key deselects all');
  await cell(2).click(); await page.keyboard.press('Escape');
  ok((await dom()).filter((c) => c.pressed === 'true').length === 0, 'Escape clears a selection');
  const beforeCtrl = (await state()).daily.order.join();
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true, bubbles: true })));
  ok((await state()).daily.order.join() === beforeCtrl, 'modifier-key shortcuts (Ctrl/⌘+S) are ignored');
  ok((await page.locator('.result').count()) === 0 && (await state()).daily.done === 'play', 'selection tests left no overlay and no mistakes');

  /* ============ E. shuffle ============ */
  const allWids = Array.from({ length: 16 }, (_, i) => String(i));
  await page.locator('[data-shuffle]').click();
  await page.waitForTimeout(40);
  const ord1 = await order();
  ok(sameSet(ord1, allWids) && ord1.join() !== exp0.join(), 'Shuffle rearranges the same 16 words');
  ok((await state()).daily.order.join() === ord1.join(), 'shuffled order is saved in state');
  ok((await msg()) === 'Shuffled.', 'Shuffle reports in the message line');
  await reload();
  ok((await order()).join() === ord1.join(), 'shuffled order survives a reload');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true })));
  await page.waitForTimeout(30);
  const ord2 = await order();
  ok(sameSet(ord2, allWids) && ord2.join() !== ord1.join(), 'S key shuffles again');

  /* ============ F. correct group locks (keyboard submit), persistence, shuffle keeps solved holes ============ */
  await pick(wids(0));
  ok((await dom()).filter((c) => c.pressed === 'true').length === 4 && await page.locator('[data-submit]').isEnabled(), 'four yellow words selected');
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  let bs = await banners();
  ok(bs.length === 1 && bs[0].tier === 'yellow' && bs[0].group === '0' && !bs[0].revealed, 'correct group locks as a yellow banner');
  ok(bs[0].badge === SYMBOLS[0] && inc(bs[0].text, P0.groups[0].name) && inc(bs[0].text, LABELS[0]) && P0.groups[0].words.every((w) => inc(bs[0].text, w)), 'banner reveals symbol ●, tier label, category name and its four words');
  ok(bs[0].bg === 'rgb(227, 182, 74)' && bs[0].fg === 'rgb(27, 20, 6)', `yellow banner uses the light tier pigment with dark ink (${bs[0].bg} / ${bs[0].fg})`);
  ok((await page.locator('[data-solved]').textContent()).trim() === '1/4', 'HUD solved reads 1/4');
  ok((await dom()).filter((c) => c.cls.includes('is-out')).length === 4, 'the four solved cells are removed from the grid');
  ok((await dom()).filter((c) => c.wid !== null).every((c) => ['4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'].includes(c.wid)), 'only unsolved words remain playable');
  ok(await page.locator('[data-submit]').isDisabled() && (await msg()) === `Solved: ${P0.groups[0].name}.`, 'solving empties the selection and announces the category');
  ok((await lives()).lost === 0 && (await stats()) === null, 'a correct group costs no life and does not count as a finished game');
  st = await state();
  ok(st.daily.solved.join() === '0' && st.daily.mistakes === 0 && st.daily.done === 'play', 'solved group is persisted');
  await reload();
  bs = await banners();
  ok(bs.length === 1 && bs[0].tier === 'yellow' && (await page.locator('[data-solved]').textContent()).trim() === '1/4' && (await page.locator('.conn-word.is-out').count()) === 4, 'solved group survives reload');
  const outCellsBefore = await page.locator('.conn-word').evaluateAll((els) => els.map((e, i) => (e.classList.contains('is-out') ? i : -1)).filter((i) => i >= 0));
  await page.locator('[data-shuffle]').click();
  await page.waitForTimeout(40);
  const outCellsAfter = await page.locator('.conn-word').evaluateAll((els) => els.map((e, i) => (e.classList.contains('is-out') ? i : -1)).filter((i) => i >= 0));
  const ord3 = await order();
  ok(outCellsBefore.join() === outCellsAfter.join(), 'Shuffle leaves solved cells untouched');
  ok(sameSet(ord3.filter(Boolean), ['4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15']), 'Shuffle permutes only the twelve unsolved words');

  /* ============ G. wrong guesses: not-quite, already guessed, one away, fourth mistake loses ============ */
  // 1) two green + two blue: Not quite
  await pick([4, 5, 8, 9]);
  await submit();
  ok((await msg()) === 'Not quite.', 'a set split 2+2 reports "Not quite."');
  ok((await lives()).lost === 1 && (await lives()).label === '3 of 4 lives left', 'wrong set costs one life (3 of 4 left)');
  ok((await dom()).filter((c) => c.pressed === 'true').length === 4, 'selection stays after a wrong guess');
  st = await state();
  ok(st.daily.mistakes === 1 && st.daily.guesses.length === 2 && st.daily.guesses[0].g === 0 && st.daily.guesses[1].g === -1, 'wrong guess is persisted with mistakes=1');
  // 2) repeat the same four: Already guessed, free
  await mockClipboard('write');
  await submit();
  ok((await msg()).startsWith('Already guessed!'), 're-submitting the same four reports Already guessed');
  ok((await lives()).lost === 1 && (await state()).daily.mistakes === 1 && (await state()).daily.guesses.length === 2, 'Already guessed costs no life and adds no guess');
  // 3) one away: 3 green + 1 purple
  await clearSel();
  await pick([4, 5, 6, 12]);
  await submit();
  ok((await msg()) === 'One away…', 'exactly three of four in one group reports "One away…"');
  ok((await lives()).lost === 2 && (await state()).daily.mistakes === 2, 'One away still costs a life (2 of 4 left)');
  ok((await dom()).filter((c) => c.pressed === 'true').length === 4, 'One away keeps the four words selected for a swap');
  // 4) third mistake: 2 green + 1 blue + 1 purple
  await clearSel();
  await pick([4, 7, 10, 13]);
  await submit();
  ok((await msg()) === 'Not quite.' && (await lives()).lost === 3 && (await state()).daily.mistakes === 3, 'third mistake leaves one life');
  ok((await stats()) === null, 'stats are not recorded before the puzzle finishes');
  // 5) solve green with three lives gone, then fourth mistake loses
  await clearSel();
  await solve(1);
  bs = await banners();
  ok(bs.length === 2 && bs[1].tier === 'green' && bs[1].group === '1' && bs[1].badge === SYMBOLS[1] && inc(bs[1].text, P0.groups[1].name) && inc(bs[1].text, LABELS[1]), 'second solved group reveals green ◆ tier label and category');
  ok((await state()).daily.solved.join() === '0,1' && (await lives()).lost === 3, 'green locked with one life left');
  await clearSel();
  await pick([8, 9, 12, 13]);
  await submit();
  await page.waitForTimeout(120);
  let res = await result();
  ok(res.open && res.title === 'Out of lives.' && res.kicker === `Daily #${no(0)} · out of lives`, `fourth mistake opens the loss overlay (${res.kicker} / ${res.title})`);
  ok(res.actions.join('|') === 'View revealed board|Share result|Play a practice puzzle', 'loss overlay offers view board, share and practice actions');
  ok(res.stats.includes('Mistakes=4 / 4') && res.stats.includes('Streak=0') && res.stats.includes('Win rate=0%'), `loss overlay stats: ${res.stats.join(', ')}`);
  await shot('loss-overlay');
  st = await state();
  ok(st.daily.done === 'lose' && st.daily.solved.join() === '0,1' && st.daily.mistakes === 4, 'loss is persisted');
  let ds = (await stats()).daily;
  ok(ds.played === 1 && ds.wins === 0 && ds.streak === 0 && ds.max === 0 && ds.dist.join() === '0,0,0,0,1', 'loss recorded once in daily stats (played 1, loss bar 1)');
  ok((await lives()).lost === 4 && (await page.locator('[data-solved]').textContent()).trim() === '2/4', 'HUD shows all lives lost and two groups solved');
  await clickAction('View revealed board');
  ok((await page.locator('.result').count()) === 0, 'View revealed board closes the overlay');
  bs = await banners();
  ok(bs.length === 4 && bs[2].revealed && bs[3].revealed && bs[2].tier === 'blue' && bs[3].tier === 'purple', 'remaining blue and purple groups are revealed after the loss');
  ok(bs[2].badge === SYMBOLS[2] && inc(bs[2].text, P0.groups[2].name) && inc(bs[2].text, LABELS[2]) && inc(bs[2].text, 'Missed'), 'revealed blue banner shows symbol ▲, category and Missed tag');
  ok(bs[3].badge === SYMBOLS[3] && inc(bs[3].text, P0.groups[3].name) && inc(bs[3].text, LABELS[3]) && inc(bs[3].text, 'Missed'), 'revealed purple banner shows symbol ■, category and Missed tag');
  ok((await page.locator('.conn-word:not([disabled])').count()) === 0 && await page.locator('[data-submit]').isDisabled() && await page.locator('[data-shuffle]').isDisabled(), 'finished daily board is fully locked');
  ok(await page.locator('[data-share]').isEnabled(), 'Share is enabled once the daily is finished');
  await shot('loss-board');
  { const x = await fit(); ok(x.bottom <= x.vh, `revealed board with four banners still fits above the fold at 1280×800 (bottom ${x.bottom} / ${x.vh})`); }
  await reload();
  res = await result();
  ok(res.open && res.title === 'Out of lives.' && res.kicker === `Daily #${no(0)} · out of lives`, 'finished daily reopens on the result overlay after reload');
  ds = (await stats()).daily;
  ok(ds.played === 1 && ds.dist[4] === 1, 'reloading a finished daily does not double-count stats');
  await clickAction('View revealed board');

  /* ============ H. share text after a loss ============ */
  const lossShare = [
    `1UP Connections #${no(0)} X`,
    '🟨🟨🟨🟨', // solved yellow (0)
    '🟩🟩🟦🟦', // 4,5 green + 8,9 blue (Not quite)
    '🟩🟩🟩🟪', // 4,5,6 green + 12 purple (One away)
    '🟩🟩🟦🟪', // 4,7 green + 10 blue + 13 purple
    '🟩🟩🟩🟩', // solved green (1)
    '🟦🟦🟪🟪'  // 8,9 blue + 12,13 purple (fourth mistake)
  ].join('\n');
  await mockClipboard('write');
  await page.locator('[data-share]').click();
  await page.waitForTimeout(80);
  ok((await page.evaluate(() => window.__copied)) === lossShare, 'Share copies the loss grid: header "X" + one emoji row per submitted guess');
  ok((await latestToast()) === 'Copied' && (await msg()) === 'Result copied to clipboard.', 'sharing shows toast and status message');
  await mockClipboard('reject');
  await page.locator('[data-share]').click();
  await page.waitForTimeout(80);
  ok((await latestToast()) === 'Copy failed' && (await msg()) === 'Could not copy the result.', 'failed clipboard write reports Copy failed without throwing');

  /* ============ I. next day: fresh daily, three banners fit, win flow, share, lock ============ */
  await setClock(1);
  await reload();
  bs = await banners();
  ok(bs.length === 0 && (await page.locator('[data-puzzle]').textContent()).trim() === `Daily #${no(1)}` && (await page.locator('[data-solved]').textContent()).trim() === '0/4', 'next local date starts a fresh daily');
  ok((await lives()).lost === 0 && (await order()).join() === seededOrder(dailySeed(day(1))).join(), 'new daily uses its own seeded order and full lives');
  ok((await stats()).daily.played === 1 && (await stats()).daily.wins === 0, 'previous day stats are kept');
  const P1 = PUZZLES[idx(1)];
  // one wrong guess spread across all four groups (Not quite), then solve everything
  await pick([0, 4, 8, 12]);
  await submit();
  ok((await msg()) === 'Not quite.' && (await lives()).lost === 1, '1+1+1+1 wrong set reports Not quite (not one away)');
  await clearSel();
  await solve(1); await clearSel();
  await solve(0); await clearSel();
  ok((await banners()).length === 2, 'two groups solved');
  await solve(2);
  bs = await banners();
  ok(bs.length === 3 && (await page.locator('[data-solved]').textContent()).trim() === '3/4', 'three groups solved before the last');
  m = await fit();
  ok(m.bottom <= m.vh && m.overflow <= 0, `three solved banners + grid + controls still fit above the fold at 1280×800 (bottom ${m.bottom} / ${m.vh})`);
  await shot('three-solved');
  await clearSel();
  await solve(3);
  await page.waitForTimeout(120);
  res = await result();
  ok(res.open && res.title === 'Sharp solve.' && res.kicker === `Daily #${no(1)} · solved`, `win with one mistake shows "Sharp solve." (${res.kicker})`);
  ok(res.actions.join('|') === 'Share result|Play a practice puzzle|View board', 'win overlay offers share, practice and view-board actions');
  ok(res.stats.includes('Mistakes=1 / 4') && res.stats.includes('Streak=1') && res.stats.includes('Win rate=50%'), `win overlay stats: ${res.stats.join(', ')}`);
  ds = (await stats()).daily;
  ok(ds.played === 2 && ds.wins === 1 && ds.streak === 1 && ds.max === 1 && ds.dist.join() === '0,1,0,0,1', 'win recorded: played 2, wins 1, streak 1, distribution [0,1,0,0,1]');
  ok((await page.locator('.conn-word.is-out').count()) === 16 && (await page.locator('.conn-word:not([disabled])').count()) === 0, 'winning board locks every tile');
  await shot('win-overlay');
  const winShare = [`1UP Connections #${no(1)} 1/4`, '🟨🟩🟦🟪', '🟩🟩🟩🟩', '🟨🟨🟨🟨', '🟦🟦🟦🟦', '🟪🟪🟪🟪'].join('\n');
  await mockClipboard('write');
  await clickAction('Share result');
  await page.waitForTimeout(80);
  ok((await page.evaluate(() => window.__copied)) === winShare, 'win Share copies "1UP Connections #N 1/4" + five emoji rows (wrong guess then solved tiers)');
  res = await result();
  ok(res.open && res.title === 'Sharp solve.', 'overlay returns after sharing so the result can be shared again');
  await page.waitForTimeout(200);
  await shot('win-overlay-shared');
  await clickAction('View board');
  ok((await page.locator('.result').count()) === 0 && (await banners()).length === 4, 'View board closes the overlay and shows four locked banners');
  ok((await page.locator('[data-share]').isEnabled()) && await page.locator('[data-shuffle]').isDisabled(), 'finished board keeps Share enabled and Shuffle disabled');
  m = await measure();
  ok(m.bottom <= m.vh, `finished daily board fits above the fold at 1280×800 (bottom ${m.bottom} / ${m.vh})`);
  await reload();
  res = await result();
  ok(res.open && res.kicker === `Daily #${no(1)} · solved` && (await stats()).daily.played === 2, 'finished daily reopens locked with the result overlay and stats unchanged');
  await clickAction('View board');
  ok((await banners()).length === 4 && (await state()).daily.done === 'win', 'daily remains won and locked after closing the overlay');

  /* ============ J. archive + practice: random unused pool, persistence, win, stats ============ */
  await page.locator('[data-archive]').click();
  await page.waitForTimeout(60);
  ok(await page.locator('.conn-panel').count() === 1 && (await page.locator('.conn-panel').getAttribute('aria-label')) === 'Archive & practice', 'Archive opens the archive panel with a dialog role');
  ok(await page.locator('.conn-arch__btn').count() === N, `archive lists all ${N} bank puzzles`);
  ok(await page.locator('.conn-arch__btn[data-status="new"]').count() === N, 'archive marks every puzzle new before any practice run');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(40);
  ok((await page.locator('.conn-panel').count()) === 0 && (await page.locator('.result').count()) === 0, 'Escape closes the archive without opening a result overlay');
  await page.locator('[data-archive]').click();
  await page.waitForTimeout(50);
  await page.locator('[data-arch-random]').click();
  await page.waitForTimeout(80);
  st = await state();
  const pA = st.practice.p;
  ok(st.mode === 'practice' && pA !== idx(1) && (await page.locator('[data-puzzle]').textContent()).trim() === `Practice #${pA + 1}`, `Random unused starts practice puzzle #${pA + 1} (not today's daily)`);
  ok((await page.locator('.conn-panel').count()) === 0 && st.practice.order.join() === seededOrder(pA + 1).join() && st.practice.solved.length === 0 && st.practice.done === 'play', 'practice board is fresh with its seeded order');
  ok((await page.locator('[data-done]').count()) >= 0 && (await banners()).length === 0 && (await page.locator('.conn-word:not([disabled])').count()) === 16, 'practice board is fully playable');
  const dailyBeforePractice = JSON.parse(JSON.stringify((await state()).daily));
  // craft the unused pool so only one non-daily puzzle is left unused
  const target = (idx(1) + 5) % N;
  const usedPool = Array.from({ length: N }, (_, i) => i).filter((i) => i !== idx(1) && i !== target);
  st = await state();
  st.used = usedPool; st.results = {};
  const curUsed = usedPool.find((i) => i !== target);
  st.practice = { p: curUsed, order: seededOrder(curUsed + 1), solved: [], mistakes: 0, guesses: [], done: 'play' };
  await craft(st, await stats());
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Practice #${curUsed + 1}`, 'crafted in-progress practice puzzle restores');
  await page.locator('[data-archive]').click();
  await page.waitForTimeout(50);
  ok(await page.locator('.conn-arch__btn.is-current').count() === 1 && (await page.locator('.conn-arch__btn.is-current').getAttribute('data-arch-p')) === String(curUsed), 'archive highlights the current practice puzzle');
  ok(await page.locator('[data-arch-daily]').count() === 1, 'archive offers a way back to today\'s daily while in practice');
  await page.locator('[data-arch-random]').click();
  await page.waitForTimeout(80);
  st = await state();
  ok(st.practice.p === target && st.practice.p !== curUsed && st.practice.p !== idx(1), 'Random unused picks the only remaining unused non-daily puzzle');
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Practice #${target + 1}` && (await page.locator('[data-streak]').textContent()).trim() === '0', 'practice bar shows the chosen puzzle and the practice streak');
  ok(JSON.stringify(st.daily) === JSON.stringify(dailyBeforePractice), 'starting practice leaves the finished daily untouched');
  // solve green, reload, finish the rest
  const PT = PUZZLES[target];
  await solve(1);
  ok((await banners()).length === 1 && (await state()).practice.solved.join() === '1', 'practice solve locks green');
  await reload();
  ok((await banners()).length === 1 && (await state()).mode === 'practice' && (await state()).practice.p === target, 'practice progress and mode survive reload');
  await clearSel();
  await solve(0); await clearSel();
  await solve(2); await clearSel();
  await solve(3);
  await page.waitForTimeout(120);
  res = await result();
  ok(res.open && res.title === 'Flawless.' && res.kicker === `Practice #${target + 1} · solved`, `practice win shows Flawless. with Practice #${target + 1}`);
  ok(res.actions.join('|') === 'Share result|New practice puzzle|View board', 'practice win overlay offers share, new practice and view board');
  ok(res.stats.includes('Mistakes=0 / 4') && res.stats.includes('Streak=1') && res.stats.includes('Win rate=100%'), `practice overlay stats: ${res.stats.join(', ')}`);
  let ps = (await stats()).practice;
  st = await state();
  ok(ps.played === 1 && ps.wins === 1 && ps.streak === 1 && ps.max === 1 && ps.dist.join() === '1,0,0,0,0', 'practice stats recorded: played 1, won 1, streak 1, 0-mistake bar 1');
  ok(st.used.includes(target) && st.results[target] === 'win' && (await stats()).daily.played === 2, 'finished practice puzzle is marked used/won; daily stats untouched');
  await clickAction('New practice puzzle');
  st = await state();
  const pNew = st.practice.p;
  ok(st.mode === 'practice' && pNew !== target && pNew !== idx(1) && pNew !== idx(1) && !st.used.includes(pNew) && st.practice.solved.length === 0 && st.practice.done === 'play', 'New practice puzzle serves a fresh unused puzzle');
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Practice #${pNew + 1}` && (await page.locator('.result').count()) === 0 && (await page.locator('.conn-word:not([disabled])').count()) === 16, 'new practice board is clean and playable');
  await page.locator('[data-archive]').click();
  await page.waitForTimeout(50);
  const tBtn = page.locator(`.conn-arch__btn[data-arch-p="${target}"]`);
  ok((await tBtn.getAttribute('data-status')) === 'win' && (await tBtn.innerText()).replace(/\s+/g, ' ').includes('✓ solved'), 'archive shows the finished puzzle as solved');
  ok((await page.locator('.conn-arch__btn.is-current').getAttribute('data-arch-p')) === String(pNew), 'archive highlights the new current practice puzzle');
  await page.locator('[data-modal-close]').click();
  await page.waitForTimeout(40);
  ok((await page.locator('.conn-panel').count()) === 0 && await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-archive')), 'Close returns focus to the Archive button');
  // practice loss via a crafted three-lives-gone board
  let pL = (target + 1) % N;
  while (pL === idx(1) || pL === target) pL = (pL + 1) % N;
  st = await state();
  st.mode = 'practice'; st.used = [target]; st.results = { [target]: 'win' };
  st.practice = { p: pL, order: seededOrder(pL + 1), solved: [0, 1], mistakes: 3, guesses: [], done: 'play' };
  await craft(st, await stats());
  ok((await banners()).length === 2 && (await lives()).lost === 3, 'crafted practice board restores two solved groups and three lost lives');
  await pick([8, 9, 12, 13]);
  await submit();
  await page.waitForTimeout(100);
  res = await result();
  ok(res.open && res.title === 'Out of lives.' && res.kicker === `Practice #${pL + 1} · out of lives`, `practice loss opens the loss overlay (${res.kicker})`);
  ps = (await stats()).practice;
  ok(ps.played === 2 && ps.wins === 1 && ps.streak === 0 && ps.max === 1 && ps.dist.join() === '1,0,0,0,1', 'practice loss resets streak, keeps max and adds a loss bar');
  st = await state();
  ok(st.results[pL] === 'lose' && st.used.includes(pL), 'practice loss is recorded against its puzzle');
  await clickAction('View revealed board');
  bs = await banners();
  ok(bs.length === 4 && bs.filter((b) => b.revealed).length === 2, 'practice loss reveals the two remaining groups');
  await reload();
  res = await result();
  ok(res.open && res.kicker === `Practice #${pL + 1} · out of lives`, 'finished practice board reopens on its overlay after reload');
  await clickAction('View revealed board');
  ok((await stats()).practice.played === 2, 'reloading a finished practice board does not double-count');

  /* ============ K. streak maths across days + stats panel ============ */
  await setClock(0);
  const richStats = {
    daily: { played: 5, wins: 3, streak: 4, max: 4, dist: [1, 1, 1, 0, 2] },
    practice: { played: 2, wins: 1, streak: 0, max: 1, dist: [1, 0, 0, 0, 1] }
  };
  await craft({ v: 1, mode: 'daily', daily: { d: day(0), p: idx(0), order: exp0, solved: [], mistakes: 0, guesses: [], done: 'play' }, practice: null, used: [], results: {} }, richStats);
  ok((await page.locator('[data-streak]').textContent()).trim() === '4', 'HUD streak reads the stored daily streak (4)');
  for (const g of [3, 2, 1, 0]) { await solve(g); if (g) await clearSel(); }
  await page.waitForTimeout(120);
  res = await result();
  ok(res.open && res.title === 'Flawless.' && res.text === 'All four groups, no wrong sets.', 'flawless daily win');
  ds = (await stats()).daily;
  ok(ds.played === 6 && ds.wins === 4 && ds.streak === 5 && ds.max === 5 && ds.dist.join() === '2,1,1,0,2', 'daily win extends the streak to 5 and bumps played/wins/0-mistake bar');
  ok(res.stats.includes('Streak=5') && res.stats.includes('Win rate=67%'), 'overlay shows streak 5 and win rate 67% (4 of 6)');
  await clickAction('View board');
  // next day: lose with four distinct wrong sets
  await setClock(1);
  await reload();
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Daily #${no(1)}` && (await page.locator('[data-streak]').textContent()).trim() === '5', 'new day keeps the streak until the new daily is finished');
  const wrongSets = [[0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]];
  for (let i = 0; i < 4; i++) {
    await pick(wrongSets[i]);
    await submit();
    if (i < 3) {
      ok((await msg()) === 'Not quite.' && (await lives()).lost === i + 1, `wrong set ${i + 1} of 4 → Not quite, ${i + 1} lives lost`);
      await clearSel();
    }
  }
  await page.waitForTimeout(120);
  res = await result();
  ok(res.open && res.title === 'Out of lives.' && res.kicker === `Daily #${no(1)} · out of lives`, 'four distinct wrong sets end the daily');
  ds = (await stats()).daily;
  ok(ds.played === 7 && ds.wins === 4 && ds.streak === 0 && ds.max === 5 && ds.dist.join() === '2,1,1,0,3', 'daily loss resets streak to 0, keeps max 5, adds a third loss');
  ok(res.stats.includes('Streak=0') && res.stats.includes('Win rate=57%'), 'overlay after loss shows streak 0 and win rate 57% (4 of 7)');
  await clickAction('View revealed board');
  await page.locator('[data-stats]').click();
  await page.waitForTimeout(60);
  const statCells = async () => page.locator('.conn-stats__cell').evaluateAll((els) => Object.fromEntries(els.map((e) => [e.querySelector('dt').textContent.trim(), e.querySelector('dd').textContent.trim()])));
  const statBars = async () => page.locator('.conn-bars__row').evaluateAll((els) => els.map((e) => e.querySelector('.conn-bars__n').textContent.trim() + ':' + e.querySelector('.conn-bars__c').textContent.trim()));
  let cellsObj = await statCells();
  ok(cellsObj.Played === '7' && cellsObj.Wins === '4' && cellsObj['Win %'] === '57%' && cellsObj.Streak === '0' && cellsObj['Max streak'] === '5' && cellsObj.Losses === '3', `stats panel (Daily) shows ${JSON.stringify(cellsObj)}`);
  ok((await statBars()).join(' ') === '0:2 1:1 2:1 3:0 Lost (4):3', `mistake distribution bars match daily stats (${(await statBars()).join(' ')})`);
  const barW = await page.locator('.conn-bars__fill').evaluateAll((els) => els.map((e) => e.style.width));
  ok(barW[0] === '67%' && barW[3] === '0%' && barW[4] === '100%', `bars are scaled to the largest bucket (${barW.join(', ')})`);
  await shot('stats');
  await page.locator('[data-stats-tab="practice"]').click();
  await page.waitForTimeout(50);
  cellsObj = await statCells();
  ok(cellsObj.Played === '2' && cellsObj.Wins === '1' && cellsObj['Win %'] === '50%' && cellsObj['Max streak'] === '1' && cellsObj.Losses === '1', 'Practice tab shows its own totals');
  ok((await statBars()).join(' ') === '0:1 1:0 2:0 3:0 Lost (4):1', 'Practice tab shows its own mistake bars');
  await page.locator('[data-modal-close]').click();
  await page.waitForTimeout(40);
  ok((await page.locator('.conn-panel').count()) === 0 && await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-stats')), 'Close returns focus to the Stats button');

  /* ============ L. mobile 390 × 844: fit while playing, overlay, stats, archive ============ */
  await page.setViewportSize({ width: 390, height: 844 });
  await setClock(2);
  await reload();
  ok((await page.locator('[data-puzzle]').textContent()).trim() === `Daily #${no(2)}` && (await banners()).length === 0, 'fresh daily on mobile');
  m = await fit();
  ok(m.overflow <= 0 && m.rootOverflow <= 0, `no horizontal overflow at 390×844 (page ${m.overflow}, root ${m.rootOverflow})`);
  ok(m.bottom <= m.vh, `whole game above the fold at 390×844 (${m.top}–${m.bottom} in 0–${m.vh})`);
  ok(m.tile.width >= 60 && m.tile.height >= 58, `mobile tiles are ${m.tile.width}×${m.tile.height}px`);
  ok(m.hud.height <= 46 && m.ctrls.bottom <= m.vh, `mobile HUD is compact (${m.hud.height}px) and controls stay on screen (bottom ${m.ctrls.bottom})`);
  await shot('mobile-initial');
  // two solved, one-away mistake, third solved → stress the fold with three banners
  await solve(0); await clearSel();
  await solve(1); await clearSel();
  await pick([8, 12, 13, 14]);
  await submit();
  ok((await msg()) === 'One away…' && (await lives()).lost === 1, 'mobile tap flow: One away costs one life');
  await clearSel();
  await solve(2);
  ok((await banners()).length === 3, 'three banners on mobile');
  m = await fit();
  ok(m.bottom <= m.vh && m.overflow <= 0, `three solved banners + grid + controls fit above the fold at 390×844 (bottom ${m.bottom} / ${m.vh})`);
  ok(m.tile.height >= 58, `tiles keep their size with three banners (${m.tile.height}px)`);
  await shot('mobile-three-solved');
  await clearSel();
  await solve(3);
  await page.waitForTimeout(120);
  res = await result();
  ok(res.open && res.title === 'Sharp solve.' && res.kicker === `Daily #${no(2)} · solved`, 'win with one mistake shows "Sharp solve." on mobile');
  let mm = await measure();
  ok(mm.res && mm.res.left >= 0 && mm.res.right <= mm.vw && mm.res.top >= 0 && mm.res.bottom <= mm.vh, `mobile result panel fits the viewport (${JSON.stringify(mm.res)})`);
  ok(mm.res && mm.mount && mm.res.top >= mm.mount.top - 1 && mm.res.bottom <= mm.mount.bottom + 1, 'mobile result panel sits inside the stage overlay mount');
  ok(mm.overflow <= 0, 'no horizontal overflow with the mobile win overlay open');
  await shot('mobile-win');
  await clickAction('View board');
  m = await fit();
  ok(m.bottom <= m.vh, `finished board with four banners fits above the fold on mobile (bottom ${m.bottom} / ${m.vh})`);
  await page.locator('[data-stats]').click();
  await page.waitForTimeout(60);
  mm = await measure();
  ok(mm.panel && mm.panel.top >= 0 && mm.panel.bottom <= mm.vh && mm.panel.left >= 0 && mm.panel.right <= mm.vw, `mobile stats panel fits the viewport (${JSON.stringify(mm.panel)})`);
  await shot('mobile-stats');
  await page.locator('[data-modal-close]').click();
  await page.waitForTimeout(40);
  await page.locator('[data-archive]').click();
  await page.waitForTimeout(60);
  mm = await measure();
  ok(mm.panel && mm.panel.top >= 0 && mm.panel.bottom <= mm.vh && mm.panel.left >= 0 && mm.panel.right <= mm.vw, `mobile archive panel fits the viewport (${JSON.stringify(mm.panel)})`);
  ok(await page.locator('.conn-arch__btn').count() === N && (await page.locator('.conn-arch__btn').first().boundingBox()).height >= 40, 'mobile archive buttons are full-size targets');
  await shot('mobile-archive');
  await page.locator('[data-modal-close]').click();
  await page.waitForTimeout(40);
  ok((await page.locator('.conn-panel').count()) === 0, 'archive closes on mobile');

  /* ============ M. dark theme (desktop + mobile), pigments and fit ============ */
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(200);
  await setClock(3);
  await reload();
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active');
  m = await fit();
  ok(m.bottom <= m.vh && m.overflow <= 0, `dark daily fits above the fold at 1280×800 (bottom ${m.bottom} / ${m.vh})`);
  await shot('dark-initial');
  await solve(0); await clearSel();
  await pick([4, 5, 6, 12]);
  await submit();
  ok((await msg()) === 'One away…' && (await banners()).length === 1, 'dark board: one banner + one-away selection visible');
  bs = await banners();
  ok(bs[0].bg === 'rgb(217, 168, 60)' && bs[0].fg === 'rgb(21, 16, 4)', `dark theme switches the yellow banner to the dark pigment (${bs[0].bg} / ${bs[0].fg})`);
  const darkSel = await page.locator('.conn-word[aria-pressed="true"]').first().evaluate((e) => getComputedStyle(e).borderColor);
  const lightSel = await page.locator('.conn-word[aria-pressed="false"]').first().evaluate((e) => getComputedStyle(e).borderColor);
  ok(darkSel !== lightSel, 'dark theme keeps a distinct selected outline');
  m = await fit();
  ok(m.bottom <= m.vh, `dark board with banner + selection fits above the fold (bottom ${m.bottom} / ${m.vh})`);
  await shot('dark-mid');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  m = await fit();
  ok(m.bottom <= m.vh && m.overflow <= 0, `dark mobile board fits above the fold (bottom ${m.bottom} / ${m.vh})`);
  await shot('dark-mobile');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');

  /* ============ N. reduced motion + load failure/retry ============ */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setClock(4);
  await reload();
  await clearSel();
  await pick(wids(0));
  await submit();
  await page.waitForTimeout(60);
  bs = await banners();
  ok(bs.length === 1 && bs[0].tier === 'yellow' && (await state()).daily.solved.join() === '0', 'reduced motion: selecting and solving still work instantly');
  ok((await page.locator('.conn-word.is-shake').count()) === 0, 'reduced motion leaves no shake animation class behind');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => sessionStorage.setItem('conn-fail-fetch', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.conn-notice');
  ok((await page.locator('.conn-notice').isVisible()) && (await page.locator('.conn-notice').innerText()).includes('Try again'), 'a failed puzzle-bank fetch shows a notice with Try again');
  ok((await page.locator('[data-game="connections"]').getAttribute('data-ready')) === '0' && (await page.locator('.conn-word').count()) === 0, 'failed load keeps the board empty and marked not ready');
  await page.evaluate(() => sessionStorage.removeItem('conn-fail-fetch'));
  await page.locator('.conn-notice button').click();
  await ready();
  ok((await page.locator('.conn-word').count()) === 16 && (await banners()).length === 1, 'Try again reloads the bank and restores saved progress');
  ok((await page.locator('.conn-notice').count()) === 0, 'retry clears the error notice');

  /* ============ O. data attributes for integrators ============ */
  ok(await page.locator('[data-game="connections"]').getAttribute('data-mode') === 'daily' && await page.locator('[data-game="connections"]').getAttribute('data-done') === '0', 'root exposes data-mode and data-done while playing');
}
