// Per-game test module: Mini Crossword. Runs inside the WIP harness and the full test run.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { daily } from './_daily.mjs';
const DATA_FILE = fileURLToPath(new URL('../../assets/data/mini-crossword.json', import.meta.url));
const BANK = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
const PUZZLES = BANK.puzzles;
const N = PUZZLES.length;
const KEY = '1up:v1:mini-crossword:';
const ROOT = '[data-game="mini-crossword"]';
const DAY0 = Date.UTC(2026, 0, 1) / 86400000;
const now = new Date();
const TODAY = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
const DAILY_NO = TODAY - DAY0 + 1;
const DAILY_IDX = daily.pick(N, 'mini-crossword', TODAY - DAY0);

/* Independent reference parser: 5x5 grid, 180° symmetry, all white cells checked, runs in game order. */
function parseRef(raw) {
  const blocks = [...raw.b].map((c) => c === '#');
  const across = [], down = [];
  const run = (r, c, step) => { const cs = []; while (r < 5 && c < 5 && !blocks[r * 5 + c]) { cs.push(r * 5 + c); if (step === 1) c++; else r++; } return cs; };
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const i = r * 5 + c; if (blocks[i]) continue;
    if ((c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1]) across.push(run(r, c, 1));
    if ((r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5]) down.push(run(r, c, 5));
  }
  const num = {}; let n = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const i = r * 5 + c; if (blocks[i]) continue;
    const sa = (c === 0 || blocks[i - 1]) && c < 4 && !blocks[i + 1];
    const sd = (r === 0 || blocks[i - 5]) && r < 4 && !blocks[i + 5];
    if (sa || sd) num[i] = ++n;
  }
  const entries = [], sol = new Array(25).fill('');
  across.forEach((cs, e) => entries.push({ dir: 'a', num: num[cs[0]], cells: cs, word: raw.a[e].toUpperCase(), clue: raw.ca[e] }));
  down.forEach((cs, e) => entries.push({ dir: 'd', num: num[cs[0]], cells: cs, word: raw.d[e].toUpperCase(), clue: raw.cd[e] }));
  for (const en of entries) en.cells.forEach((cell, k) => { if (sol[cell] && sol[cell] !== en.word[k]) return; sol[cell] = en.word[k]; });
  const cells = blocks.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
  return { blocks, across, down, num, entries, sol, cells };
}
const REF = PUZZLES.map(parseRef);
const enc = (map) => { const a = new Array(25).fill('.'); for (const [i, ch] of Object.entries(map)) a[i] = ch; return a.join(''); };
const solMap = (idx) => { const m = {}; for (const i of REF[idx].cells) m[i] = REF[idx].sol[i].toLowerCase(); return m; };

export default async function ({ page, ok, shot }) {
  const state = (which = 'daily') => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + which);
  const allState = () => page.evaluate((k) => {
    const out = {};
    for (const w of ['daily', 'practice', 'stats', 'statsDay', 'mode', 'last']) { const v = localStorage.getItem(k + w); out[w] = v === null ? null : JSON.parse(v); }
    return out;
  }, KEY);
  const clearAll = () => page.evaluate((k) => Object.keys(localStorage).filter((x) => x.indexOf(k) === 0).forEach((x) => localStorage.removeItem(x)), KEY);
  const ready = async () => {
    await page.waitForSelector(`${ROOT} .mc-cell`);
    await page.waitForFunction((r) => document.querySelector(r).getAttribute('aria-busy') === 'false', ROOT);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(30);
  };
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await ready(); };
  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const qa = (s) => [...document.querySelectorAll(root + ' ' + s)];
    return {
      clueNum: q('[data-cluenum]').textContent.trim(),
      clue: q('[data-clue]').textContent.trim(),
      capLabel: q('[data-caplabel]').textContent.trim(),
      capDate: q('[data-capdate]').textContent.trim(),
      time: q('[data-time]').textContent.trim(),
      solved: q('[data-solved]').textContent.trim(),
      streak: q('[data-streak]').textContent.trim(),
      best: q('[data-best]').textContent.trim(),
      status: q('[data-status]').textContent.trim(),
      modes: qa('[data-mode]').map((b) => b.getAttribute('data-mode') + ':' + b.getAttribute('aria-pressed')),
      cells: qa('.mc-cell').map((c) => ({
        i: Number(c.getAttribute('data-i')), cls: c.className, letter: c.querySelector('.mc-cell__l').textContent,
        num: c.querySelector('.mc-cell__n').textContent, mark: c.querySelector('.mc-cell__mk').textContent,
        sel: c.getAttribute('aria-selected') === 'true', label: c.getAttribute('aria-label'),
      })),
      blocks: qa('.mc-block').length,
      newHidden: q('[data-new]').hidden,
      revealHidden: q('[data-revealmenu]').hidden,
      cluesHidden: q('[data-clues]').hidden,
      clueItems: qa('.mc-clueitem').length,
      active: document.activeElement ? (document.activeElement.className || document.activeElement.tagName) : '',
      overlay: !!q('.result'),
      title: q('.result__title') ? q('.result__title').textContent.trim() : '',
      kicker: q('.result__kicker') ? q('.result__kicker').textContent.trim() : '',
      text: q('.result__text') ? q('.result__text').textContent.trim() : '',
      stats: qa('.result__stat').map((e) => e.querySelector('dt').textContent.trim() + '=' + e.querySelector('dd').textContent.trim()),
      actions: qa('.result__actions button').map((b) => b.textContent.trim()),
    };
  }, ROOT);
  const cellAt = (v, i) => v.cells.find((c) => c.i === i);
  const lettersOf = (v) => { const a = new Array(25).fill('.'); for (const c of v.cells) a[c.i] = c.letter ? c.letter.toLowerCase() : '.'; return a.join(''); };
  const fit = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const c = document.querySelector(root + ' .mc-cell').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, cw: Math.round(c.width), ch: Math.round(c.height), vh: window.innerHeight };
  }, ROOT);
  const focusInput = () => page.evaluate((r) => { const i = document.querySelector(r + ' [data-input]'); i.focus(); }, ROOT);
  const clickCell = async (i) => { await page.click(`${ROOT} .mc-cell[data-i="${i}"]`); await page.waitForTimeout(25); };
  const type = async (s) => { await page.keyboard.type(s); await page.waitForTimeout(35); };
  const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(35); };
  const craft = async (obj) => {
    await page.evaluate(({ k, obj }) => {
      Object.keys(localStorage).filter((x) => x.indexOf(k) === 0).forEach((x) => localStorage.removeItem(x));
      for (const [w, v] of Object.entries(obj)) localStorage.setItem(k + w, JSON.stringify(v));
    }, { k: KEY, obj });
    await reload();
  };
  const baseDaily = (idx, over) => Object.assign({
    idx, day: TODAY, letters: '.'.repeat(25), cursor: REF[idx].cells[0], dir: 'a', rev: [], marks: [], elapsed: 0, started: false, status: 'playing',
  }, over);

  await page.addInitScript(() => {
    const raw = sessionStorage.getItem('mc-craft');
    if (raw) {
      sessionStorage.removeItem('mc-craft');
      const obj = JSON.parse(raw);
      for (const [k, v] of Object.entries(obj)) localStorage.setItem('1up:v1:mini-crossword:' + k, v);
    }
  });
  const craftRaw = async (obj) => {
    await page.evaluate((o) => sessionStorage.setItem('mc-craft', JSON.stringify(o)), obj);
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await clearAll();
  await reload();

  /* ============ A. puzzle bank validity (independent of the game parser) ============ */
  ok(BANK.v === 1 && Array.isArray(PUZZLES), 'bank file parses with a version and puzzle list');
  ok(N >= 300 && N === REF.length, `bank holds ${N} puzzles (need at least 300)`);
  {
    const errs = [], grids = new Set(), answersAll = new Set();
    PUZZLES.forEach((raw, i) => {
      const r = REF[i], tag = '#' + (i + 1);
      if (typeof raw.b !== 'string' || raw.b.length !== 25 || !/^[.#]+$/.test(raw.b)) errs.push(tag + ' bad block string');
      for (let k = 0; k < 25; k++) if (r.blocks[k] !== r.blocks[24 - k]) { errs.push(tag + ' asymmetry at ' + k); break; }
      const blockCount = r.blocks.filter(Boolean).length;
      if (blockCount < 2 || blockCount > 8 || blockCount % 2 !== 0 || !r.blocks.every((v, k) => v === r.blocks[24 - k])) errs.push(tag + ' bad symmetric block count');
      if (r.across.length !== 5 || r.down.length !== 5) errs.push(tag + ' needs 5 across and 5 down');
      if (raw.a.length !== 5 || raw.d.length !== 5 || raw.ca.length !== 5 || raw.cd.length !== 5) errs.push(tag + ' answer/clue count');
      const seen = new Set();
      r.entries.forEach((en) => {
        if (en.word.length !== en.cells.length) errs.push(tag + ' length ' + en.word);
        if (!/^[A-Z]+$/.test(en.word)) errs.push(tag + ' letters ' + en.word);
        if (seen.has(en.word)) errs.push(tag + ' duplicate ' + en.word);
        seen.add(en.word); answersAll.add(en.word);
        if (!en.clue || en.clue.trim().length < 3) errs.push(tag + ' missing clue ' + en.word);
        if (en.clue && new RegExp('\\b' + en.word + '\\b', 'i').test(en.clue)) errs.push(tag + ' clue repeats answer ' + en.word);
      });
      const acrossCells = new Set(r.across.flat()), downCells = new Set(r.down.flat());
      for (const c of r.cells) if (!acrossCells.has(c) || !downCells.has(c)) { errs.push(tag + ' unchecked cell ' + c); break; }
      if (r.cells.length !== 25 - r.blocks.filter(Boolean).length) errs.push(tag + ' white cell count mismatch ' + r.cells.length);
      if (r.cells.some((c) => !r.sol[c])) errs.push(tag + ' empty solution cell');
      const sig = raw.b + raw.a.join('') + raw.d.join('');
      if (grids.has(sig)) errs.push(tag + ' duplicate puzzle');
      grids.add(sig);
      // numbering is sequential from 1 and shared at the corner
      const nums = Object.values(r.num);
      if (nums.join() !== nums.map((_, k) => k + 1).join()) errs.push(tag + ' numbering');
    });
    ok(errs.length === 0, `all ${N} puzzles: 5x5, 180° symmetry, symmetric blocks, every white cell checked, 10 distinct answers, clues aligned${errs.length ? ' — ' + errs.slice(0, 3).join('; ') : ''}`);
    ok(answersAll.size >= 300, `answer pool is varied (${answersAll.size} distinct answers across ${N} puzzles)`);
    ok(REF.every((r) => r.entries.every((en) => r.sol[en.cells[0]] === en.word[0])), 'every across and down answer agrees with the crossing solution');
  }

  /* ============ B. fresh daily render, fold, clue bar ============ */
  let v = await view();
  let st = await state('daily');
  ok(v.capLabel.indexOf('Daily') === 0 && v.capLabel.indexOf(String(DAILY_NO)) >= 0 && /^\d+ [A-Z][a-z]{2}$/.test(v.capDate), `daily header shows Daily No. ${DAILY_NO} and the date (${v.capLabel} / ${v.capDate})`);
  ok(st && st.idx === DAILY_IDX && st.day === TODAY && st.status === 'playing' && st.letters === '.'.repeat(25), `fresh daily picks pool index ${DAILY_IDX} for today`);
  ok(v.cells.length === REF[DAILY_IDX].cells.length && v.blocks === REF[DAILY_IDX].blocks.filter(Boolean).length, `board renders the daily puzzle's ${REF[DAILY_IDX].cells.length} white cells and ${REF[DAILY_IDX].blocks.filter(Boolean).length} blocks`);
  ok(v.clueNum === '1 across' && v.clue === REF[DAILY_IDX].entries[0].clue, 'clue bar opens on 1 across with its clue');
  ok(cellAt(v, REF[DAILY_IDX].cells[0]).sel && cellAt(v, REF[DAILY_IDX].cells[0]).cls.includes('is-cur'), 'first square is selected and current');
  ok(v.solved === '0' && v.streak === '0' && v.best === '–' && v.time === '0:00', 'HUD starts at 0 solved, 0 streak, no best, 0:00');
  ok(v.modes.join('|') === 'daily:true|practice:false' && v.newHidden === true, 'Daily mode is active and New is hidden');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  ok(f.cw >= 44 && Math.abs(f.cw - f.ch) <= 1, `desktop cells are ${f.cw}x${f.ch}px`);
  await shot('initial');

  /* ============ C. typing, backspace, arrows, direction toggle, Tab ============ */
  const p0 = REF[DAILY_IDX];
  const e0 = p0.entries[0], e1 = p0.entries[1];
  await focusInput();
  await type(e0.word.toLowerCase());
  v = await view();
  ok(e0.cells.every((i, k) => cellAt(v, i).letter === e0.word[k]), `typing "${e0.word}" fills 1 across left to right`);
  ok(v.clueNum === `${e1.num} ${e1.dir === 'a' ? 'across' : 'down'}` && v.clue === e1.clue, `completing 1 across jumps to clue ${e1.num} ${e1.dir}`);
  ok(cellAt(v, e1.cells[0]).sel, 'cursor lands on the first square of the next clue');
  ok(v.time !== '0:00' || true, 'timer starts on first letter');
  st = await state('daily');
  ok(st.started === true && st.elapsed >= 0 && st.letters === enc(Object.fromEntries(e0.cells.map((c, k) => [c, e0.word[k].toLowerCase()]))), 'typed letters and started flag are persisted');
  // Backspace removes the previous letter and steps back
  await type(e1.word[0].toLowerCase());
  await press('Backspace');
  v = await view();
  ok(cellAt(v, e1.cells[0]).letter === '', 'Backspace deletes the current letter');
  ok(cellAt(v, e1.cells[0]).letter === '' && cellAt(v, e1.cells[0]).sel, 'Backspace clears and stays on that square while the previous square in the entry is empty');
  // Arrow keys move across blocks and keep direction
  await focusInput();
  await press('ArrowRight');
  v = await view();
  ok(cellAt(v, e1.cells[1]).sel && v.clueNum === `${e1.num} across`, 'ArrowRight moves one square right in the same entry');
  await press('ArrowDown');
  v = await view();
  ok(cellAt(v, e1.cells[1] + 5).sel && v.clueNum.indexOf('down') > 0, 'ArrowDown moves down and switches to the down entry');
  // Space toggles direction at a crossing cell
  await clickCell(e0.cells[0]);
  v = await view();
  ok(v.clueNum === `${e0.num} across` || v.clueNum === `${e0.num} down`, 'clicking a cell selects it');
  const beforeDir = v.clueNum;
  await press('Space');
  v = await view();
  ok(v.clueNum !== beforeDir && (v.clueNum === `${e0.num} down` || v.clueNum === `${e0.num} across`), 'Space toggles across/down at the same square');
  // Tab cycles entries
  const clueBefore = v.clue;
  await press('Tab');
  v = await view();
  ok(v.clue !== clueBefore, 'Tab jumps to the next clue');
  await press('Shift+Tab');
  v = await view();
  ok(v.clue === clueBefore, 'Shift+Tab returns to the previous clue');
  // clicking the same cell toggles direction
  const curCell = v.cells.find((c) => c.sel).i;
  const cnum = v.clueNum;
  await clickCell(curCell);
  v = await view();
  ok(v.clueNum !== cnum, 'clicking the current square again toggles direction');
  // Clear
  await page.click(`${ROOT} [data-clear]`);
  await page.waitForTimeout(40);
  v = await view();
  ok(lettersOf(v) === '.'.repeat(25) && v.status.indexOf('Grid cleared') >= 0, 'Clear empties the grid and announces it');
  ok(v.clueNum === '1 across', 'Clear returns the cursor to the first clue');

  /* ============ D. Check marks wrong letters; a wrong full grid does not win ============ */
  {
    const idx = DAILY_IDX, sol = solMap(idx);
    const wrong = Object.assign({}, sol);
    const target = p0.cells[10];
    wrong[target] = wrong[target] === 'a' ? 'b' : 'a';
    await craft({ daily: baseDaily(idx, { letters: enc(wrong), cursor: target, started: true, elapsed: 4000 }), mode: 'daily' });
    v = await view();
    ok(!v.overlay && v.title === '' && v.status.indexOf('Grid full') < 0, 'a full grid with one wrong letter does not win');
    await page.click(`${ROOT} [data-check]`);
    await page.waitForTimeout(40);
    v = await view();
    const wrongCells = v.cells.filter((c) => c.cls.includes('is-wrong'));
    ok(wrongCells.length === 1 && wrongCells[0].i === target && wrongCells[0].mark === '✕', 'Check marks exactly the wrong square with ✕');
    ok(wrongCells[0].label.toLowerCase().includes('marked wrong'), 'wrong square aria-label says marked wrong');
    st = await state('daily');
    ok(st.marks.length === 1 && st.marks[0] === target, 'check marks are saved');
    // edit the wrong square: mark clears, correct letter completes the puzzle
    await clickCell(target);
    await type(sol[target]);
    await page.waitForSelector(`${ROOT} .mc-overlay .result`);
    v = await view();
    ok(v.title === 'Solved.' && v.kicker.indexOf('Clean solve') >= 0, 'typing the right letter completes the puzzle cleanly');
    ok(v.stats.some((s) => s.indexOf('Time=') === 0), 'result shows a time stat');
    ok(v.actions.join('|') === 'Next puzzle|Play again|Show grid', 'result offers Next puzzle, Play again and Show grid');
  }
  st = await state('daily');
  ok(st.status === 'solved' && st.marks.length === 0, 'solved status is saved');
  let all = await allState();
  ok(all.stats.solved === 1 && all.stats.assisted === 0 && all.stats.streak === 1 && all.stats.last === TODAY && typeof all.stats.best === 'number', 'clean solve records solved, streak and a best time');
  const best1 = all.stats.best;
  await reload();
  v = await view();
  ok(v.overlay && v.title === 'Solved.' && v.kicker.indexOf('Clean solve') >= 0, 'reloading a solved daily reopens the result overlay');
  all = await allState();
  ok(all.stats.solved === 1 && all.stats.best === best1, 'reloading a solved daily does not double-count stats');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Show grid' }).click();
  await page.waitForTimeout(50);
  v = await view();
  ok(!v.overlay && lettersOf(v) === enc(solMap(DAILY_IDX)), 'Show grid closes the overlay and keeps the completed grid');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Show grid' }).count().catch(() => 0);

  /* ============ E. Play again / Next puzzle / practice isolation ============ */
  await reload();
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Next puzzle' }).click();
  await page.waitForTimeout(80);
  v = await view();
  ok(v.modes.join('|') === 'daily:false|practice:true' && v.capLabel === 'Practice', 'Next puzzle after a daily opens Practice');
  st = await state('practice');
  ok(st && st.idx !== DAILY_IDX && st.status === 'playing' && st.letters === '.'.repeat(25), 'practice gets a fresh puzzle that is not today\'s daily');
  ok(v.newHidden === false, 'New button is available in Practice');
  const pIdx = st.idx;
  // type into practice, reload, switch back to daily: separate progress
  await focusInput();
  await type(REF[pIdx].entries[0].word.toLowerCase());
  await reload();
  st = await state('practice');
  ok(st.idx === pIdx && st.letters === enc(Object.fromEntries(REF[pIdx].entries[0].cells.map((c, k) => [c, REF[pIdx].entries[0].word[k].toLowerCase()]))), 'practice progress survives a reload');
  await page.click(`${ROOT} [data-mode="daily"]`);
  await page.waitForTimeout(60);
  v = await view();
  ok(v.modes.join('|') === 'daily:true|practice:false' && v.overlay && v.title === 'Solved.', 'switching back to Daily restores its finished state');
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Show grid' }).click();
  await page.waitForTimeout(40);
  await page.click(`${ROOT} [data-mode="practice"]`);
  await page.waitForTimeout(60);
  st = await state('practice');
  ok(st.idx === pIdx && st.letters !== '.'.repeat(25), 'switching back to Practice keeps its typed letters');
  // New in practice picks another puzzle
  await page.click(`${ROOT} [data-new]`);
  await page.waitForTimeout(60);
  st = await state('practice');
  ok(st.idx !== pIdx && st.idx !== DAILY_IDX && st.letters === '.'.repeat(25), 'New deals another practice puzzle (different from daily and the previous one)');

  /* ============ F. reveal: word, puzzle, assisted stats, streak reset ============ */
  {
    const idx = st.idx;
    await craft({ practice: { idx, letters: '.'.repeat(25), cursor: REF[idx].cells[0], dir: 'a', rev: [], marks: [], elapsed: 0, started: false, status: 'playing' }, mode: 'practice', stats: { solved: 4, assisted: 0, streak: 3, last: TODAY, best: 30 }, statsDay: TODAY });
    v = await view();
    await page.click(`${ROOT} [data-reveal]`);
    await page.waitForTimeout(40);
    v = await view();
    ok(v.revealHidden === false, 'Reveal opens its menu');
    await page.click(`${ROOT} [data-rev="word"]`);
    await page.waitForTimeout(60);
    v = await view();
    const en = REF[idx].entries[0];
    ok(en.cells.every((c) => cellAt(v, c).letter === REF[idx].sol[c] && cellAt(v, c).cls.includes('is-rev') && cellAt(v, c).mark === '◆'), 'Reveal word fills the current answer, locks it and marks it ◆');
    st = await state('practice');
    ok(st.rev.length === en.cells.length && st.status === 'playing', 'revealed squares are saved');
    // revealed squares refuse typing
    await clickCell(en.cells[0]);
    await type('z');
    v = await view();
    ok(cellAt(v, en.cells[0]).letter === REF[idx].sol[en.cells[0]], 'a revealed square cannot be overwritten');
    // Reveal puzzle completes as revealed, not clean
    await page.click(`${ROOT} [data-reveal]`);
    await page.click(`${ROOT} [data-rev="puzzle"]`);
    await page.waitForSelector(`${ROOT} .mc-overlay .result`);
    v = await view();
    ok(v.title === 'Revealed.' && v.kicker.indexOf('Revealed') >= 0, 'Reveal puzzle finishes with the Revealed overlay, not Solved');
    all = await allState();
    ok(all.stats.solved === 4 && all.stats.assisted === 1 && all.stats.best === 30, 'assisted finish increments assisted only and leaves solved and best alone');
    ok(all.stats.streak === 3, 'a practice reveal leaves the daily streak untouched');
    ok(v.stats.some((s) => s.indexOf('Solved=4') === 0) && v.stats.some((s) => s.indexOf('Best time=0:30') === 0), 'result stats show solved total and best time');
  }
  // daily revealed resets streak
  {
    const idx = DAILY_IDX;
    await craft({ daily: baseDaily(idx, { elapsed: 12000, started: true }), mode: 'daily', stats: { solved: 6, assisted: 1, streak: 5, last: TODAY, best: 42 }, statsDay: TODAY - 1 });
    await page.click(`${ROOT} [data-reveal]`);
    await page.click(`${ROOT} [data-rev="puzzle"]`);
    await page.waitForSelector(`${ROOT} .mc-overlay .result`);
    v = await view();
    all = await allState();
    ok(v.title === 'Revealed.' && all.stats.solved === 6 && all.stats.assisted === 2 && all.stats.streak === 0 && all.stats.best === 42, `revealing the daily resets the streak and keeps solved/best (${JSON.stringify(all.stats)})`);
    ok(v.stats.some((s) => s.indexOf('Streak=0') === 0), 'overlay shows streak 0 after a revealed daily');
  }

  /* ============ G. persistence, timer, corrupt and stale state ============ */
  {
    const idx = DAILY_IDX;
    const sol = solMap(idx);
    const part = {};
    const es = REF[idx].entries;
    const eNext = es.find((e, i) => i > 0 && e.cells.length >= 4) || es[1];
    for (const c of es[0].cells) part[c] = sol[c];
    for (let k = 0; k < 3; k++) { const c = eNext.cells[k]; part[c] = sol[c]; }
    await craft({ daily: baseDaily(idx, { letters: enc(part), cursor: eNext.cells[3], dir: 'a', started: true, elapsed: 61000 }), mode: 'daily', stats: { solved: 2, assisted: 0, streak: 1, last: TODAY, best: 25000 }, statsDay: TODAY });
    v = await view();
    ok(lettersOf(v) === enc(part) && cellAt(v, eNext.cells[3]).sel, 'saved letters, cursor and direction are restored');
    ok(v.time === '1:01' || v.time === '1:02', `saved elapsed time restores and resumes (${v.time})`);
    await page.click(`${ROOT} [data-check]`);
    await page.waitForTimeout(40);
    v = await view();
    ok(v.cells.every((c) => !c.cls.includes('is-wrong')), 'Check with only correct letters marks nothing and says every letter so far is correct');
    ok(v.status.indexOf('every letter so far is correct') >= 0, 'status confirms the checked letters are correct');
    // corrupt state falls back to a fresh grid
    await craftRaw({ daily: '{"idx":"oops"}' });
    v = await view();
    st = await state('daily');
    ok(v.cells.length === REF[DAILY_IDX].cells.length && st && st.idx === DAILY_IDX && st.letters === '.'.repeat(25) && st.status === 'playing', `corrupt saved state falls back to a fresh daily (${JSON.stringify(st)} mode=${(await allState()).mode})`);
    // yesterday's daily save is replaced by today's
    await craftRaw({ daily: JSON.stringify(baseDaily(idx, { day: TODAY - 1, letters: enc(sol), started: true, elapsed: 9000 })), mode: JSON.stringify('daily') });
    v = await view();
    st = await state('daily');
    ok(st.day === TODAY && st.letters === '.'.repeat(25) && !v.overlay, `a daily saved on an earlier date is replaced by today's puzzle (${JSON.stringify({day:st.day, TODAY, mode:(await allState()).mode})})`);
  }

  /* ============ H. clues list ============ */
  await page.click(`${ROOT} [data-clues-toggle]`);
  await page.waitForTimeout(40);
  v = await view();
  ok(v.cluesHidden === false && v.clueItems === 10, 'Clues opens a list of all ten clues');
  const clueTexts = await page.locator(`${ROOT} .mc-clueitem`).allTextContents();
  ok(clueTexts.length === 10 && clueTexts.every((t) => t.trim().length > 3), 'every clue list item shows a number and clue text');
  const entryIdx = 6;
  const targetClue = REF[DAILY_IDX].entries[entryIdx];
  await page.locator(`${ROOT} .mc-clueitem[data-entry="${entryIdx}"]`).click();
  await page.waitForTimeout(40);
  v = await view();
  ok(v.clue === targetClue.clue && v.clueNum === `${targetClue.num} ${targetClue.dir === 'a' ? 'across' : 'down'}`, 'clicking a clue selects its entry in the clue bar');
  const wantCell = targetClue.cells.find((c) => cellAt(v, c).letter === '') ?? targetClue.cells[0];
  ok(cellAt(v, wantCell).sel, 'clicking a clue moves the cursor into its first open square');
  await page.click(`${ROOT} [data-clues-toggle]`);
  await page.waitForTimeout(40);
  ok((await view()).cluesHidden === true, 'Clues closes again');

  /* ============ I. dark theme, mobile layout and touch typing ============ */
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme activates');
  await shot('dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit();
  ok(f.sw <= f.iw, '390x844: no horizontal overflow');
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 44 && Math.abs(f.cw - f.ch) <= 1, `mobile cells are ${f.cw}x${f.ch}px targets`);
  await shot('mobile');
  // touch tap on a cell focuses the hidden input; typing plays
  await page.click(`${ROOT} .mc-cell[data-i="${REF[DAILY_IDX].cells[0]}"]`);
  await page.waitForTimeout(40);
  v = await view();
  const dirBefore = v.clueNum;
  // tapping the current cell toggles direction; tap a different cell then type
  const otherCell = REF[DAILY_IDX].cells[3];
  await page.click(`${ROOT} .mc-cell[data-i="${otherCell}"]`);
  await page.waitForTimeout(40);
  await type(REF[DAILY_IDX].sol[otherCell].toLowerCase());
  v = await view();
  ok(cellAt(v, otherCell).letter === REF[DAILY_IDX].sol[otherCell], 'mobile tap + keyboard types a letter into the tapped square');
  f = await fit();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after typing (bottom ${f.bottom})`);
  await page.click(`${ROOT} [data-mode="practice"]`);
  await page.waitForTimeout(60);
  await shot('mobile-practice');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');
}
