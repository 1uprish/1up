// Per-game test module for Sudoku. Runs inside the WIP harness (and `npm run test` on integration).
// Contract: export default async function ({ page, ok, shot, url, slug }) — page is already on the game.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:sudoku:state';
  const BEST = '1up:v1:sudoku:best';
  const CLUES = { easy: 40, medium: 33, hard: 28, expert: 24 };

  /* ---------- independent solver (Node side): bitmask backtracking with MRV, counts up to limit ---------- */
  function countSolutions(str, limit) {
    const g = new Uint8Array(81), rows = new Int32Array(9), cols = new Int32Array(9), boxes = new Int32Array(9);
    for (let i = 0; i < 81; i++) {
      const v = str.charCodeAt(i) - 48;
      if (!(v >= 0 && v <= 9)) return 0;
      g[i] = v;
      if (v > 0) {
        const r = (i / 9) | 0, c = i % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0), bit = 1 << v;
        if ((rows[r] | cols[c] | boxes[b]) & bit) return 0;
        rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      }
    }
    let count = 0;
    const pc = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
    function rec() {
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const r = (i / 9) | 0, c = i % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0);
        const mask = 0x3fe & ~(rows[r] | cols[c] | boxes[b]);
        const n = pc(mask);
        if (!n) return false;
        if (n < bc) { bc = n; best = i; bm = mask; if (n === 1) break; }
      }
      if (best < 0) { count++; return count >= limit; }
      const r = (best / 9) | 0, c = best % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0);
      let m = bm;
      while (m) {
        const bit = m & -m; m ^= bit;
        const v = Math.round(Math.log2(bit));
        g[best] = v; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
        if (rec()) return true;
        g[best] = 0; rows[r] ^= bit; cols[c] ^= bit; boxes[b] ^= bit;
      }
      return false;
    }
    rec();
    return count;
  }
  const clues = (p) => (p.match(/[1-9]/g) || []).length;
  const validComplete = (s) => typeof s === 'string' && /^[1-9]{81}$/.test(s) && countSolutions(s, 1) === 1;
  const consistent = (p, s) => [...p].every((ch, i) => ch === '0' || ch === s[i]);
  const peer = (a, b) => {
    if (a === b) return false;
    const ra = (a / 9) | 0, ca = a % 9, rb = (b / 9) | 0, cb = b % 9;
    return ra === rb || ca === cb || (((ra / 3) | 0) === ((rb / 3) | 0) && ((ca / 3) | 0) === ((cb / 3) | 0));
  };
  const sec = (s) => { const [m, x] = String(s).trim().split(':').map(Number); return m * 60 + x; };

  /* ---------- page helpers ---------- */
  const readState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const readBest = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), BEST);
  /* Stop the running page's interval timers before replacing its saved state, then reload. */
  const writeState = (st) =>
    page.evaluate(({ k, st }) => {
      for (let i = 1; i < 5000; i++) clearInterval(i);
      localStorage.setItem(k, JSON.stringify(st));
    }, { k: KEY, st });
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
  };
  const domCells = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('.gsu__c')).map((b) => ({
        i: +b.dataset.i,
        cls: b.className,
        v: b.querySelector('.gsu__v').textContent,
        notes: b.querySelector('.gsu__n').hidden ? '' : Array.from(b.querySelectorAll('.gsu__n i')).map((x) => x.textContent).join(''),
        label: b.getAttribute('aria-label') || '',
      }))
    );
  const selIdx = () => page.evaluate(() => +document.querySelector('.gsu__c.is-sel').dataset.i);
  const text = (sel) => page.locator(sel).textContent();
  const resultPairs = () =>
    page.$$eval('.result__stat', (els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  const geo = () =>
    page.evaluate(() => {
      const g = document.querySelector('[data-game="sudoku"]').getBoundingClientRect();
      const b = document.querySelector('.gsu__board').getBoundingClientRect();
      const c = document.querySelector('.gsu__c').getBoundingClientRect();
      const k = document.querySelector('.gsu__key').getBoundingClientRect();
      const t = document.querySelector('.gsu__tool').getBoundingClientRect();
      return {
        top: Math.round(g.top + scrollY), bottom: Math.round(g.bottom + scrollY),
        left: Math.round(b.left), right: Math.round(b.right), board: Math.round(b.width),
        cell: +c.width.toFixed(1), key: [Math.round(k.width), Math.round(k.height)], toolH: Math.round(t.height),
        sw: document.documentElement.scrollWidth, iw: window.innerWidth, vh: window.innerHeight,
      };
    });

  /* ================= A. fresh load, generation, difficulty ================= */
  ok((await page.locator('[data-game="sudoku"]').count()) === 1, 'root renders');
  ok((await page.locator('.gsu__c').count()) === 81, '81 cells render');
  let st = await readState();
  ok(st && st.d === 'easy', 'first visit starts on Easy');
  ok(clues(st.p) === 40, `Easy puzzle has 40 clues (${clues(st.p)})`);
  ok(validComplete(st.s) && consistent(st.p, st.s), 'stored solution is a complete valid grid matching the clues');
  ok(countSolutions(st.p, 2) === 1, 'Easy puzzle has exactly one solution');
  let dc = await domCells();
  ok(dc.filter((c) => c.cls.includes('is-given')).length === 40 && dc.filter((c) => c.v !== '').length === 40, 'the 40 givens are rendered');
  ok(dc.every((c, i) => c.v === (st.p[i] === '0' ? '' : st.p[i])), 'given digits match the puzzle');
  ok(dc.filter((c) => c.v === '').every((c) => c.notes === ''), 'no stray pencil marks on a new puzzle');
  ok((await text('[data-best]')) === '–', 'no best time on a fresh profile');
  ok(sec(await text('[data-time]')) <= 1, 'timer starts at 0:00');
  await shot('initial');

  // Difficulty tabs: real clicks respond immediately; the pre-generated puzzle is applied without blocking the click.
  // State must be for the requested difficulty and a fresh puzzle.
  const waitDiff = (d, prevP) => page.waitForFunction(({ k, d, prevP }) => {
    const s = JSON.parse(localStorage.getItem(k) || 'null');
    return !!s && s.d === d && s.p !== prevP;
  }, { k: KEY, d, prevP }, { timeout: 15000 });
  for (const d of ['medium', 'hard', 'expert']) {
    const prevP = (await readState()).p;
    const r = await page.evaluate((d) => {
      const b = document.querySelector(`[data-diff="${d}"]`);
      const t0 = performance.now();
      b.click();
      return { ms: performance.now() - t0, pressed: b.getAttribute('aria-pressed') };
    }, d);
    await waitDiff(d, prevP);
    st = await readState();
    ok(st.d === d && clues(st.p) === CLUES[d], `${d}: generates a ${CLUES[d]}-clue puzzle`);
    ok(validComplete(st.s) && consistent(st.p, st.s), `${d}: clues agree with a complete valid solution`);
    ok(countSolutions(st.p, 2) === 1, `${d}: exactly one solution`);
    ok(r.pressed === 'true', `${d}: tab is pressed`);
    ok(r.ms < 200, `${d}: click responds without waiting for generation (${r.ms.toFixed(1)} ms < 200 ms)`);
    ok((await text('[data-best]')) === '–', `${d}: best shows a dash with no saved time`);
  }

  // Reliability + responsiveness of repeated generation (New puzzle keeps the current difficulty).
  const stress = [];
  for (let i = 0; i < 6; i++) {
    const prevP = (await readState()).p;
    const ms = await page.evaluate(() => {
      const t0 = performance.now();
      document.querySelector('[data-new]').click();
      return performance.now() - t0;
    });
    await waitDiff('expert', prevP);
    stress.push({ ms, st: await readState() });
  }
  ok(stress.every((r) => r.st.d === 'expert' && clues(r.st.p) === 24), 'New puzzle regenerates at the current difficulty (Expert, 24 clues)');
  ok(stress.every((r) => countSolutions(r.st.p, 2) === 1 && validComplete(r.st.s) && consistent(r.st.p, r.st.s)), 'six Expert regenerations are all unique and valid');
  const stressMs = stress.map((r) => r.ms).sort((a, b) => a - b);
  ok(stressMs[3] < 200, `Expert New puzzle click median ${stressMs[3].toFixed(1)} ms over 6 runs (< 200 ms; worst ${stressMs[5].toFixed(1)} ms incl. scheduler noise)`);

  // Timer ticks while the puzzle is open.
  const t1 = await text('[data-time]');
  await page.waitForTimeout(2300);
  const t2 = await text('[data-time]');
  ok(sec(t2) > sec(t1), `timer ticks while playing (${t1.trim()} → ${t2.trim()})`);

  /* ================= B. real input: selection, keyboard, pad, conflicts ================= */
  {
    const prevP = (await readState()).p;
    await page.click('[data-diff="easy"]');
    await waitDiff('easy', prevP);
  }
  st = await readState();
  ok(st.d === 'easy' && clues(st.p) === 40, 'switching back to Easy starts a fresh Easy puzzle');
  ok((await text('[data-diff="easy"]')) !== '' && (await page.locator('[data-diff="easy"]').getAttribute('aria-pressed')) === 'true', 'Easy tab is active');
  ok((await page.locator('[data-diff="expert"]').getAttribute('aria-pressed')) === 'false', 'Expert tab is no longer pressed');

  const A = [...st.p].findIndex((c, i) => c === '0' && ((i / 9) | 0) < 8 && i % 9 < 8);
  const solA = +st.s[A];
  const wrong = (solA % 9) + 1;
  const other = solA === 9 ? 1 : solA + 1;
  const G = [...st.p].findIndex((c) => c !== '0');
  const B = [...st.p].findIndex((c, i) => c === '0' && i !== A && peer(A, i));
  ok(A >= 0 && B >= 0 && solA !== wrong, 'test cells located');

  await page.click(`.gsu__c[data-i="${A}"]`);
  dc = await domCells();
  ok(dc[A].cls.includes('is-sel'), 'clicking a cell selects it');
  ok(dc.filter((c) => c.cls.includes('is-peer')).length === 20, 'selection highlights 20 peer cells');
  ok(dc.filter((c) => c.cls.includes('is-peer')).every((c) => peer(A, c.i)), 'highlighted peers share a row, column or box with the selection');
  ok(dc.filter((c) => c.cls.includes('is-sel')).length === 1, 'exactly one cell is selected');

  await page.keyboard.press('ArrowRight');
  ok((await selIdx()) === A + 1, 'ArrowRight moves the cursor one column right');
  await page.keyboard.press('ArrowDown');
  ok((await selIdx()) === A + 10, 'ArrowDown moves the cursor one row down');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  ok((await selIdx()) === A, 'ArrowLeft and ArrowUp return the cursor');
  ok((await page.evaluate(() => window.scrollY)) === 0, 'arrow keys do not scroll the page');
  await page.keyboard.press('ArrowUp'); // move off A then back by click
  await page.click(`.gsu__c[data-i="${A}"]`);

  // Number pad entry.
  await page.click(`.gsu__pad [data-key="${solA}"]`);
  dc = await domCells();
  ok(dc[A].v === String(solA) && dc[A].cls.includes('is-user') && !dc[A].cls.includes('is-given') && !dc[A].cls.includes('is-bad'), 'number pad enters the correct digit as a player digit');
  ok(dc.filter((c) => c.cls.includes('is-given')).length === 40 && dc.filter((c) => c.cls.includes('is-user')).length === 1, 'player digit is styled apart from givens');
  const sameCells = dc.filter((c) => c.cls.includes('is-same'));
  const copies = dc.filter((c) => c.i !== A && c.v === String(solA)).map((c) => c.i);
  ok(copies.length > 0 && copies.every((i) => dc[i].cls.includes('is-same')) && sameCells.length === copies.length && sameCells.every((c) => c.v === String(solA)), `same-digit highlight marks every copy of ${solA} on the board (${copies.length} cells)`);
  st = await readState();
  ok(st.v[A] === String(solA) && st.v.replace(/[1-9]/g, '').length === 80 - 40, 'entry saved in localStorage');
  ok(!(await page.locator('[data-undo]').isDisabled()), 'Undo enabled after an entry');

  // Undo via button.
  await page.click('[data-undo]');
  dc = await domCells();
  ok(dc[A].v === '' && dc[A].cls.includes('is-sel'), 'Undo removes the entry and keeps the selection');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo is disabled again when history is empty');

  // Wrong digit via keyboard: conflict marking, symbol, mistake counter, status.
  await page.keyboard.press(String(wrong));
  dc = await domCells();
  ok(dc[A].v === String(wrong) && dc[A].cls.includes('is-bad'), 'wrong digit is flagged as a conflict');
  ok((await text('[data-mistakes]')) === '1', 'mistake counter rises to 1');
  const marker = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gsu__c[data-i="${i}"]`), '::after').content, A);
  ok(marker.includes('!'), 'conflict cell shows a "!" marker');
  const badColor = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gsu__c[data-i="${i}"] .gsu__v`)).color, A);
  const goodColor = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gsu__c[data-i="${i}"] .gsu__v`)).color, G);
  ok(badColor !== goodColor, `conflict uses a distinct colour (${badColor} vs ${goodColor})`);
  ok((await text('[data-status]')).includes('Conflict'), 'status announces the conflict');
  ok(dc[A].label.includes('conflict'), 'accessible label reports the conflict');
  ok((await page.locator('.result').count()) === 0, 'no game over on a mistake (relaxed rules)');

  await page.keyboard.press('Backspace');
  ok((await domCells())[A].v === '', 'Backspace erases the selected cell');
  ok((await text('[data-mistakes]')) === '1', 'mistakes stay counted after erasing');
  await page.keyboard.press(String(solA));
  dc = await domCells();
  ok(dc[A].v === String(solA) && !dc[A].cls.includes('is-bad') && (await text('[data-mistakes]')) === '1', 'keyboard enters the correct digit without adding a mistake');
  await page.keyboard.press('Delete');
  ok((await domCells())[A].v === '', 'Delete erases the selected cell');
  await page.keyboard.press('u');
  ok((await domCells())[A].v === String(solA), 'U undoes the erase');
  await page.keyboard.press('u');
  ok((await domCells())[A].v === '', 'second U takes back the earlier digit entry too');

  // Modified keys are ignored.
  await page.keyboard.down('Control');
  await page.keyboard.press(String(solA));
  await page.keyboard.up('Control');
  ok((await domCells())[A].v === '', 'digit pressed with Ctrl is ignored');
  await reload();
  ok((await readState()).u === 0 && (await page.locator('[data-undo]').isDisabled()), 'undo quota persists across reload (0 left)');
  await page.evaluate((k) => { const o = JSON.parse(localStorage.getItem(k)); o.u = 3; localStorage.setItem(k, JSON.stringify(o)); }, KEY);
  await reload();

  /* ================= C. notes, auto-clear, hint, persistence ================= */
  await page.click(`.gsu__c[data-i="${A}"]`);
  await page.keyboard.press('n');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'true', 'N switches notes mode on');
  await page.keyboard.press(String(solA));
  await page.keyboard.press(String(other));
  dc = await domCells();
  const pair = [solA, other].sort((a, b) => a - b).join('');
  ok(dc[A].v === '' && !dc[A].cls.includes('is-user') && dc[A].notes === pair, `notes mode writes pencil marks instead of an answer ("${dc[A].notes}")`);
  ok((await text('[data-mistakes]')) === '1', 'pencil marks do not count as mistakes');
  await page.keyboard.press(String(other));
  ok((await domCells())[A].notes === String(solA), 'pressing a marked digit again removes that pencil mark');
  await page.keyboard.press(String(other));
  ok((await domCells())[A].notes === pair, 'pressing it a third time restores the pencil mark');
  ok(await page.locator(`.gsu__pad [data-key="${solA}"]`).evaluate((b) => b.classList.contains('is-marked')), 'pad marks digits already pencilled in the selected cell');

  // Pad works in notes mode on a peer cell.
  await page.click(`.gsu__c[data-i="${B}"]`);
  await page.click(`.gsu__pad [data-key="${solA}"]`);
  await page.click(`.gsu__pad [data-key="${other}"]`);
  dc = await domCells();
  ok(dc[B].notes === pair, `number pad adds pencil marks in notes mode ("${dc[B].notes}")`);
  ok(dc[A].cls.includes('is-peer') && dc[B].cls.includes('is-sel'), 'selection moves to the peer cell');

  await page.click('[data-notes]');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'Notes button switches notes mode off');
  await page.click(`.gsu__c[data-i="${A}"]`);
  await page.click(`.gsu__pad [data-key="${solA}"]`);
  dc = await domCells();
  ok(dc[A].v === String(solA) && dc[A].notes === '' && dc[A].cls.includes('is-user'), 'placing a digit replaces the pencil marks in that cell');
  ok(dc[B].notes === String(other), `placing a digit auto-clears that digit from peer notes (B notes "${dc[B].notes}")`);
  ok(countSolutions(st.p, 2) === 1, 'solver sanity');

  // Undo restores the cell and the notes the placement wiped.
  await page.click('[data-undo]');
  dc = await domCells();
  ok(dc[A].v === '' && dc[A].notes === pair && dc[B].notes === pair, 'Undo restores the cell and the peer notes it cleared');
  await page.click(`.gsu__c[data-i="${A}"]`);
  await page.click(`.gsu__pad [data-key="${solA}"]`);
  dc = await domCells();
  ok(dc[A].v === String(solA) && dc[B].notes === String(other), 're-placing the digit clears the peer note again');

  // Notes mode cannot overwrite an existing digit.
  await page.keyboard.press('n');
  await page.keyboard.press('5');
  dc = await domCells();
  ok(dc[A].v === String(solA) && dc[A].notes === '' && (await text('[data-status]')).includes('Erase the digit'), 'notes mode refuses to overwrite an existing digit');
  await page.keyboard.press('n');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'notes toggled off again with N');

  // Fresh undo budget for the hint checks.
  await reload();
  // Hint on a given cell: nothing revealed, nothing counted, explained visibly.
  await page.click(`.gsu__c[data-i="${G}"]`);
  await page.click('[data-hint]');
  ok((await text('[data-hints]')) === '0' && (await readState()).hi === 0, 'Hint on a given cell is not counted');
  ok((await page.locator('.toast').count()) > 0, 'Hint on a given cell explains itself with a toast');
  dc = await domCells();
  ok(dc[G].v === st.p[G] && dc[G].cls.includes('is-given'), 'given cell unchanged by Hint');

  // Hint on an empty cell reveals its solution digit and counts.
  let cur = await readState();
  const C = [...cur.p].findIndex((ch, i) => ch === '0' && cur.v[i] === '0' && i !== A && i !== B);
  await page.click(`.gsu__c[data-i="${C}"]`);
  await page.click('[data-hint]');
  dc = await domCells();
  ok(C >= 0 && dc[C].v === cur.s[C] && dc[C].cls.includes('is-user') && !dc[C].cls.includes('is-bad'), 'Hint reveals the solution digit for the selected cell');
  ok((await text('[data-hints]')) === '1', 'hint counter shows 1');
  cur = await readState();
  ok(cur.hi === 1 && cur.h === 1 && cur.v[C] === cur.s[C], 'hint count and hinted flag are persisted');
  await page.click('[data-undo]');
  dc = await domCells();
  ok(dc[C].v === '', 'Undo takes back a hint fill');
  ok((await text('[data-hints]')) === '1' && (await readState()).h === 1, 'an undone hint stays counted and still bars best times');

  // Mid-game persistence across reload: entries, notes, notes mode, timer, selection, counters.
  await page.click(`.gsu__c[data-i="${C}"]`);
  await page.keyboard.press('n');
  await page.keyboard.press('4');
  const before = await readState();
  await page.waitForTimeout(1200);
  await reload();
  st = await readState();
  dc = await domCells();
  ok(st.d === 'easy' && st.p === before.p && st.s === before.s, 'reload restores the same puzzle and difficulty');
  ok(dc[A].v === String(solA) && dc[B].notes === String(other) && dc[C].notes.includes('4'), 'reload restores entries and pencil marks');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'true', 'reload restores notes mode');
  ok((await text('[data-mistakes]')) === '1' && (await text('[data-hints]')) === '1', 'reload restores mistakes and hints');
  ok((await selIdx()) === C, 'reload restores the selected cell');
  ok(st.t >= before.t + 1 && sec(await text('[data-time]')) >= before.t, `reload keeps elapsed time (${before.t}s → ${st.t}s)`);
  ok((await page.locator('.result').count()) === 0, 'no win overlay for an unfinished puzzle');
  await page.keyboard.press('n');

  /* ================= D. wins via crafted near-solved states (same store keys) ================= */
  st = await readState();
  const lastEmpty = [...st.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0).pop();
  const base = { d: 'easy', p: st.p, s: st.s };
  const near = (emptyIdx, extra) => {
    const v = [...base.s];
    emptyIdx.forEach((i) => { v[i] = '0'; });
    return { d: base.d, p: base.p, s: base.s, v: v.join(''), n: Array(81).fill(0), t: 65, mi: 2, hi: 0, h: 0, so: 0, no: 0, sel: emptyIdx[0], ...extra };
  };

  await writeState(near([lastEmpty], {}));
  await reload();
  ok((await page.locator('.result').count()) === 0, 'near-solved state loads without an overlay');
  ok(sec(await text('[data-time]')) >= 65 && sec(await text('[data-time]')) <= 68, `crafted timer resumes at 1:05 (${(await text('[data-time]')).trim()})`);
  ok((await selIdx()) === lastEmpty && (await domCells())[lastEmpty].v === '', 'crafted state selects the single empty cell');
  await page.keyboard.press(st.s[lastEmpty]);
  await page.waitForTimeout(120);
  ok(await page.locator('.result__title').isVisible(), 'win overlay appears when the last cell is filled');
  ok((await text('.result__title')).includes('solved'), 'overlay title confirms the solve');
  let pairs = await resultPairs();
  const stat = (k) => (pairs.find((p) => p[0] === k) || [])[1];
  const winTime = sec(stat('Time'));
  ok(winTime >= 65 && winTime <= 72, `overlay shows the time (${stat('Time')})`);
  ok(stat('Difficulty') === 'Easy' && stat('Mistakes') === '2' && stat('Hints') === '0', 'overlay shows difficulty, mistakes and hints');
  ok((await text('.result__text')).includes('New best time for Easy'), 'clean solve announces a new best time');
  let best = await readBest();
  ok(best && best.easy === winTime && best.medium == null && best.hard == null && best.expert == null, `best time saved for Easy only (${JSON.stringify(best)})`);
  ok((await text('[data-best]')) === stat('Time'), 'HUD best matches the saved best');
  const solvedState = await readState();
  ok(solvedState.so === 1 && solvedState.v === solvedState.s, 'solved state persisted');
  ok((await domCells()).every((c) => c.v !== ''), 'all 81 cells are filled');
  await page.waitForTimeout(1200);
  pairs = await resultPairs();
  ok(stat('Time') === (pairs.find((p) => p[0] === 'Time') || [])[1] && (await readState()).t === solvedState.t, 'timer stops when the puzzle is solved');
  ok((await page.locator('.result__actions .btn--primary').textContent()) === 'Play again', 'primary action is Play again');
  ok((await page.locator('.result__actions .btn--secondary').textContent()).includes('Medium'), 'secondary action offers the next difficulty');
  // Keys must be ignored while the overlay is open.
  await page.keyboard.press('n');
  await page.keyboard.press('ArrowRight');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false' && (await readState()).sel === lastEmpty, 'game keys are ignored while the result overlay is open');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('win');

  // Next difficulty action.
  {
    const prevP = (await readState()).p;
    await page.click('.result__actions .btn--secondary');
    await waitDiff('medium', prevP);
  }
  ok((await page.locator('.result').count()) === 0, 'next-difficulty action closes the overlay');
  st = await readState();
  ok(st.d === 'medium' && clues(st.p) === 33 && countSolutions(st.p, 2) === 1 && st.so === 0, 'next-difficulty action starts a unique Medium puzzle');
  ok((await page.locator('[data-diff="medium"]').getAttribute('aria-pressed')) === 'true', 'Medium tab is active');
  ok(sec(await text('[data-time]')) <= 1 && (await text('[data-mistakes]')) === '0' && (await text('[data-hints]')) === '0', 'HUD resets for the new puzzle');
  ok((await text('[data-best]')) === '–' && (await readBest()).easy === winTime, 'Medium has no best yet; Easy best is kept');

  // Hinted win: two empty cells, hint one, finish the other. No best time may be saved.
  const mEmpties = [...st.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0);
  const E1 = mEmpties[0], E2 = mEmpties[mEmpties.length - 1];
  const hintState = { d: 'medium', p: st.p, s: st.s, v: [...st.s].map((c, i) => (i === E1 || i === E2 ? '0' : c)).join(''), n: Array(81).fill(0), t: 50, mi: 0, hi: 0, h: 0, so: 0, no: 0, sel: E1 };
  await writeState(hintState);
  await reload();
  await page.click('[data-hint]');
  dc = await domCells();
  ok(dc[E1].v === st.s[E1] && (await text('[data-hints]')) === '1' && (await page.locator('.result').count()) === 0, 'Hint on a two-empty puzzle fills one cell without ending the game');
  await page.click(`.gsu__c[data-i="${E2}"]`);
  await page.click(`.gsu__pad [data-key="${st.s[E2]}"]`);
  await page.waitForTimeout(120);
  ok(await page.locator('.result__title').isVisible(), 'finishing after a hint opens the win overlay');
  pairs = await resultPairs();
  ok((pairs.find((p) => p[0] === 'Hints') || [])[1] === '1' && (pairs.find((p) => p[0] === 'Difficulty') || [])[1] === 'Medium', 'overlay reports Medium and one hint');
  ok((await text('.result__text')).includes('does not count'), 'overlay explains that a hinted solve does not set a best time');
  best = await readBest();
  ok(best && best.easy === winTime && best.medium == null, 'hinted solve does not save a Medium best time');
  ok((await text('[data-best]')) === '–', 'HUD best stays empty for Medium after a hinted solve');
  ok((await page.locator('.result__actions .btn--secondary').textContent()).includes('Hard'), 'Medium result offers Hard next');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('win-hinted');

  // Play again keeps difficulty.
  const solvedMedium = (await readState()).p;
  await page.click('.result__actions .btn--primary');
  await waitDiff('medium', solvedMedium);
  st = await readState();
  ok((await page.locator('.result').count()) === 0 && st.d === 'medium' && clues(st.p) === 33 && st.so === 0, 'Play again starts a fresh Medium puzzle');
  ok(countSolutions(st.p, 2) === 1 && (await text('[data-hints]')) === '0' && sec(await text('[data-time]')) <= 1, 'fresh puzzle is unique and HUD counters reset');
  ok(await page.locator('[data-undo]').isDisabled(), 'Undo disabled on the fresh puzzle');
  ok(typeof solvedMedium === 'string' && solvedMedium.length === 81, 'previous Medium puzzle recorded');

  // A clean Medium solve still records a best even though the stored best object has null entries.
  st = await readState();
  const M1 = [...st.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0).pop();
  await writeState({ d: 'medium', p: st.p, s: st.s, v: [...st.s].map((c, i) => (i === M1 ? '0' : c)).join(''), n: Array(81).fill(0), t: 30, mi: 0, hi: 0, h: 0, so: 0, no: 0, sel: M1 });
  await reload();
  await page.keyboard.press(st.s[M1]);
  await page.waitForTimeout(120);
  pairs = await resultPairs();
  ok((await text('.result__text')).includes('New best time for Medium'), 'first clean solve on a new difficulty announces a new best');
  best = await readBest();
  ok(best && best.medium === 30 && best.easy === winTime && best.hard == null && best.expert == null, `best times are saved per difficulty (${JSON.stringify(best)})`);
  ok((await text('[data-best]')) === '0:30', 'HUD best shows the new Medium best (0:30)');
  await page.click('.result__actions .btn--ghost');
  await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0, 'View board closes the Medium result overlay');
  ok((await readState()).di === 1, 'dismissing the result saves the dismissed flag');
  await reload();
  ok((await page.locator('.result').count()) === 0 && (await readState()).so === 1, 'a dismissed result stays closed after reload');

  // Reloading a solved board shows the result again without touching the best time.
  const curS = await readState();
  await writeState({ d: 'easy', p: curS.p, s: curS.s, v: curS.s, n: Array(81).fill(0), t: 83, mi: 1, hi: 0, h: 0, so: 1, no: 0, sel: 0 });
  await reload();
  ok(await page.locator('.result__title').isVisible(), 'reloading a solved puzzle shows the result overlay');
  pairs = await resultPairs();
  ok((pairs.find((p) => p[0] === 'Time') || [])[1] === '1:23', 'solved reload reports the stored time (1:23)');
  ok((await text('.result__text')).includes('Best time for Easy: ' + UPfmt(winTime)), 'solved reload shows the existing best instead of a new one');
  best = await readBest();
  ok(best.easy === winTime, 'solved reload does not overwrite the best time with a slower one');
  await page.click('.result__actions .btn--ghost');
  await page.waitForTimeout(120);
  ok((await page.locator('.result').count()) === 0, 'View board closes the overlay');
  dc = await domCells();
  ok(dc.every((c) => c.v !== '') && dc.filter((c) => c.cls.includes('is-given')).length === clues(curS.p), 'View board shows the completed grid');
  await page.keyboard.press('1');
  ok((await readState()).v === curS.s, 'digits are ignored on a solved board');

  // Corrupt saved state is discarded safely.
  await page.evaluate((k) => {
    for (let i = 1; i < 5000; i++) clearInterval(i);
    localStorage.setItem(k, JSON.stringify({ d: 'easy', p: '123', s: 'x', v: 5, n: [] }));
  }, KEY);
  await reload();
  st = await readState();
  ok(st && st.d === 'easy' && clues(st.p) === 40 && countSolutions(st.p, 2) === 1, 'corrupt saved state is replaced with a fresh unique Easy puzzle');
  ok((await domCells()).filter((c) => c.cls.includes('is-given')).length === 40, 'fresh grid rendered after corrupt state');

  // Hint limit: 3 per puzzle, then disabled and rejected; persisted across reload.
  {
    const empties = [...st.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0);
    const hs = empties.slice(0, 5);
    await writeState({ d: 'easy', p: st.p, s: st.s, v: [...st.s].map((c, i) => (hs.includes(i) ? '0' : c)).join(''), n: Array(81).fill(0), t: 20, mi: 0, hi: 0, h: 0, so: 0, no: 0, sel: hs[0] });
    await reload();
    ok((await text('[data-hint]')).trim() === 'Hint (3)' && !(await page.locator('[data-hint]').isDisabled()), 'Hint starts with three per puzzle');
    await page.click('[data-hint]');
    ok((await text('[data-hints]')) === '1' && (await text('[data-hint]')).trim() === 'Hint (2)', 'first hint fills the selected cell and shows two left');
    await page.click(`.gsu__c[data-i="${hs[1]}"]`); await page.click('[data-hint]');
    await page.click(`.gsu__c[data-i="${hs[2]}"]`); await page.click('[data-hint]');
    dc = await domCells();
    ok(dc[hs[0]].v === st.s[hs[0]] && dc[hs[1]].v === st.s[hs[1]] && dc[hs[2]].v === st.s[hs[2]] && (await text('[data-hints]')) === '3', 'three hints fill three cells and count three');
    ok(await page.locator('[data-hint]').isDisabled() && (await text('[data-hint]')).trim() === 'Hint (0)' && (await page.locator('[data-hint]').getAttribute('aria-label')).includes('no hints left'), 'Hint disables at the three-hint limit');
    await page.click(`.gsu__c[data-i="${hs[3]}"]`);
    await page.evaluate(() => document.querySelector('[data-hint]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    dc = await domCells();
    ok(dc[hs[3]].v === '' && (await readState()).hi === 3 && (await text('[data-hints]')) === '3', 'extra hint clicks are refused at the limit');
    await reload();
    ok(await page.locator('[data-hint]').isDisabled() && (await text('[data-hint]')).trim() === 'Hint (0)' && (await text('[data-hints]')) === '3' && (await readState()).hi === 3, 'spent hint allowance and disabled state survive reload');
    ok((await readState()).h === 1, 'hinted flag stays set after reload');
  }

  /* ================= E. layout, themes, mobile ================= */
  // Craft a readable mid-game state for the screenshots (correct entries, one conflict, notes, selection).
  st = await readState();
  const es = [...st.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0);
  const midV = [...st.p];
  es.slice(0, 5).forEach((i, k) => { midV[i] = k === 3 ? String((+st.s[i] % 9) + 1) : st.s[i]; });
  const midN = Array(81).fill(0);
  es.slice(5, 11).forEach((i, k) => { midN[i] = (1 << ((k % 9) + 1)) | (1 << (((k + 2) % 9) + 1)) | (1 << (+st.s[i])); });
  const mid = { d: 'easy', p: st.p, s: st.s, v: midV.join(''), n: midN, t: 134, mi: 1, hi: 1, h: 1, so: 0, no: 0, sel: es[7] };

  await page.setViewportSize({ width: 1280, height: 800 });
  await writeState(mid);
  await reload();
  dc = await domCells();
  ok(dc.filter((c) => c.cls.includes('is-bad')).length === 1 && dc.filter((c) => c.cls.includes('is-user')).length === 5, 'mid-game state renders five entries and one conflict');
  ok(dc.filter((c) => c.notes !== '').length === 6, 'mid-game state renders six pencilled cells');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('midgame');
  let g = await geo();
  console.log(`  geo desktop 1280x800: ${JSON.stringify(g)}`);
  ok(g.sw <= g.iw, '1280×800: no horizontal overflow');
  ok(g.bottom <= 800, `1280×800: whole game fits above the fold (bottom ${g.bottom}px)`);
  ok(g.cell >= 36, `1280×800: cells are at least 36px (${g.cell}px)`);
  ok(g.key[0] >= 34 && g.key[1] >= 36, `1280×800: pad keys are comfortable (${g.key.join('×')})`);

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme toggles on');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('dark');

  await page.setViewportSize({ width: 390, height: 844 });
  await reload();
  g = await geo();
  console.log(`  geo mobile 390x844: ${JSON.stringify(g)}`);
  ok(g.sw <= g.iw, `390×844: no horizontal overflow (${g.sw} ≤ ${g.iw})`);
  ok(g.bottom <= 844, `390×844: grid, pad and tools fit above the fold (bottom ${g.bottom}px)`);
  ok(g.left >= 0 && g.right <= 390, `390×844: grid stays inside the viewport (${g.left}–${g.right})`);
  ok(g.cell >= 30, `390×844: cells remain tappable (${g.cell}px)`);
  ok(g.key[0] >= 44 && g.key[1] >= 36, `390×844: pad keys are at least 44×36 (${g.key.join('×')})`);
  ok(g.toolH >= 36, `390×844: tool buttons are at least 36px tall (${g.toolH}px)`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('mobile-dark');

  // Touch-style interaction at mobile width (mouse click events use the same handler).
  await page.click(`.gsu__c[data-i="${es[12]}"]`);
  await page.click(`.gsu__pad [data-key="${st.s[es[12]]}"]`);
  dc = await domCells();
  ok(dc[es[12]].v === st.s[es[12]] && dc[es[12]].cls.includes('is-user'), 'cell tap + pad tap enters a digit on mobile');
  await page.click('[data-notes]');
  await page.click('.gsu__pad [data-key="7"]');
  ok((await domCells())[es[12]].v === st.s[es[12]] && (await text('[data-status]')).includes('Erase the digit'), 'mobile notes button works');
  await page.click('[data-notes]');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'mobile notes button toggles back off');

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'light theme toggles back on');
  g = await geo();
  ok(g.sw <= g.iw && g.bottom <= 844, '390×844 light: still no overflow and inside the first screen');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('mobile');

  // Mobile win overlay: crafted one-away state, then check the result panel fits the phone viewport.
  const mBase = await readState();
  const MW = [...mBase.p].map((ch, i) => (ch === '0' ? i : -1)).filter((i) => i >= 0).pop();
  await writeState({ d: 'easy', p: mBase.p, s: mBase.s, v: [...mBase.s].map((c, i) => (i === MW ? '0' : c)).join(''), n: Array(81).fill(0), t: 92, mi: 1, hi: 0, h: 0, so: 0, no: 0, sel: MW });
  await reload();
  await page.keyboard.press(mBase.s[MW]);
  await page.waitForTimeout(150);
  ok(await page.locator('.result__title').isVisible(), '390×844: win overlay appears after the last digit');
  const rb = await page.evaluate(() => {
    const p = document.querySelector('.result__panel').getBoundingClientRect();
    return { top: Math.round(p.top), bottom: Math.round(p.bottom), left: Math.round(p.left), right: Math.round(p.right), sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  console.log(`  mobile result panel: ${JSON.stringify(rb)}`);
  ok(rb.sw <= rb.iw && rb.left >= 0 && rb.right <= 390 && rb.top >= 0 && rb.bottom <= 844, '390×844: result panel fits inside the viewport');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('mobile-win');
  await page.click('.result__actions .btn--ghost');
  await page.waitForTimeout(100);
  ok((await page.locator('.result').count()) === 0 && (await domCells()).every((c) => c.v !== ''), '390×844: View board reveals the completed grid');

  // 1360×900 sanity after resizing back.
  await page.setViewportSize({ width: 1360, height: 900 });
  await reload();
  g = await geo();
  ok(g.sw <= g.iw && g.bottom <= 900, `1360×900: fits above the fold (bottom ${g.bottom}px)`);

  function UPfmt(s) { return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
}
