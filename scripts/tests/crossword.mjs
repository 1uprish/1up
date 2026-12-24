// Per-game test module: Crossword. Runs inside the WIP harness and the full test run.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { daily } from './_daily.mjs';
const DATA_FILE = fileURLToPath(new URL('../../assets/data/crossword.json', import.meta.url));
const BANK = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
const PUZZLES = BANK.puzzles;
const N = PUZZLES.length;
const SZ = 11, CELLS = SZ * SZ;
const KEY = '1up:v1:crossword:';
const ROOT = '[data-game="crossword"]';
const DAY0 = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
const now = new Date();
const TODAY = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
const DAILY_NO = TODAY - DAY0 + 1;
const DAILY_IDX = daily.pick(N, 'crossword', TODAY - DAY0);

function parseRef(raw) {
  const blocks = [...raw.b].map((c) => c === '#');
  const across = [], down = [];
  for (let r = 0; r < SZ; r++) { let c = 0; while (c < SZ) { if (blocks[r * SZ + c]) { c++; continue; } const cs = []; while (c < SZ && !blocks[r * SZ + c]) { cs.push(r * SZ + c); c++; } across.push(cs); } }
  for (let r = 0; r < SZ; r++) for (let c = 0; c < SZ; c++) {
    const i = r * SZ + c; if (blocks[i]) continue;
    if ((r === 0 || blocks[i - SZ]) && r < SZ - 1 && !blocks[i + SZ]) { const cs = []; let q = i; while (q < CELLS && !blocks[q]) { cs.push(q); q += SZ; } down.push(cs); }
  }
  const num = {}; let n = 0;
  for (let r = 0; r < SZ; r++) for (let c = 0; c < SZ; c++) {
    const i = r * SZ + c; if (blocks[i]) continue;
    const sa = (c === 0 || blocks[i - 1]) && c < SZ - 1 && !blocks[i + 1];
    const sd = (r === 0 || blocks[i - SZ]) && r < SZ - 1 && !blocks[i + SZ];
    if (sa || sd) num[i] = ++n;
  }
  const entries = [], sol = new Array(CELLS).fill('');
  across.forEach((cs, e) => entries.push({ dir: 'a', num: num[cs[0]], cells: cs, word: raw.a[e].toUpperCase(), clue: raw.ca[e] }));
  down.forEach((cs, e) => entries.push({ dir: 'd', num: num[cs[0]], cells: cs, word: raw.d[e].toUpperCase(), clue: raw.cd[e] }));
  for (const en of entries) en.cells.forEach((cell, k) => { sol[cell] = en.word[k]; });
  const cells = blocks.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
  return { blocks, across, down, num, entries, sol, cells };
}
const REF = PUZZLES.map(parseRef);
const enc = (map) => { const a = new Array(CELLS).fill('.'); for (const [i, ch] of Object.entries(map)) a[i] = ch; return a.join(''); };
const solMap = (idx) => { const m = {}; for (const i of REF[idx].cells) m[i] = REF[idx].sol[i].toLowerCase(); return m; };

export default async function ({ page, ok, shot }) {
  const state = (which = 'daily') => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY + which);
  const allState = () => page.evaluate((k) => { const out = {}; for (const w of ['daily', 'stats', 'statsDay', 'mode', 'archiveIdx', 'results']) { const v = localStorage.getItem(k + w); out[w] = v === null ? null : JSON.parse(v); } return out; }, KEY);
  const clearAll = () => page.evaluate((k) => Object.keys(localStorage).filter((x) => x.indexOf(k) === 0).forEach((x) => localStorage.removeItem(x)), KEY);
  const ready = async () => {
    await page.waitForSelector(`${ROOT} .cw-cell`);
    await page.waitForFunction((r) => document.querySelector(r).getAttribute('aria-busy') === 'false', ROOT);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(30);
  };
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await ready(); };
  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s), qa = (s) => [...document.querySelectorAll(root + ' ' + s)];
    return {
      clueNum: q('[data-cw-cluenum]').textContent.trim(), clue: q('[data-cw-clue]').textContent.trim(),
      label: q('[data-cw-puzzlelabel]').textContent.trim(), puzzle: q('[data-cw-puzzle]').textContent.trim(),
      time: q('[data-cw-time]').textContent.trim(), solved: q('[data-cw-solved]').textContent.trim(), streak: q('[data-cw-streak]').textContent.trim(), best: q('[data-cw-best]').textContent.trim(),
      status: q('[data-cw-status]').textContent.trim(),
      modes: qa('[data-cw-mode]').map((b) => b.getAttribute('data-cw-mode') + ':' + b.getAttribute('aria-pressed')),
      archBtnHidden: q('[data-cw-archive-btn]').hidden,
      cells: qa('.cw-cell').map((c) => ({ i: Number(c.getAttribute('data-i')), cls: c.className, letter: c.querySelector('.cw-cell__l').textContent, num: c.querySelector('.cw-cell__n').textContent, mark: c.querySelector('.cw-cell__mk').textContent, sel: c.getAttribute('aria-selected') === 'true', label: c.getAttribute('aria-label') })),
      blocks: qa('.cw-block').length,
      revealHidden: q('[data-cw-revealmenu]').hidden, cluesHidden: q('[data-cw-clues]').hidden, archiveHidden: q('[data-cw-archive]').hidden,
      clueItems: qa('.cw-clueitem').length, doneClues: qa('.cw-clueitem.is-done').length, archBtns: qa('.cw-arch__btn').map((b) => ({ pick: b.getAttribute('data-cw-pick'), text: b.innerText.replace(/\s+/g, ' ').trim(), cur: b.classList.contains('is-current') })),
      overlay: !!q('.result'), title: q('.result__title') ? q('.result__title').textContent.trim() : '', kicker: q('.result__kicker') ? q('.result__kicker').textContent.trim() : '',
      stats: qa('.result__stat').map((e) => e.querySelector('dt').textContent.trim() + '=' + e.querySelector('dd').textContent.trim()),
      actions: qa('.result__actions button').map((b) => b.textContent.trim()),
      active: document.activeElement ? (document.activeElement.className || document.activeElement.tagName) : '',
    };
  }, ROOT);
  const cellAt = (v, i) => v.cells.find((c) => c.i === i);
  const lettersOf = (v) => { const a = new Array(CELLS).fill('.'); for (const c of v.cells) a[c.i] = c.letter ? c.letter.toLowerCase() : '.'; return a.join(''); };
  const fit = () => page.evaluate((root) => { const g = document.querySelector(root).getBoundingClientRect(), c = document.querySelector(root + ' .cw-cell').getBoundingClientRect(); return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, cw: Math.round(c.width), ch: Math.round(c.height), vh: window.innerHeight }; }, ROOT);
  const focusInput = () => page.evaluate((r) => { document.querySelector(r + ' [data-cw-input]').focus(); }, ROOT);
  const clickCell = async (i) => { await page.click(`${ROOT} .cw-cell[data-i="${i}"]`); await page.waitForTimeout(25); };
  const type = async (s) => { await page.keyboard.type(s); await page.waitForTimeout(35); };
  const press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(35); };
  const craftRaw = async (obj) => {
    await page.evaluate((o) => sessionStorage.setItem('cw-craft', JSON.stringify(o)), obj);
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  };
  const craft = async (obj) => {
    const raw = {};
    for (const [k, v] of Object.entries(obj)) raw[k] = v === null || v === undefined ? null : JSON.stringify(v);
    await craftRaw(raw);
  };
  const baseDaily = (idx, over) => Object.assign({ idx, day: TODAY, letters: '.'.repeat(CELLS), cursor: REF[idx].cells[0], dir: 'a', rev: [], marks: [], elapsed: 0, started: false, status: 'playing' }, over);

  await page.addInitScript(() => {
    const raw = sessionStorage.getItem('cw-craft');
    if (raw) { sessionStorage.removeItem('cw-craft'); const o = JSON.parse(raw); for (const [k, v] of Object.entries(o)) { if (v === null) localStorage.removeItem('1up:v1:crossword:' + k); else localStorage.setItem('1up:v1:crossword:' + k, v); } }
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await clearAll();
  await reload();

  /* ============ A. puzzle bank validity ============ */
  ok(BANK.v === 1 && Array.isArray(PUZZLES), 'bank file parses with a version and puzzle list');
  ok(N >= 6 && N === REF.length, `bank holds ${N} puzzles (need at least 6)`);
  {
    const errs = [], grids = new Set(), answers = new Set();
    PUZZLES.forEach((raw, i) => {
      const r = REF[i], tag = '#' + (i + 1);
      if (typeof raw.b !== 'string' || raw.b.length !== CELLS || !/^[.#]+$/.test(raw.b)) errs.push(tag + ' bad block string');
      for (let k = 0; k < CELLS; k++) if (r.blocks[k] !== r.blocks[CELLS - 1 - k]) { errs.push(tag + ' asymmetry at ' + k); break; }
      if (r.across.length !== 16 || r.down.length !== 16) errs.push(tag + ' expected 16 across and 16 down, got ' + r.across.length + '/' + r.down.length);
      if (raw.a.length !== 16 || raw.d.length !== 16 || raw.ca.length !== 16 || raw.cd.length !== 16) errs.push(tag + ' clue/answer count');
      const seen = new Set(), ac = new Set(r.across.flat()), dc = new Set(r.down.flat());
      r.entries.forEach((en) => {
        if (en.cells.length !== 3 && en.cells.length !== 5) errs.push(tag + ' bad length ' + en.word);
        if (en.word.length !== en.cells.length) errs.push(tag + ' length mismatch ' + en.word);
        if (!/^[A-Z]+$/.test(en.word)) errs.push(tag + ' non-letters ' + en.word);
        if (seen.has(en.word)) errs.push(tag + ' duplicate ' + en.word);
        seen.add(en.word); answers.add(en.word);
        if (!en.clue || en.clue.trim().length < 4) errs.push(tag + ' missing clue ' + en.word);
        if (en.clue && new RegExp('\\b' + en.word + '\\b', 'i').test(en.clue)) errs.push(tag + ' clue repeats ' + en.word);
        en.cells.forEach((c, k) => { if (r.sol[c] !== en.word[k]) errs.push(tag + ' crossing conflict ' + en.word); });
      });
      for (const c of r.cells) if (!ac.has(c) || !dc.has(c)) { errs.push(tag + ' unchecked cell ' + c); break; }
      if (r.cells.length !== 68) errs.push(tag + ' expected 68 white cells, got ' + r.cells.length);
      const sig = raw.b + raw.a.join('') + raw.d.join('');
      if (grids.has(sig)) errs.push(tag + ' duplicate puzzle'); grids.add(sig);
      const nums = Object.values(r.num);
      if (nums.join() !== nums.map((_, k) => k + 1).join()) errs.push(tag + ' numbering');
      if (!r.entries.every((en) => r.num[en.cells[0]] >= 1)) errs.push(tag + ' entry without a number');
    });
    ok(errs.length === 0, `all ${N} puzzles: 11x11, 180° symmetry, every white square checked across and down, 16+16 answers of 3 or 5 letters, unique answers, clues aligned${errs.length ? ' — ' + errs.slice(0, 3).join('; ') : ''}`);
    ok(answers.size >= 180, `answer pool is varied (${answers.size} distinct answers across ${N} puzzles)`);
  }
  const p0 = REF[DAILY_IDX];
  const e0 = p0.entries[0], e1 = p0.entries[1];

  /* ============ B. fresh daily render, fold ============ */
  let v = await view();
  let st = await state('daily');
  ok(v.label === 'Daily No. ' + DAILY_NO && v.puzzle.indexOf('#' + (DAILY_IDX + 1) + '/' + N) === 0, `daily header shows Daily No. ${DAILY_NO}, puzzle #${DAILY_IDX + 1}/${N} (${v.label} ${v.puzzle})`);
  ok(st && st.idx === DAILY_IDX && st.day === TODAY && st.status === 'playing' && st.letters === '.'.repeat(CELLS), `fresh daily picks pool index ${DAILY_IDX}`);
  ok(v.cells.length === 68 && v.blocks === 53, 'board renders 68 white squares and 53 blocks');
  ok(v.clueNum === '1 across' && v.clue === e0.clue, 'clue bar opens on 1 across with its clue');
  ok(cellAt(v, p0.cells[0]).sel && cellAt(v, p0.cells[0]).cls.includes('is-cur') && e0.cells.every((c) => cellAt(v, c).cls.includes('is-word')), 'first square and its whole answer are highlighted');
  ok(v.solved === '0' && v.streak === '0' && v.best === '–' && v.time === '0:00', 'HUD starts 0 solved, 0 streak, no best, 0:00');
  ok(v.modes.join('|') === 'daily:true|archive:false' && v.archBtnHidden === true, 'Daily mode is active and the archive picker button is hidden');
  ok(v.clueItems === 32, 'clue list holds all 32 clues');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no horizontal overflow`);
  ok(f.cw >= 30 && Math.abs(f.cw - f.ch) <= 1, `desktop squares are ${f.cw}x${f.ch}px`);
  await shot('initial');

  /* ============ C. typing, backspace, arrows, toggle, Tab, clear ============ */
  await focusInput();
  await type(e0.word.toLowerCase());
  v = await view();
  ok(e0.cells.every((c, k) => cellAt(v, c).letter === e0.word[k]), `typing "${e0.word}" fills 1 across left to right`);
  ok(v.clueNum === `${e1.num} ${e1.dir === 'a' ? 'across' : 'down'}` && v.clue === e1.clue, `completing 1 across jumps to clue ${e1.num} ${e1.dir}`);
  ok(cellAt(v, e1.cells[0]).sel, 'cursor lands on the first square of the next clue');
  st = await state('daily');
  ok(st.started === true && st.letters === enc(Object.fromEntries(e0.cells.map((c, k) => [c, e0.word[k].toLowerCase()]))), 'typed letters and started flag are persisted');
  await type(e1.word[0].toLowerCase());
  await press('Backspace');
  v = await view();
  ok(cellAt(v, e1.cells[0]).letter === '' && cellAt(v, e1.cells[0]).sel, 'Backspace deletes the letter and stays on the empty square');
  await focusInput();
  await press('ArrowRight');
  v = await view();
  ok(cellAt(v, e1.cells[1]).sel && v.clueNum === `${e1.num} across`, 'ArrowRight moves one square right in the same answer');
  await press('ArrowDown');
  v = await view();
  ok(v.clueNum.indexOf('down') > 0 && v.cells.some((c) => c.sel && c.cls.includes('is-word')), 'ArrowDown moves down and switches to a down answer');
  // Space toggles direction at the current crossing
  await clickCell(e0.cells[0]);
  v = await view();
  const dirBefore = v.clueNum;
  await press('Space');
  v = await view();
  ok(v.clueNum !== dirBefore && v.clueNum.indexOf(String(e0.num)) === 0, 'Space toggles across/down at the same square');
  const clueBefore = v.clue;
  await press('Tab');
  v = await view();
  ok(v.clue !== clueBefore, 'Tab jumps to the next clue');
  await press('Shift+Tab');
  v = await view();
  ok(v.clue === clueBefore, 'Shift+Tab returns to the previous clue');
  // clicking the same square toggles direction
  const curCell = v.cells.find((c) => c.sel).i, cnum = v.clueNum;
  await clickCell(curCell);
  v = await view();
  ok(v.clueNum !== cnum, 'clicking the current square again toggles direction');
  await page.click(`${ROOT} [data-cw-clear]`);
  await page.waitForTimeout(40);
  v = await view();
  ok(lettersOf(v) === '.'.repeat(CELLS) && v.status.indexOf('Grid cleared') >= 0 && v.clueNum === '1 across', 'Clear empties the grid and returns to 1 across');

  /* ============ D. Check, wrong full grid, clean solve, overlay, stats ============ */
  {
    const idx = DAILY_IDX, sol = solMap(idx);
    const wrong = Object.assign({}, sol);
    const target = p0.cells[20];
    wrong[target] = wrong[target] === 'a' ? 'b' : 'a';
    await craft({ daily: baseDaily(idx, { letters: enc(wrong), cursor: target, started: true, elapsed: 4000 }), mode: 'daily' });
    v = await view();
    ok(!v.overlay && v.title === '', 'a full grid with one wrong letter does not win');
    await page.click(`${ROOT} [data-cw-check]`);
    await page.waitForTimeout(40);
    v = await view();
    const wrongCells = v.cells.filter((c) => c.cls.includes('is-wrong'));
    ok(wrongCells.length === 1 && wrongCells[0].i === target && wrongCells[0].mark === '✕', 'Check marks exactly the wrong square with ✕');
    ok(wrongCells[0].label.toLowerCase().includes('marked wrong'), 'wrong square aria-label says marked wrong');
    st = await state('daily');
    ok(st.marks.length === 1 && st.marks[0] === target, 'check marks are saved');
    await clickCell(target);
    await type(sol[target]);
    await page.waitForSelector(`${ROOT} .cw-overlay .result`);
    v = await view();
    ok(v.title === 'Solved.' && v.kicker.indexOf('Clean solve') >= 0, 'typing the right letter completes the puzzle cleanly');
    ok(v.stats.some((s) => s.indexOf('Time=') === 0) && v.stats.some((s) => s.indexOf('Solved=1') === 0), 'result shows time and solved total');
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
  ok(!v.overlay && lettersOf(v) === enc(solMap(DAILY_IDX)) && v.doneClues === 32, 'Show grid closes the overlay, keeps the grid and marks all 32 clues done');
  await shot('solved');
  // Next puzzle from the daily opens the archive
  await reload();
  await page.locator(`${ROOT} .result__actions button`, { hasText: 'Next puzzle' }).click();
  await page.waitForTimeout(80);
  v = await view();
  ok(v.modes.join('|') === 'daily:false|archive:true' && v.label === 'Archive' && !v.overlay, 'Next puzzle after a daily switches to Archive');
  const archIdx = (await allState()).archiveIdx;
  ok(typeof archIdx === 'number' && archIdx !== DAILY_IDX && v.puzzle.indexOf('#' + (archIdx + 1) + '/') === 0, 'archive opens another puzzle than today\'s daily');
  ok(v.archBtnHidden === false && v.cells.length === 68 && lettersOf(v) === '.'.repeat(CELLS), 'archive mode reveals the Puzzles button and a fresh grid');
  await shot('archive');

  /* ============ E. archive picker & per-puzzle progress ============ */
  await page.click(`${ROOT} [data-cw-archive-btn]`);
  await page.waitForTimeout(50);
  v = await view();
  ok(v.archiveHidden === false && v.archBtns.length === N, `Puzzles opens a picker with all ${N} puzzles`);
  ok(v.archBtns.filter((b) => b.cur).length === 1 && v.archBtns.find((b) => b.cur).pick === String(archIdx), 'picker marks the current archive puzzle');
  const pickA = (archIdx + 1) % N;
  await page.click(`${ROOT} [data-cw-pick="${pickA}"]`);
  await page.waitForTimeout(70);
  v = await view();
  ok(v.archiveHidden === true && v.puzzle.indexOf('#' + (pickA + 1) + '/') === 0, 'choosing a puzzle loads it and closes the picker');
  const pa = REF[pickA], ea = pa.entries[0];
  await focusInput();
  await type(ea.word.toLowerCase());
  v = await view();
  ok(ea.cells.every((c, k) => cellAt(v, c).letter === ea.word[k]), 'typing works in an archive puzzle');
  await page.click(`${ROOT} [data-cw-archive-btn]`);
  await page.waitForTimeout(40);
  await page.click(`${ROOT} [data-cw-pick="${archIdx}"]`);
  await page.waitForTimeout(70);
  v = await view();
  ok(v.puzzle.indexOf('#' + (archIdx + 1) + '/') === 0 && lettersOf(v) === '.'.repeat(CELLS), 'switching archive puzzles loads the other puzzle fresh');
  await page.click(`${ROOT} [data-cw-archive-btn]`);
  await page.waitForTimeout(40);
  await page.click(`${ROOT} [data-cw-pick="${pickA}"]`);
  await page.waitForTimeout(70);
  v = await view();
  ok(ea.cells.every((c, k) => cellAt(v, c).letter === ea.word[k]), 'switching back restores the first archive puzzle\'s typed letters');
  await reload();
  v = await view();
  ok(v.label === 'Archive' && v.puzzle.indexOf('#' + (pickA + 1) + '/') === 0 && ea.cells.every((c, k) => cellAt(v, c).letter === ea.word[k]), 'archive mode, chosen puzzle and progress survive a reload');
  // click a clue in the list: selects that entry; solved entries show is-done
  await page.click(`${ROOT} [data-cw-clues-toggle]`);
  await page.waitForTimeout(40);
  v = await view();
  ok(v.cluesHidden === false && v.clueItems === 32, 'Clues opens the full across and down lists');
  const pickEntry = 17, te = pa.entries[pickEntry];
  await page.locator(`${ROOT} .cw-clueitem[data-entry="${pickEntry}"]`).click();
  await page.waitForTimeout(40);
  v = await view();
  ok(v.clue === te.clue && v.clueNum === `${te.num} ${te.dir === 'a' ? 'across' : 'down'}`, 'clicking a clue selects its entry in the clue bar');
  ok(v.cells.some((c) => c.sel && te.cells.includes(c.i)), 'clicking a clue moves the cursor into its answer');
  ok(v.doneClues >= 1, 'an answer filled with its correct letters is marked done in the clue list');
  await page.click(`${ROOT} [data-cw-clues-toggle]`);
  await page.waitForTimeout(40);
  ok((await view()).cluesHidden === true, 'Clues closes again');

  /* ============ F. reveal, assisted stats, streak reset ============ */
  {
    const idx = pickA;
    await page.click(`${ROOT} [data-cw-reveal]`);
    await page.waitForTimeout(40);
    ok((await view()).revealHidden === false, 'Reveal opens its menu');
    await page.click(`${ROOT} [data-cw-rev="word"]`);
    await page.waitForTimeout(60);
    v = await view();
    const en = te;
    ok(en.cells.every((c) => cellAt(v, c).letter === REF[idx].sol[c]) && en.cells.some((c) => cellAt(v, c).cls.includes('is-rev') && cellAt(v, c).mark === '◆') && en.cells.every((c) => !cellAt(v, c).cls.includes('is-rev') || cellAt(v, c).mark === '◆'), 'Reveal word fills the current answer, locks it and marks revealed squares ◆');
    await page.click(`${ROOT} [data-cw-reveal]`);
    await page.click(`${ROOT} [data-cw-rev="puzzle"]`);
    await page.waitForSelector(`${ROOT} .cw-overlay .result`);
    v = await view();
    ok(v.title === 'Revealed.' && v.kicker.indexOf('Revealed') >= 0, 'Reveal puzzle finishes with the Revealed overlay');
    all = await allState();
    ok(all.stats.solved === 1 && all.stats.assisted === 1 && all.stats.streak === 1 && all.stats.best === best1, 'assisted archive finish increments assisted only and leaves solved, streak and best alone');
    ok(all.results && all.results[idx] === 'assisted', 'archive result is recorded for the picker');
    await page.click(`${ROOT} [data-cw-archive-btn]`).catch(() => {});
    await page.locator(`${ROOT} .result__actions button`, { hasText: 'Show grid' }).click();
    await page.waitForTimeout(50);
    await page.click(`${ROOT} [data-cw-archive-btn]`);
    await page.waitForTimeout(40);
    v = await view();
    ok(v.archBtns.find((b) => b.pick === String(idx)).text.indexOf('assisted') >= 0, 'picker labels the revealed archive puzzle as assisted');
    await page.click(`${ROOT} [data-cw-archive-close]`);
  }
  // daily reveal resets streak
  {
    const idx = DAILY_IDX;
    await craft({ daily: baseDaily(idx, { elapsed: 12000, started: true }), mode: 'daily', stats: { solved: 6, assisted: 1, streak: 5, last: TODAY, best: 42 }, statsDay: TODAY - 1, results: {} });
    await page.click(`${ROOT} [data-cw-reveal]`);
    await page.click(`${ROOT} [data-cw-rev="puzzle"]`);
    await page.waitForSelector(`${ROOT} .cw-overlay .result`);
    v = await view();
    all = await allState();
    ok(v.title === 'Revealed.' && all.stats.solved === 6 && all.stats.assisted === 2 && all.stats.streak === 0 && all.stats.best === 42, 'revealing the daily resets the streak and keeps solved and best');
    ok(v.stats.some((s) => s.indexOf('Streak=0') === 0), 'overlay shows streak 0 after a revealed daily');
  }

  /* ============ G. persistence, timer, corrupt and stale state ============ */
  {
    const idx = DAILY_IDX, sol = solMap(idx), es = REF[idx].entries;
    const e0 = es.find((e) => e.cells.length >= 4) || es[0];
    const e1 = es.find((e) => e !== e0 && e.cells.length >= 4) || es[1];
    const part = {};
    for (const c of e0.cells) part[c] = sol[c];
    for (let k = 0; k < 3; k++) { const c = e1.cells[k]; part[c] = sol[c]; }
    await craft({ daily: baseDaily(idx, { letters: enc(part), cursor: e1.cells[3], dir: e1.dir, started: true, elapsed: 61000 }), mode: 'daily', stats: { solved: 2, assisted: 0, streak: 1, last: TODAY, best: 25 }, statsDay: TODAY });
    v = await view();
    ok(lettersOf(v) === enc(part) && cellAt(v, e1.cells[3]).sel, 'saved letters, cursor and direction are restored');
    ok(v.time === '1:01' || v.time === '1:02', `saved elapsed time restores and resumes (${v.time})`);
    await page.click(`${ROOT} [data-cw-check]`);
    await page.waitForTimeout(40);
    v = await view();
    ok(v.cells.every((c) => !c.cls.includes('is-wrong')) && v.status.indexOf('every letter so far is correct') >= 0, 'Check with only correct letters marks nothing and confirms they are right');
    await craftRaw({ daily: '{"idx":"oops"}' });
    v = await view();
    st = await state('daily');
    ok(v.cells.length === 68 && v.label === 'Daily No. ' + DAILY_NO && lettersOf(v) === '.'.repeat(CELLS) && st && st.status === 'playing', 'corrupt saved state falls back to a fresh daily');
    await craftRaw({ daily: JSON.stringify(baseDaily(idx, { day: TODAY - 1, letters: enc(sol), started: true, elapsed: 9000 })), mode: JSON.stringify('daily') });
    v = await view();
    st = await state('daily');
    ok(v.label === 'Daily No. ' + DAILY_NO && lettersOf(v) === '.'.repeat(CELLS) && !v.overlay, 'a daily saved on an earlier date is replaced by today\'s puzzle');
  }

  /* ============ H. dark theme, mobile layout, touch typing ============ */
  await craft({ daily: baseDaily(DAILY_IDX), mode: 'daily', stats: { solved: 0, assisted: 0, streak: 0, last: 0, best: null }, statsDay: -1, results: {} });
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(180);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme activates');
  await shot('dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  f = await fit();
  ok(f.sw <= f.iw, '390x844: no horizontal overflow');
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 26 && Math.abs(f.cw - f.ch) <= 1, `mobile squares are ${f.cw}x${f.ch}px`);
  await shot('mobile');
  const mw = p0.entries[2], mp = mw.cells;
  await page.click(`${ROOT} .cw-cell[data-i="${mp[0]}"]`);
  await page.waitForTimeout(40);
  await type(mw.word.toLowerCase());
  v = await view();
  ok(mp.every((c, k) => cellAt(v, c).letter === mw.word[k]), 'mobile tap + keyboard types a whole answer');
  f = await fit();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after typing (bottom ${f.bottom})`);
  await page.click(`${ROOT} [data-cw-clues-toggle]`);
  await page.waitForTimeout(40);
  await shot('mobile-clues');
  await page.click(`${ROOT} [data-cw-clues-toggle]`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');
}
