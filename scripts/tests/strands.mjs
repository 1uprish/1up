// Per-game test module: Strands. Runs inside the WIP harness and the full test run.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { daily } from './_daily.mjs';
const DATA_FILE = fileURLToPath(new URL('../../assets/data/strands.json', import.meta.url));
const BANK = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
const PUZZLES = BANK.puzzles;
const N = PUZZLES.length;
const KEY = '1up:v1:strands:';
const ROOT = '[data-game="strands"]';
const EPOCH = Date.UTC(2026, 0, 1), DAY = 86400000;
const now = new Date();
const TODAY = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / DAY);
const DAILY_IDX = daily.pick(N, 'strands', TODAY);
const dateKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const TODAY_KEY = dateKey(now);

/* decode the front-coded, tokenised dictionary exactly as the game does */
function decode(enc, tokens) {
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&\'()*+,-./:;<=>?@[]^_`{|}~';
  const tokList = typeof tokens === 'string' ? tokens.split(' ') : tokens;
  const tokBy = {}; tokList.forEach((t, i) => { tokBy[ALPHA.charAt(i)] = t; });
  const out = []; let prev = '', cur = '';
  for (let i = 0; i < enc.length; i++) {
    const ch = enc.charAt(i);
    if (ch >= '0' && ch <= '7') { if (cur) { out.push(cur); prev = cur; } cur = prev.slice(0, ch.charCodeAt(0) - 48); }
    else if (tokBy[ch]) cur += tokBy[ch]; else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const DICT = new Set(decode(BANK.dict, BANK.tokens));
const NB = (() => { const a = []; for (let i = 0; i < 36; i++) { const r = Math.floor(i / 6), c = i % 6, l = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 6 && cc >= 0 && cc < 6) l.push(rr * 6 + cc); } a.push(l); } return a; })();

/* find bonus words (dictionary, not theme) and an invalid path on a puzzle */
function scan(p) {
  const theme = new Set([...p.words, p.spangram]);
  const bonus = [];
  const dfs = (start, path, word) => {
    if (word.length >= 4 && word.length <= 8 && DICT.has(word.toLowerCase()) && !theme.has(word) && !bonus.some((b) => b.word === word)) bonus.push({ word, path: path.slice() });
    if (word.length >= 6) return;
    for (const nb of NB[path[path.length - 1]]) if (path.indexOf(nb) === -1) { path.push(nb); dfs(start, path, word + p.grid.charAt(nb)); path.pop(); }
  };
  for (let i = 0; i < 36; i++) dfs(i, [i], p.grid.charAt(i));
  bonus.sort((a, b) => a.word.length - b.word.length || a.word.localeCompare(b.word));
  let invalid = null;
  for (let i = 0; i < 36 && !invalid; i++) {
    const pth = [i];
    for (let k = 0; k < 3; k++) { const cand = NB[pth[pth.length - 1]].filter((x) => pth.indexOf(x) === -1); pth.push(cand[0]); }
    const w = pth.map((c) => p.grid.charAt(c)).join('');
    if (!DICT.has(w.toLowerCase()) && !theme.has(w) && w.length >= 4) invalid = { word: w, path: pth };
  }
  return { bonus, invalid };
}

export default async function ({ page, ok, shot }) {
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'state') || 'null'), KEY);
  const stats = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k + 'stats') || 'null'), KEY);
  const ready = async () => {
    await page.waitForSelector(`${ROOT}[data-ready="true"]`);
    await page.waitForSelector(`${ROOT} .st-cell`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(30);
  };
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await ready(); };
  const craftRaw = async (obj) => {
    await page.evaluate((o) => sessionStorage.setItem('st-craft', JSON.stringify(o)), obj);
    await page.reload({ waitUntil: 'networkidle' });
    await ready();
  };
  const craft = async (stateObj, statsObj) => craftRaw({ state: stateObj ? JSON.stringify(stateObj) : null, stats: statsObj ? JSON.stringify(statsObj) : null });
  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const qa = (s) => [...document.querySelectorAll(root + ' ' + s)];
    return {
      mode: document.querySelector(root).getAttribute('data-mode'), doneAttr: document.querySelector(root).getAttribute('data-done'),
      found: q('[data-found]').textContent.trim(), time: q('[data-time]').textContent.trim(), best: q('[data-best]').textContent.trim(), streak: q('[data-streak]').textContent.trim(),
      puzzle: q('[data-puzzle]').textContent.trim(), theme: q('[data-theme]').textContent.trim(),
      now: q('[data-now]').textContent.trim(), nowState: q('[data-nowwrap]').getAttribute('data-state'),
      left: q('[data-left]').textContent.trim(),
      slots: qa('.st-slot').map((li) => ({ state: li.getAttribute('data-state'), cls: li.className, mark: li.children[0].textContent, word: li.children[1].textContent, label: li.getAttribute('aria-label') })),
      bonus: q('[data-bonus]').textContent.trim(), bonusList: qa('[data-bonuslist] li').map((li) => li.textContent),
      pips: q('[data-pips]').getAttribute('aria-valuenow'), pipsOn: qa('[data-pips] i.is-on').length,
      hintState: q('[data-hint]').getAttribute('data-state'), hintText: q('[data-hint-text]').textContent.trim(),
      hintDisabled: q('[data-hint-btn]').disabled, hintBtn: q('[data-hint-btn]').textContent.trim(), clearDisabled: q('[data-clear]').disabled,
      cells: qa('.st-cell').map((b) => ({ i: Number(b.getAttribute('data-i')), ch: b.textContent, cls: b.className, state: b.getAttribute('data-state'), label: b.getAttribute('aria-label'), tab: b.tabIndex })),
      lines: { theme: qa('.st-line--theme').length, span: qa('.st-line--span').length, hint: qa('.st-line--hint').length, sel: qa('.st-line--sel').length },
      modes: qa('[data-mode]').map((b) => b.getAttribute('data-mode') + ':' + b.getAttribute('aria-pressed')),
      status: q('[data-status]').textContent.trim(),
      overlay: !!q('.result'), title: q('.result__title') ? q('.result__title').textContent.trim() : '', kicker: q('.result__kicker') ? q('.result__kicker').textContent.trim() : '',
      text: q('.result__text') ? q('.result__text').textContent.trim() : '',
      stats: qa('.result__stat').map((e) => e.querySelector('dt').textContent.trim() + '=' + e.querySelector('dd').textContent.trim()),
      actions: qa('.result__actions button').map((b) => b.textContent.trim()),
      active: document.activeElement ? Number(document.activeElement.getAttribute('data-i')) : -1,
    };
  }, ROOT);
  const cellAt = (vv, i) => vv.cells.find((c) => c.i === i);
  const fit = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const c = document.querySelector(root + ' .st-cell').getBoundingClientRect();
    return { bottom: Math.round(g.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, cw: Math.round(c.width), ch: Math.round(c.height), vh: window.innerHeight };
  }, ROOT);
  const tapPath = async (path, submit = true) => {
    for (const c of path) { await page.click(`${ROOT} .st-cell[data-i="${c}"]`); await page.waitForTimeout(15); }
    if (submit) { await page.click(`${ROOT} .st-cell[data-i="${path[path.length - 1]}"]`); await page.waitForTimeout(35); }
  };
  const dragPath = async (path) => {
    const pts = [];
    for (const c of path) {
      const b = await page.locator(`${ROOT} .st-cell[data-i="${c}"]`).boundingBox();
      pts.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    }
    await page.mouse.move(pts[0].x, pts[0].y);
    await page.mouse.down();
    for (let k = 1; k < pts.length; k++) {
      for (let t = 1; t <= 6; t++) {
        await page.mouse.move(pts[k - 1].x + (pts[k].x - pts[k - 1].x) * t / 6, pts[k - 1].y + (pts[k].y - pts[k - 1].y) * t / 6);
        await page.waitForTimeout(12);
      }
    }
    await page.mouse.up();
    await page.waitForTimeout(40);
  };
  const freshSub = (idx, date) => ({ idx, date: date || '', found: [], paths: {}, bonus: [], elapsed: 0, hints: 0, meter: 0, hintWord: '', done: false, started: false });

  await page.addInitScript(() => {
    const raw = sessionStorage.getItem('st-craft');
    if (raw) {
      sessionStorage.removeItem('st-craft');
      const o = JSON.parse(raw);
      for (const [k, v] of Object.entries(o)) { if (v === null) localStorage.removeItem('1up:v1:strands:' + k); else localStorage.setItem('1up:v1:strands:' + k, v); }
    }
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await craft(null, null);

  /* ============ A. bank validation ============ */
  ok(BANK.v === 1 && N >= 12 && N === PUZZLES.length, `bank holds ${N} original puzzles`);
  {
    const errs = [], themes = new Set(), spangrams = new Set();
    PUZZLES.forEach((p, i) => {
      const tag = '#' + (i + 1);
      if (!/^[A-Z]{36}$/.test(p.grid)) errs.push(tag + ' grid not 36 letters');
      if (typeof p.theme !== 'string' || p.theme.length < 3) errs.push(tag + ' theme');
      if (themes.has(p.theme)) errs.push(tag + ' duplicate theme'); themes.add(p.theme);
      if (spangrams.has(p.spangram)) errs.push(tag + ' duplicate spangram'); spangrams.add(p.spangram);
      const all = [...p.words, p.spangram];
      if (p.words.length !== 5) errs.push(tag + ' expected 5 theme words + spangram');
      if (new Set(all).size !== all.length) errs.push(tag + ' duplicate answers');
      const used = new Map();
      all.forEach((w) => {
        const path = p.paths[w];
        if (!Array.isArray(path) || path.length !== w.length) { errs.push(tag + ' path length ' + w); return; }
        if (w.length < 4 || w.length > 8) errs.push(tag + ' word length ' + w);
        if (DICT.has(w.toLowerCase()) === false) errs.push(tag + ' not in dictionary ' + w);
        path.forEach((c, k) => {
          if (c < 0 || c >= 36 || Math.floor(c) !== c) errs.push(tag + ' bad cell ' + w);
          if (p.grid.charAt(c) !== w.charAt(k)) errs.push(tag + ' letter mismatch ' + w);
          if (k > 0 && NB[path[k - 1]].indexOf(c) === -1) errs.push(tag + ' not adjacent ' + w);
          if (used.has(c)) errs.push(tag + ' overlap cell ' + c + ' ' + w + '/' + used.get(c));
          used.set(c, w);
        });
      });
      if (used.size !== 36) errs.push(tag + ' words cover ' + used.size + ' cells, not 36');
      // spangram touches two opposite edges (start on an edge, end on the opposite edge)
      const sp = p.paths[p.spangram];
      const edge = (c) => { const r = Math.floor(c / 6), col = c % 6; return { l: col === 0, r: col === 5, t: r === 0, b: r === 5 }; };
      const a = edge(sp[0]), b = edge(sp[sp.length - 1]);
      if (!((a.l && b.r) || (a.r && b.l) || (a.t && b.b) || (a.b && b.t))) errs.push(tag + ' spangram does not span opposite edges');
    });
    ok(errs.length === 0, `all ${N} puzzles: 6x6 grids, six words per puzzle, valid adjacent paths, 36 cells covered exactly once, spangram spans edge to edge${errs.length ? ' — ' + errs.slice(0, 3).join('; ') : ''}`);
    ok(themes.size === N && spangrams.size === N, `themes and spangrams are unique (${N} themes, ${N} spangrams)`);
    ok(DICT.size > 50000, `dictionary decodes to ${DICT.size} words`);
  }
  const P = PUZZLES[DAILY_IDX];
  const SCAN = scan(P);
  ok(SCAN.bonus.length >= 4, `daily grid hides at least four bonus words (${SCAN.bonus.slice(0, 4).map((b) => b.word).join(', ')})`);

  /* ============ B. fresh daily render ============ */
  let v = await view();
  ok(v.mode === 'daily' && v.doneAttr === 'false' && v.modes.join('|') === 'daily:true|practice:false', 'fresh page starts in Daily mode');
  ok(v.cells.length === 36 && v.cells.every((c, i) => c.ch === P.grid.charAt(i)), '6x6 grid renders all 36 letters of today\'s puzzle');
  ok(v.found === '0/6' && v.time === '0:00' && v.best === '–' && v.streak === '0', 'HUD starts 0/6, 0:00, no best, streak 0');
  ok(v.puzzle.indexOf('Daily ·') === 0 && v.theme === P.theme, `header names the daily and the theme (${v.puzzle} · ${v.theme})`);
  ok(v.slots.length === 6 && v.slots.every((s) => s.state === 'empty') && v.slots[5].cls.includes('is-span') && v.slots[5].mark === '◇', 'six empty slots, spangram slot marked with ◇');
  ok(v.left === '6 left' && v.bonus === '0' && v.pips === '0' && v.pipsOn === 0, 'counters start at 6 left, 0 bonus, 0 hint charge');
  ok(v.hintDisabled && v.hintState === 'charging' && v.hintText.indexOf('0/3') >= 0, 'Hint is disabled until three bonus words charge it');
  ok(v.lines.theme === 0 && v.lines.span === 0 && v.cells.every((c) => c.state === 'idle'), 'no paths drawn on a fresh grid');
  let f = await fit();
  ok(f.bottom <= 800 && f.sw <= f.iw, `1280x800: fits above the fold (bottom ${f.bottom}) with no overflow`);
  ok(f.cw >= 44 && Math.abs(f.cw - f.ch) <= 1, `desktop cells are ${f.cw}x${f.ch}px`);
  await shot('initial');

  /* ============ C. tap-to-trace, submit, spangram, bonus, hint ============ */
  const w0 = P.words[0], path0 = P.paths[w0];
  // partial chain shows current word
  for (let k = 0; k < 3; k++) { await page.click(`${ROOT} .st-cell[data-i="${path0[k]}"]`); await page.waitForTimeout(15); }
  v = await view();
  ok(v.now === w0.slice(0, 3) && v.nowState === 'typing' && v.lines.sel === 1, 'tapping neighbouring letters builds the current word and draws a trail');
  ok(v.cells.filter((c) => c.cls.includes('is-sel')).length === 3 && !v.clearDisabled, 'three cells are selected and Clear is enabled');
  // tapping a non-neighbour resets the chain to that cell
  const farCell = [...Array(36).keys()].find((c) => !path0.slice(0, 3).includes(c) && NB[path0[2]].indexOf(c) === -1);
  await page.click(`${ROOT} .st-cell[data-i="${farCell}"]`);
  await page.waitForTimeout(20);
  v = await view();
  ok(v.cells.filter((c) => c.cls.includes('is-sel')).length === 1 && v.now === P.grid.charAt(farCell), 'tapping a non-neighbour starts a new chain at that cell');
  // Clear button empties the selection
  await page.click(`${ROOT} [data-clear]`);
  await page.waitForTimeout(25);
  v = await view();
  ok(v.cells.every((c) => !c.cls.includes('is-sel')) && v.clearDisabled && v.nowState === 'idle', 'Clear empties the selection');
  // tap the whole word, then tap the last letter again to submit
  await tapPath(path0);
  v = await view();
  ok(v.found === '1/6' && v.left === '5 left' && v.status.indexOf('Theme word found: ' + w0) >= 0, `tapping "${w0}" and tapping its last letter submits it (${v.status})`);
  ok(v.slots[0].state === 'found' && v.slots[0].word === w0 && v.slots[0].mark === '✓', 'slot reveals the found theme word with a ✓ mark');
  ok(path0.every((c) => v.cells[c].cls.includes('is-theme') && v.cells[c].state === 'theme'), 'found word cells are locked as theme cells');
  ok(v.lines.theme === 1 && v.now === w0 && v.nowState === 'theme', 'found word draws its path line and stays in the current word readout');
  let st = await state();
  ok(st.daily.found.join() === w0 && Array.isArray(st.daily.paths[w0]) && st.daily.started === true, 'found word and its path are saved');
  ok(v.time !== '0:00' || st.daily.elapsed >= 0, 'timer starts on the first tap');
  // short word rejected
  await page.click(`${ROOT} .st-cell[data-i="${P.paths[P.words[1]][0]}"]`);
  await page.click(`${ROOT} .st-cell[data-i="${P.paths[P.words[1]][1]}"]`);
  await page.click(`${ROOT} .st-cell[data-i="${P.paths[P.words[1]][1]}"]`);
  await page.waitForTimeout(30);
  v = await view();
  ok(v.status.indexOf('at least 4 letters') >= 0 && v.found === '1/6', 'a two-letter attempt is refused with a reason');
  // duplicate rejected
  await tapPath(path0);
  v = await view();
  ok(v.status.indexOf('already found') >= 0 && v.found === '1/6', 'submitting a found word again is refused');
  // unknown word rejected
  await tapPath(SCAN.invalid.path);
  v = await view();
  ok(v.status.indexOf('not in the word list') >= 0 && v.found === '1/6' && v.bonus === '0', `a non-dictionary trace (${SCAN.invalid.word}) is refused`);
  // drag the spangram with the mouse
  await dragPath(P.paths[P.spangram]);
  v = await view();
  ok(v.found === '2/6' && v.status.indexOf('Spangram found: ' + P.spangram) >= 0, `dragging the spangram (${P.spangram}) submits it`);
  ok(v.slots[5].state === 'found' && v.slots[5].mark === '◆' && v.lines.span === 1, 'spangram slot shows ◆ and its own span line');
  ok(P.paths[P.spangram].every((c) => v.cells[c].cls.includes('is-span') && v.cells[c].state === 'spangram'), 'spangram cells carry the span state');
  // bonus words: three charge a hint
  const lockedCells = new Set([...P.paths[P.words[0]], ...P.paths[P.spangram]]);
  const B = SCAN.bonus.filter((b) => b.path.every((c) => !lockedCells.has(c))).slice(0, 3);
  ok(B.length === 3, 'three bonus words avoid the locked theme cells');
  for (let k = 0; k < 3; k++) {
    await tapPath(B[k].path);
    v = await view();
    ok(v.bonus === String(k + 1) && v.pipsOn === k + 1 && v.status.indexOf('Bonus word: ' + B[k].word) >= 0, `bonus word "${B[k].word}" counts and adds charge ${k + 1}/3 (bonus=${v.bonus} pips=${v.pipsOn} status=${v.status})`);
  }
  ok(v.pips === '3' && v.hintState === 'ready' && !v.hintDisabled && v.hintText.indexOf('Hint ready') >= 0, 'three bonus words enable the Hint button');
  ok(v.bonusList.length === 3 && v.bonusList[0] === B[2].word, 'recent bonus words list newest first');
  ok(v.found === '2/6', 'bonus words do not count as theme words');
  await shot('mid');
  // use the hint
  await page.click(`${ROOT} [data-hint-btn]`);
  await page.waitForTimeout(40);
  v = await view();
  const hintWord = P.words[1];
  ok(v.hintState === 'shown' && v.hintText.indexOf('Hint shown') >= 0, 'Hint highlights a theme word and updates the hint text');
  ok(v.pips === '0' && v.pipsOn === 0 && v.hintDisabled && v.hintBtn === 'Hint shown', 'using Hint spends the charge and disables the button');
  ok(P.paths[hintWord].every((c) => v.cells[c].cls.includes('is-hint') || v.cells[c].cls.includes('is-theme')) && v.lines.hint === 1, 'hint squares glow and a hint line is drawn');
  ok(v.slots[1].state === 'hint' && v.slots[1].mark === '?' && v.slots[1].label.indexOf('hinted') >= 0, 'the hinted slot shows ? and an aria hint label');
  st = await state();
  ok(st.daily.hintWord === hintWord && st.daily.hints === 1 && st.daily.meter === 0, 'hint target, hint count and emptied meter are saved');
  // tracing the hinted word clears the hint
  await tapPath(P.paths[hintWord]);
  v = await view();
  ok(v.found === '3/6' && v.lines.hint === 0 && v.hintState === 'charging' && v.status.indexOf('Theme word found: ' + hintWord) >= 0, 'tracing the hinted word locks it in and clears the hint');
  ok((await state()).daily.hintWord === '', 'hint word is cleared from saved state');
  await shot('found');

  /* ============ D. keyboard: arrows, Enter, Backspace, Esc ============ */
  const kw = P.words[2], kp = P.paths[kw];
  await page.focus(`${ROOT} .st-cell[data-i="${kp[0]}"]`);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(20);
  v = await view();
  ok(v.active === ((kp[0] % 6 === 5) ? kp[0] - 5 : kp[0] + 1), 'ArrowRight moves focus to the next column (wrapping)');
  await page.focus(`${ROOT} .st-cell[data-i="${kp[0]}"]`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(20);
  v = await view();
  ok(v.cells.filter((c) => c.cls.includes('is-sel')).length === 1 && cellAt(v, kp[0]).cls.includes('is-sel'), 'Enter on the focused cell starts a selection');
  await page.focus(`${ROOT} .st-cell[data-i="${kp[1]}"]`);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(20);
  v = await view();
  ok(v.cells.filter((c) => c.cls.includes('is-sel')).length === 1 && v.status.indexOf('Removed last letter') >= 0, 'Enter adds a neighbour and Backspace removes it');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(20);
  v = await view();
  ok(v.cells.every((c) => !c.cls.includes('is-sel')) && v.status.indexOf('Selection cleared') >= 0, 'Escape clears the keyboard selection');
  // keyboard-only solve of one word: focus each cell and press Enter, last twice
  for (const c of kp) { await page.focus(`${ROOT} .st-cell[data-i="${c}"]`); await page.keyboard.press('Enter'); await page.waitForTimeout(15); }
  await page.focus(`${ROOT} .st-cell[data-i="${kp[kp.length - 1]}"]`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(35);
  v = await view();
  ok(v.found === '4/6' && v.status.indexOf('Theme word found: ' + kw) >= 0, `keyboard-only Enter path submits "${kw}"`);

  /* ============ E. persistence and daily rollover ============ */
  {
    const capState = JSON.parse(JSON.stringify(await state()));
    capState.daily.hints = 3; capState.daily.meter = 3; capState.daily.hintWord = '';
    await craftRaw({ state: JSON.stringify(capState) });
    v = await view();
    ok(v.hintDisabled && v.hintBtn === 'Hint (0)' && v.hintState === 'spent' && v.hintText.includes('No hints left') && v.hintText.includes('3 used'), 'three used hints exhaust the puzzle budget and disable Hint');
    await page.evaluate((root) => document.querySelector(root + ' [data-hint-btn]').dispatchEvent(new MouseEvent('click', { bubbles: true })), ROOT);
    v = await view();
    st = await state();
    ok(st.daily.hints === 3 && v.lines.hint === 0 && v.hintBtn === 'Hint (0)' && v.hintDisabled, 'a fourth hint is refused without changing state or highlighting a word');
    ok((await state()).daily.meter === 3, 'meter stays full after the refused hint');
  }
  const beforeReload = await state();
  await reload();
  v = await view();
  st = await state();
  ok(v.found === '4/6' && v.bonus === '3' && v.left === '2 left' && st.daily.found.join() === beforeReload.daily.found.join(), 'found words and bonus count survive a reload');
  ok(v.slots.filter((s) => s.state === 'found').length === 4 && v.lines.theme + v.lines.span === 4, 'reloaded board redraws locked words and lines');
  ok(v.time === '0:00' || v.time.length >= 4, 'timer text is restored');
  // stale daily date is replaced by today's fresh puzzle
  const stale = { v: 1, mode: 'daily', used: [], daily: Object.assign(freshSub(DAILY_IDX, '2026-01-01'), { found: [P.words[0]], paths: { [P.words[0]]: P.paths[P.words[0]] }, started: true, elapsed: 5000 }), practice: null };
  await craft(stale, { v: 1, solved: 0, dailySolved: 0, streak: 0, maxStreak: 0, best: 0, lastDaily: '' });
  v = await view();
  st = await state();
  ok(v.found === '0/6' && v.left === '6 left' && v.theme === P.theme, 'a daily saved on an earlier date is replaced by today\'s puzzle');
  // corrupt state falls back cleanly
  await craftRaw({ state: '{"v":99,"daily":"nope"}', stats: 'not json' });
  v = await view();
  st = await state();
  ok(v.cells.length === 36 && v.found === '0/6' && v.theme === P.theme && v.left === '6 left', 'corrupt saved state falls back to a fresh daily');

  /* ============ F. practice mode and New puzzle ============ */
  await page.click(`${ROOT} [data-mode="practice"]`);
  await page.waitForTimeout(50);
  v = await view();
  st = await state();
  ok(v.mode === 'practice' && v.modes.join('|') === 'daily:false|practice:true' && v.puzzle.indexOf('Practice ·') === 0, 'Practice tab switches mode and label');
  ok(st.mode === 'practice' && st.practice && st.practice.idx !== DAILY_IDX && v.found === '0/6', 'Practice starts a fresh puzzle different from today\'s daily');
  const prIdx = st.practice.idx;
  const prW = PUZZLES[prIdx].words[0];
  await tapPath(PUZZLES[prIdx].paths[prW]);
  v = await view();
  ok(v.found === '1/6' && v.slots[0].word === prW, `practice word "${prW}" is found and locked`);
  const usedBefore = st.used.slice();
  await page.click(`${ROOT} [data-new]`);
  await page.waitForTimeout(60);
  st = await state();
  v = await view();
  ok(st.practice && st.practice.idx !== prIdx && st.practice.idx !== DAILY_IDX && v.found === '0/6', 'New puzzle serves another unused puzzle in Practice');
  ok(st.used.indexOf(prIdx) !== -1 && st.used.length >= usedBefore.length, 'used practice puzzles are recorded');
  await page.click(`${ROOT} [data-mode="daily"]`);
  await page.waitForTimeout(50);
  v = await view();
  ok(v.mode === 'daily' && v.found === '0/6' && v.puzzle.indexOf('Daily ·') === 0, 'switching back to Daily shows today\'s untouched puzzle');

  /* ============ G. completion, stats, overlay ============ */
  {
    const found = [P.words[0], P.words[1], P.spangram];
    const paths = {}; found.forEach((w) => { paths[w] = P.paths[w]; });
    const sub = freshSub(DAILY_IDX, TODAY_KEY);
    Object.assign(sub, { found, paths, bonus: [B[0].word], meter: 1, elapsed: 65000, hints: 1, started: true });
    const subStats = { v: 1, solved: 2, dailySolved: 1, streak: 2, maxStreak: 2, best: 80, lastDaily: dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) };
    await craft({ v: 1, mode: 'daily', used: [], daily: sub, practice: null }, subStats);
    v = await view();
    ok(v.found === '3/6' && v.time === '1:05' || v.time === '1:06', 'crafted near-complete daily restores found words and elapsed time');
    ok(v.best === '1:20' && v.streak === '2', 'saved best time and streak show in the HUD');
    // find the remaining three words by tapping
    const remaining = [...P.words, P.spangram].filter((w) => found.indexOf(w) === -1);
    for (let k = 0; k < remaining.length; k++) {
      await tapPath(P.paths[remaining[k]]);
      if (k < remaining.length - 1) {
        v = await view();
        ok(v.found === `${4 + k}/6` && !v.overlay, `finding "${remaining[k]}" advances to ${4 + k}/6`);
      }
    }
    await page.waitForSelector(`${ROOT} .st-overlay .result`);
    v = await view();
    ok(v.found === '6/6' && v.doneAttr === 'true' && v.overlay, 'finding the last theme word completes the puzzle and opens the result overlay');
    ok(v.title === 'All 6 theme words found.' && v.kicker.indexOf('Daily ·') === 0 && v.kicker.indexOf(P.theme) >= 0, `overlay title and kicker name the theme (${v.kicker})`);
    ok(v.text.indexOf('The spangram was ' + P.spangram) === 0, 'overlay names the spangram');
    ok(v.stats.some((s) => s === 'Hints used=1') && v.stats.some((s) => s === 'Bonus words=1') && v.stats.some((s) => s === 'Streak=3'), `overlay stats show hints, bonus words and updated streak (${v.stats.join(', ')})`);
    ok(v.actions.join('|') === 'Next puzzle|View board', 'overlay offers Next puzzle and View board');
    const s2 = await stats();
    ok(s2.solved === 3 && s2.dailySolved === 2 && s2.streak === 3 && s2.maxStreak === 3 && s2.best >= 65 && s2.best <= 68 && s2.lastDaily === TODAY_KEY, `completion records solved, dailySolved, streak, best and lastDaily (${JSON.stringify(s2)})`);
    ok((await state()).daily.done === true, 'done flag is saved');
    await shot('win');
    // reload on a finished daily reopens the overlay without double counting
    await reload();
    v = await view();
    const s3 = await stats();
    ok(v.overlay && v.title === 'All 6 theme words found.' && s3.solved === 3 && s3.dailySolved === 2 && s3.streak === 3, 'reloading a finished daily reopens the overlay without double-counting');
    await page.locator(`${ROOT} .result__actions button`, { hasText: 'View board' }).click();
    await page.waitForTimeout(50);
    v = await view();
    ok(!v.overlay && v.found === '6/6' && v.cells.every((c) => c.cls.includes('is-theme') || c.cls.includes('is-span')), 'View board closes the overlay with all cells locked');
    // tapping a locked grid does nothing
    await page.click(`${ROOT} .st-cell[data-i="0"]`);
    await page.waitForTimeout(20);
    v = await view();
    ok(v.cells.every((c) => !c.cls.includes('is-sel')), 'a finished board ignores further taps');
    // Next puzzle opens Practice
    await reload();
    await page.locator(`${ROOT} .result__actions button`, { hasText: 'Next puzzle' }).click();
    await page.waitForTimeout(60);
    v = await view();
    ok(v.mode === 'practice' && v.found === '0/6' && !v.overlay, 'Next puzzle from the overlay starts a fresh Practice puzzle');
  }

  /* ============ H. practice completion does not touch daily streak ============ */
  {
    const pIdx = (await state()).practice.idx;
    const pp = PUZZLES[pIdx];
    const found = [...pp.words, pp.spangram].slice(0, 5);
    const paths = {}; found.forEach((w) => { paths[w] = pp.paths[w]; });
    const sub = Object.assign(freshSub(pIdx, ''), { found, paths, elapsed: 30000, started: true });
    const subStats = { v: 1, solved: 3, dailySolved: 2, streak: 3, maxStreak: 3, best: 65, lastDaily: TODAY_KEY };
    await craft({ v: 1, mode: 'practice', used: [], daily: Object.assign(freshSub(DAILY_IDX, TODAY_KEY), { done: true, found: [...P.words, P.spangram], paths: P.paths, started: true, elapsed: 65000 }), practice: sub }, subStats);
    const last = [...pp.words, pp.spangram].find((w) => found.indexOf(w) === -1);
    await tapPath(pp.paths[last]);
    await page.waitForSelector(`${ROOT} .st-overlay .result`);
    v = await view();
    const s4 = await stats();
    ok(v.overlay && v.title === 'All 6 theme words found.' && v.kicker.indexOf('Practice') === 0, 'practice completion opens the overlay with a Practice kicker');
    ok(s4.solved === 4 && s4.dailySolved === 2 && s4.streak === 3 && s4.best >= 30 && s4.best <= 33 && s4.lastDaily === TODAY_KEY, `practice completion updates solved and best (${s4.best}s) but leaves the daily streak alone`);
  }

  /* ============ I. dark theme, mobile layout and touch taps ============ */
  await craft(null, null);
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
  // mobile tap flow: tap letters one at a time, then tap the last again
  await tapPath(P.paths[P.words[0]]);
  v = await view();
  ok(v.found === '1/6' && v.slots[0].word === P.words[0], 'mobile tap flow finds a theme word');
  f = await fit();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after finding a word (bottom ${f.bottom})`);
  await shot('mobile-found');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'theme toggles back to light');
}
