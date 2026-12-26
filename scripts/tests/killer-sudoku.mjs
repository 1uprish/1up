// Per-game test module for Killer Sudoku. Runs inside the WIP harness (and `npm run test` on integration).
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:killer-sudoku:state';
  const BEST = '1up:v1:killer-sudoku:best';

  /* ---------- independent Node-side helpers ---------- */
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
  const validComplete = (s) => typeof s === 'string' && /^[1-9]{81}$/.test(s) && countSolutions(s, 1) === 1;
  const nbrs = (i) => { const r = (i / 9) | 0, c = i % 9, a = []; if (r > 0) a.push(i - 9); if (r < 8) a.push(i + 9); if (c > 0) a.push(i - 1); if (c < 8) a.push(i + 1); return a; };
  const peer = (a, b) => a !== b && (((a / 9) | 0) === ((b / 9) | 0) || a % 9 === b % 9 || ((((a / 9) | 0) / 3 | 0) === (((b / 9) | 0) / 3 | 0) && ((a % 9) / 3 | 0) === ((b % 9) / 3 | 0)));
  const sec = (s) => { const [m, x] = String(s).trim().split(':').map(Number); return m * 60 + x; };
  const fmtT = (s) => Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  const cageInfo = (st) => {
    const owner = new Int8Array(81).fill(-1), top = new Uint8Array(81);
    st.cg.forEach((cg, ci) => cg.c.forEach((c) => { owner[c] = ci; }));
    st.cg.forEach((cg, ci) => { top[Math.min(...cg.c)] = 1; });
    return { owner, top };
  };
  const puzzleErrors = (st) => {
    const errs = [];
    if (!st || typeof st !== 'object') return ['no saved state'];
    if (!validComplete(st.s)) errs.push('solution is not a complete valid Sudoku');
    if (typeof st.v !== 'string' || !/^[0-9]{81}$/.test(st.v)) errs.push('values malformed');
    if (!Array.isArray(st.n) || st.n.length !== 81) errs.push('notes malformed');
    if (!Array.isArray(st.cg)) { errs.push('no cages'); return errs; }
    const seen = new Array(81).fill(0);
    st.cg.forEach((cg, ci) => {
      const cs = cg.c, sum = cg.s;
      if (!Array.isArray(cs) || cs.length < 1 || cs.length > 5) { errs.push(`cage ${ci} bad size`); return; }
      if (!Number.isInteger(sum) || sum < 1 || sum > 45) errs.push(`cage ${ci} bad sum`);
      let tot = 0, digs = 0;
      const set = new Set(cs);
      for (const c of cs) {
        if (!Number.isInteger(c) || c < 0 || c > 80) { errs.push(`cage ${ci} bad cell`); return; }
        seen[c]++; tot += +st.s[c];
        const bit = 1 << +st.s[c];
        if (digs & bit) errs.push(`cage ${ci} repeats a digit in the solution`);
        digs |= bit;
      }
      if (new Set(cs).size !== cs.length) errs.push(`cage ${ci} lists a cell twice`);
      const q = [cs[0]], vis = new Set(q);
      while (q.length) { const c = q.pop(); for (const nb of nbrs(c)) if (set.has(nb) && !vis.has(nb)) { vis.add(nb); q.push(nb); } }
      if (vis.size !== cs.length) errs.push(`cage ${ci} is not edge-connected`);
      if (tot !== sum) errs.push(`cage ${ci} sum ${sum} does not match solution total ${tot}`);
    });
    if (seen.some((x) => x !== 1)) errs.push('cells are not partitioned exactly once');
    return errs;
  };
  const profileErrors = (st, diff) => {
    const cages = st.cg, n = cages.length, singles = cages.filter((c) => c.c.length === 1).length, big = cages.filter((c) => c.c.length >= 4).length, e = [];
    if (diff === 'easy') { if (n < 34 || n > 42) e.push(`cages ${n}`); if (singles < 5 || singles > 10) e.push(`singles ${singles}`); }
    if (diff === 'medium') { if (n < 25 || n > 31) e.push(`cages ${n}`); if (singles < 1 || singles > 4) e.push(`singles ${singles}`); }
    if (diff === 'hard') { if (n < 19 || n > 25) e.push(`cages ${n}`); if (singles !== 0) e.push(`singles ${singles}`); if (big * 3 < n * 2) e.push(`big cages ${big}/${n}`); }
    return e;
  };
  const borderErrors = (dc, owner) => {
    const errs = [], has = (i, k) => dc[i].cls.split(' ').includes(k);
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      if (c === 0 && has(i, 'bd-l')) errs.push(`outer left ${i}`);
      if (r === 0 && has(i, 'bd-t')) errs.push(`outer top ${i}`);
      if (has(i, 'bd-r') || has(i, 'bd-b')) errs.push(`unexpected right/bottom class ${i}`);
      if (c < 8) {
        const j = i + 1, diff = owner[i] !== owner[j];
        if (has(i, 'bd-r') && has(j, 'bd-l')) errs.push(`double edge ${i}-${j}`);
        if (diff !== (has(i, 'bd-r') || has(j, 'bd-l'))) errs.push(`right edge ${i}-${j}`);
      }
      if (r < 8) {
        const j = i + 9, diff = owner[i] !== owner[j];
        if (has(i, 'bd-b') && has(j, 'bd-t')) errs.push(`double edge ${i}-${j}`);
        if (diff !== (has(i, 'bd-b') || has(j, 'bd-t'))) errs.push(`bottom edge ${i}-${j}`);
      }
    }
    return errs;
  };
  const swapDigits = (s, a, b) => [...s].map((ch) => (+ch === a ? String(b) : +ch === b ? String(a) : ch));

  /* ---------- page helpers ---------- */
  const readState = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const readBest = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), BEST);
  const waitCg = (d, prevCg) => page.waitForFunction(({ k, d, prevCg }) => {
    const s = JSON.parse(localStorage.getItem(k) || 'null');
    return !!s && s.d === d && JSON.stringify(s.cg) !== prevCg;
  }, { k: KEY, d, prevCg }, { timeout: 15000 });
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
      Array.from(document.querySelectorAll('.gki__c')).map((b) => ({
        i: +b.dataset.i,
        cls: b.className,
        v: b.querySelector('.gki__v').textContent,
        notes: b.querySelector('.gki__n').hidden ? '' : Array.from(b.querySelectorAll('.gki__n i')).map((x) => x.textContent).join(''),
        sum: b.querySelector('.gki__s').textContent,
        label: b.getAttribute('aria-label') || '',
      }))
    );
  const selIdx = () => page.evaluate(() => +document.querySelector('.gki__c.is-sel').dataset.i);
  const text = (sel) => page.locator(sel).textContent();
  const resultPairs = () => page.$$eval('.result__stat', (els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  const geo = () =>
    page.evaluate(() => {
      const g = document.querySelector('[data-game="killer-sudoku"]').getBoundingClientRect();
      const b = document.querySelector('.gki__board').getBoundingClientRect();
      const c = document.querySelector('.gki__c').getBoundingClientRect();
      const k = document.querySelector('.gki__key').getBoundingClientRect();
      const t = document.querySelector('.gki__tool').getBoundingClientRect();
      return { top: Math.round(g.top + scrollY), bottom: Math.round(g.bottom + scrollY), left: Math.round(b.left), right: Math.round(b.right), board: Math.round(b.width), cell: +c.width.toFixed(1), key: [Math.round(k.width), Math.round(k.height)], toolH: Math.round(t.height), sw: document.documentElement.scrollWidth, iw: window.innerWidth };
    });
  async function gotoDiff(d, fresh) {
    const cur = await readState();
    if (!cur || cur.d !== d) {
      const prevCg = cur ? JSON.stringify(cur.cg) : '';
      await page.click(`[data-diff="${d}"]`);
      await waitCg(d, prevCg);
      return;
    }
    if (fresh) {
      const prevCg = JSON.stringify(cur.cg);
      await page.click('[data-new]');
      await waitCg(d, prevCg);
    }
  }

  /* ================= A. fresh load: generated puzzle, cages, borders, sums ================= */
  ok((await page.locator('[data-game="killer-sudoku"]').count()) === 1, 'root renders');
  ok((await page.locator('.gki__c').count()) === 81, '81 cells render');
  let st = await readState();
  ok(st && st.d === 'easy', 'first visit starts on Easy');
  ok(puzzleErrors(st).length === 0, `Easy puzzle is valid: cages partition all 81 cells, are connected, sizes 1-5, no repeated digit, sums match the solution${puzzleErrors(st).length ? ' — ' + puzzleErrors(st).join('; ') : ''}`);
  let fe = profileErrors(st, 'easy');
  const singlesE = st.cg.filter((c) => c.c.length === 1).length;
  ok(fe.length === 0, `Easy matches its heuristic: 34-42 cages, 5-10 single-cell cages (${st.cg.length} cages, ${singlesE} singles)${fe.length ? ' — ' + fe.join('; ') : ''}`);
  let dc = await domCells();
  let info = cageInfo(st);
  ok(st.v === '0'.repeat(81) && dc.every((c) => c.v === '' && c.notes === ''), 'fresh grid is empty with no stray marks');
  ok(dc.filter((c) => c.sum !== '').length === st.cg.length && st.cg.every((cg) => dc[Math.min(...cg.c)].sum === String(cg.s) && dc[Math.min(...cg.c)].cls.includes('has-sum')), 'every cage sum is printed in its top-left cell');
  let be = borderErrors(dc, info.owner);
  ok(be.length === 0, `dashed cage borders follow every cage edge and only those edges${be.length ? ' — ' + be.slice(0, 3).join('; ') : ''}`);
  ok((await text('[data-filled]')) === '0/81' && (await text('[data-cages]')) === `0/${st.cg.length}`, 'HUD starts at 0/81 cells and 0 cages complete');
  ok((await text('[data-best]')) === '–' && sec(await text('[data-time]')) <= 1, 'timer and best start empty');
  ok((await page.locator('[data-diff="easy"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('.gki__tab').count()) === 3, 'three difficulty tabs, Easy active');
  await shot('initial');

  /* ================= B. difficulty profiles, generation speed, reliability ================= */
  const stats = {};
  for (const d of ['medium', 'hard']) {
    const prevCg = JSON.stringify((await readState()).cg);
    const r = await page.evaluate((d) => {
      const b = document.querySelector(`[data-diff="${d}"]`);
      const t0 = performance.now();
      b.click();
      return { ms: performance.now() - t0, pressed: b.getAttribute('aria-pressed') };
    }, d);
    await waitCg(d, prevCg);
    st = await readState();
    const pe = puzzleErrors(st);
    fe = profileErrors(st, d);
    stats[d] = [st.cg.length, st.cg.filter((c) => c.c.length === 1).length];
    ok(st.d === d && pe.length === 0, `${d}: valid cage partition, connected cages of 1-5 cells, sums match the solution (${st.cg.length} cages)${pe.length ? ' — ' + pe.join('; ') : ''}`);
    ok(fe.length === 0, `${d}: difficulty heuristic holds (${st.cg.length} cages, ${stats[d][1]} singles)${fe.length ? ' — ' + fe.join('; ') : ''}`);
    ok(r.pressed === 'true' && r.ms < 200, `${d}: tab pressed, click responds in ${r.ms.toFixed(1)} ms (< 200 ms)`);
    dc = await domCells();
    info = cageInfo(st);
    ok(borderErrors(dc, info.owner).length === 0 && dc.filter((c) => c.sum !== '').length === st.cg.length && st.cg.every((cg) => dc[Math.min(...cg.c)].sum === String(cg.s)), `${d}: cage borders and sum labels rendered correctly`);
    ok((await text('[data-cages]')) === `0/${st.cg.length}`, `${d}: HUD cage counter matches the new puzzle`);
  }
  for (const [d, n] of [['hard', 8], ['medium', 6], ['easy', 6]]) {
    await gotoDiff(d, false);
    const runs = [];
    for (let i = 0; i < n; i++) {
      const prevCg = JSON.stringify((await readState()).cg);
      const ms = await page.evaluate(() => {
        const t0 = performance.now();
        document.querySelector('[data-new]').click();
        return performance.now() - t0;
      });
      await waitCg(d, prevCg);
      runs.push({ ms, st: await readState() });
    }
    const bad = runs.filter((r) => r.st.d !== d || puzzleErrors(r.st).length || profileErrors(r.st, d).length);
    const msSorted = runs.map((r) => r.ms).sort((a, b) => a - b);
    const medMs = msSorted[Math.floor(n / 2)], maxMs = msSorted[n - 1];
    ok(bad.length === 0, `${d}: ${n} consecutive New puzzle generations all pass partition, sum, no-repeat and heuristic checks`);
    ok(medMs < 200, `${d}: median New puzzle click time over ${n} runs is ${medMs.toFixed(1)} ms (< 200 ms; worst ${maxMs.toFixed(1)} ms incl. scheduler pauses)`);
    stats[d + 'Range'] = [Math.min(...runs.map((r) => r.st.cg.length)), Math.max(...runs.map((r) => r.st.cg.length))];
  }
  console.log('  cage stats:', JSON.stringify(stats));
  const t1 = await text('[data-time]');
  await page.waitForTimeout(2300);
  const t2 = await text('[data-time]');
  ok(sec(t2) > sec(t1), `timer ticks while playing (${t1.trim()} → ${t2.trim()})`);

  /* ================= C. real play: selection, cage highlight, pad, conflicts, notes, check ================= */
  // Already on a fresh Easy puzzle from the loop above; clicking the active tab is intentionally a no-op.
  st = await readState();
  info = cageInfo(st);
  ok(st.d === 'easy' && puzzleErrors(st).length === 0 && (await domCells()).every((c) => c.v === ''), 'switching to Easy starts a fresh empty Easy puzzle');
  const multi = st.cg.map((c, i) => ({ i, c })).filter((x) => x.c.c.length >= 2).sort((a, b) => b.c.c.length - a.c.c.length)[0];
  const K = multi.c.c.slice().sort((a, b) => a - b);
  const A = K[0], mates = K.slice(1);

  await page.click(`.gki__c[data-i="${A}"]`);
  dc = await domCells();
  ok(dc[A].cls.includes('is-sel') && dc.filter((c) => c.cls.includes('is-sel')).length === 1, 'clicking a cell selects it');
  ok(mates.every((m) => dc[m].cls.includes('is-cage')) && dc.filter((c) => c.cls.includes('is-cage')).length === mates.length, `selecting a cell highlights its whole cage (${mates.length} cage mates)`);
  const peerSet = new Set();
  for (let j = 0; j < 81; j++) if (peer(A, j)) peerSet.add(j);
  const expectPeer = [...peerSet].filter((j) => !K.includes(j));
  ok(dc.every((c) => c.i === A || K.includes(c.i) || !(c.cls.includes('is-cage') || c.cls.includes('is-peer')) || peerSet.has(c.i)), 'no cell outside the cage or its row, column and box is highlighted');
  ok(dc.filter((c) => c.cls.includes('is-peer')).length === expectPeer.length && expectPeer.every((j) => dc[j].cls.includes('is-peer')), `row, column and box peers outside the cage are highlighted (${expectPeer.length})`);

  const rA = (A / 9) | 0, cA = A % 9, arrows = [];
  if (cA < 8) arrows.push(['ArrowRight', A + 1, 'ArrowLeft']); if (cA > 0) arrows.push(['ArrowLeft', A - 1, 'ArrowRight']);
  if (rA < 8) arrows.push(['ArrowDown', A + 9, 'ArrowUp']); if (rA > 0) arrows.push(['ArrowUp', A - 9, 'ArrowDown']);
  let arrowOk = true;
  for (const [key, to, back] of arrows) {
    await page.keyboard.press(key);
    const d2 = await domCells(), m2 = st.cg[info.owner[to]].c.filter((x) => x !== to);
    if ((await selIdx()) !== to || d2.filter((x) => x.cls.includes('is-cage')).length !== m2.length || !m2.every((m) => d2[m].cls.includes('is-cage'))) arrowOk = false;
    await page.keyboard.press(back);
    if ((await selIdx()) !== A) arrowOk = false;
  }
  ok(arrowOk && arrows.length >= 2, `arrow keys move the cursor and the cage highlight follows (${arrows.map((a) => a[0]).join(', ')})`);
  ok((await page.evaluate(() => window.scrollY)) === 0, 'arrow keys do not scroll the page');

  // Pad entry + undo.
  const sA = +st.s[A];
  await page.click(`.gki__pad [data-key="${sA}"]`);
  dc = await domCells();
  ok(dc[A].v === String(sA) && dc[A].cls.includes('is-sel') && !dc[A].cls.includes('is-bad'), 'number pad places the digit in the selected cell');
  ok((await text('[data-filled]')) === '1/81' && (await text('[data-cages]')).startsWith('0/') && !(await page.locator('[data-undo]').isDisabled()), 'HUD filled count rises, incomplete cage not counted, Undo enabled');
  let cur = await readState();
  ok(cur.v[A] === String(sA) && cur.v.replace(/0/g, '').length === 1, 'entry saved in localStorage');
  await page.click('[data-undo]');
  dc = await domCells();
  ok(dc[A].v === '' && (await text('[data-filled]')) === '0/81' && (await page.locator('[data-undo]').isDisabled()), 'Undo removes the entry and disables again');

  // Duplicate in a row: both cells flagged, "!" marker, no game over.
  const P = 0, Q = 1, dP = +st.s[P];
  await page.click(`.gki__c[data-i="${P}"]`);
  await page.keyboard.press(String(dP));
  dc = await domCells();
  ok(dc[P].v === String(dP) && !dc[P].cls.includes('is-bad') && !dc[Q].cls.includes('is-bad'), 'a digit with no duplicate is not flagged');
  await page.click(`.gki__c[data-i="${Q}"]`);
  await page.keyboard.press(String(dP));
  dc = await domCells();
  ok(dc[P].cls.includes('is-bad') && dc[Q].cls.includes('is-bad') && dc.filter((c) => c.cls.includes('is-bad')).length === 2, 'a repeated digit flags both conflicting cells');
  const bang = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gki__c[data-i="${i}"]`), '::after').content, Q);
  ok(bang.includes('!'), 'conflicting cells show a "!" symbol');
  const cleanIdx = dc.find((c) => !c.cls.includes('is-bad') && !c.cls.includes('is-sumbad')).i;
  const badColor = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gki__c[data-i="${i}"] .gki__v`)).color, Q);
  const okColor = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gki__c[data-i="${i}"] .gki__v`)).color, cleanIdx);
  ok(badColor !== okColor, `conflict digits use a distinct colour (${badColor} vs ${okColor})`);
  ok((await text('[data-status]')).includes('Conflict') && dc[Q].label.includes('conflict') && (await page.locator('.result').count()) === 0, 'status and label announce the conflict; no game over');
  await page.click('[data-check]');
  ok((await text('[data-status]')).includes('to fix') && (await text('[data-status]')).includes('conflicting cell'), 'Check reports the conflicting cells');
  await page.keyboard.press('Backspace');
  dc = await domCells();
  ok(dc[Q].v === '' && !dc[P].cls.includes('is-bad') && (await text('[data-filled]')) === '1/81', 'erasing the duplicate clears the conflict on both cells');
  await page.keyboard.press('u');
  ok((await domCells())[Q].v === String(dP) && (await domCells())[P].cls.includes('is-bad'), 'U restores the erased entry and its conflict');
  await page.keyboard.press('u'); await page.keyboard.press('u');
  dc = await domCells();
  ok(dc[Q].v === '' && dc[P].v === String(dP) && !dc[P].cls.includes('is-bad') && (await page.locator('[data-undo]').isDisabled()) && (await page.locator('[data-undo]').getAttribute('data-undo-left')) === '0', 'third undo removes the duplicate and hits the 3-undo limit');
  await page.keyboard.down('Control');
  await page.keyboard.press('5');
  await page.keyboard.up('Control');
  ok((await text('[data-filled]')) === '1/81', 'a digit pressed with Ctrl held is ignored');

  // No-repeat-inside-a-cage rule on a cage with two non-peer cells (crafted from a generated layout).
  let pairState = null, pair = null;
  for (let i = 0; i < 18 && !pair; i++) {
    if (i > 0) {
      const want = ['medium', 'hard', 'easy'][i % 3];
      await gotoDiff(want, true);
    }
    const cand = await readState();
    for (const cg of cand.cg) {
      for (let x = 0; x < cg.c.length && !pair; x++) for (let y = x + 1; y < cg.c.length; y++) if (!peer(cg.c[x], cg.c[y])) { pairState = cand; pair = [cg.c[x], cg.c[y]]; break; }
    }
  }
  ok(!!pair, 'found a generated cage holding two cells that share no row, column or box');
  if (pair) {
    const [na, nb] = pair, dd = +pairState.s[nb], v = Array(81).fill('0');
    v[nb] = String(dd);
    await writeState({ d: pairState.d, s: pairState.s, cg: pairState.cg, v: v.join(''), n: Array(81).fill(0), t: 40, so: 0, no: 0, sel: na });
    await reload();
    dc = await domCells();
    ok(dc[nb].v === String(dd) && !dc[na].cls.includes('is-bad') && !dc[nb].cls.includes('is-bad'), 'crafted single entry loads clean');
    await page.keyboard.press(String(dd));
    dc = await domCells();
    ok(dc[na].v === String(dd) && dc[na].cls.includes('is-bad') && dc[nb].cls.includes('is-bad'), 'repeating a digit inside one cage flags both cells even with no row, column or box clash');
    ok((await text('[data-status]')).includes('Conflict') && (await text('[data-filled]')) === '2/81', 'cage duplicate is reported as a conflict');
    await page.keyboard.press('Backspace');
    dc = await domCells();
    ok(dc[na].v === '' && !dc[na].cls.includes('is-bad') && !dc[nb].cls.includes('is-bad'), 'erasing clears the cage duplicate');
  }

  // Over-total cage: cells tinted, sum turns red with "≠".
  await gotoDiff('easy', true);
  st = await readState();
  const low = st.cg.map((c, i) => ({ i, c })).filter((x) => x.c.c.length >= 2).sort((a, b) => a.c.s - b.c.s)[0];
  const KS = low.c.c.slice().sort((a, b) => a - b), S = low.c.s;
  await page.click(`.gki__c[data-i="${KS[0]}"]`);
  await page.click('.gki__pad [data-key="9"]');
  await page.click(`.gki__c[data-i="${KS[1]}"]`);
  await page.click('.gki__pad [data-key="8"]');
  dc = await domCells();
  ok(S <= 16 && KS.every((c) => dc[c].cls.includes('is-sumbad')) && dc.filter((c) => c.cls.includes('is-sumbad')).length === KS.length, `cage pushed past its total (${S} with 9 + 8) marks all its cells`);
  const neq = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gki__c[data-i="${i}"] .gki__s`), '::after').content, KS[0]);
  const errCol = await page.evaluate((i) => getComputedStyle(document.querySelector(`.gki__c[data-i="${i}"] .gki__s`)).color, KS[0]);
  const sumCol = await page.evaluate(() => getComputedStyle(document.querySelector('.gki__c.has-sum:not(.is-sumbad) .gki__s')).color);
  ok(neq.includes('≠') && errCol !== sumCol, `wrong-sum cage shows "≠" and a different colour (${errCol} vs ${sumCol})`);
  ok((await text('[data-cages]')).startsWith('0/') && (await page.locator('.result').count()) === 0, 'over-total cage is not counted complete and nothing ends the game');
  await page.click('[data-undo]'); await page.click('[data-undo]');
  dc = await domCells();
  ok(dc.filter((c) => c.cls.includes('is-sumbad')).length === 0 && (await text('[data-filled]')) === '0/81', 'undo clears the over-total marking');

  // Single-cell cage: filling it completes the cage; Check reports clean progress.
  const one = st.cg.findIndex((c) => c.c.length === 1), U = st.cg[one].c[0];
  await page.click(`.gki__c[data-i="${U}"]`);
  await page.click(`.gki__pad [data-key="${st.s[U]}"]`);
  dc = await domCells();
  ok((await text('[data-cages]')) === `1/${st.cg.length}` && !dc[U].cls.includes('is-bad') && !dc[U].cls.includes('is-sumbad'), 'filling a single-cell cage with its clue digit completes it (Cages 1/N)');
  await page.click('[data-check]');
  ok((await text('[data-status]')).includes('no conflicts so far') && (await text('[data-status]')).includes(`1 of ${st.cg.length} cages complete`), 'Check reports clean progress including completed cages');
  ok((await page.locator('.toast').count()) > 0, 'Check shows its result as a toast');
  await page.click('[data-undo]');
  ok((await text('[data-cages]')).startsWith('0/') && (await text('[data-filled]')) === '0/81', 'undo un-completes the single-cell cage');

  // Undo quota persists across reload; reset it explicitly for the notes checks.
  await reload();
  ok((await readState()).u === 0 && (await page.locator('[data-undo]').isDisabled()), 'undo quota persists across reload (0 left)');
  await page.evaluate((k) => { const o = JSON.parse(localStorage.getItem(k)); o.u = 3; localStorage.setItem(k, JSON.stringify(o)); }, KEY);
  await reload();
  // Notes: pencil marks, cage-mate auto-clear, undo restores notes, notes cannot overwrite digits.
  let nA = K[0], nB = K[1], nonPeer = false;
  for (const cg of st.cg) for (const x of cg.c) for (const y of cg.c) if (x !== y && !peer(x, y) && !nonPeer) { nA = x; nB = y; nonPeer = true; }
  const dA = +st.s[nA], alt = dA === 9 ? 1 : dA + 1, pairStr = [dA, alt].sort((x, y) => x - y).join('');
  await page.click(`.gki__c[data-i="${nA}"]`);
  await page.keyboard.press('n');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'true', 'N switches notes mode on');
  await page.keyboard.press(String(dA));
  await page.keyboard.press(String(alt));
  dc = await domCells();
  ok(dc[nA].v === '' && dc[nA].notes === pairStr, `notes mode writes pencil marks instead of an answer ("${dc[nA].notes}")`);
  ok(await page.locator(`.gki__pad [data-key="${dA}"]`).evaluate((b) => b.classList.contains('is-marked')), 'pad marks digits already pencilled in the selected cell');
  await page.keyboard.press(String(alt));
  ok((await domCells())[nA].notes === String(dA), 'pressing a pencilled digit again removes that mark');
  await page.keyboard.press(String(alt));
  await page.click(`.gki__c[data-i="${nB}"]`);
  await page.click(`.gki__pad [data-key="${dA}"]`);
  dc = await domCells();
  ok(dc[nB].notes === String(dA) && dc[nA].cls.includes('is-cage') && dc[nB].cls.includes('is-sel'), 'number pad adds pencil marks in notes mode; selection moved');
  ok(dc[nA].cls.includes('is-cage'), `cage mate ${nonPeer ? 'shares only the cage' : 'shares the cage'} with the selection`);
  await page.click('[data-notes]');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'Notes button switches notes mode off');
  await page.click(`.gki__c[data-i="${nA}"]`);
  await page.click(`.gki__pad [data-key="${dA}"]`);
  dc = await domCells();
  ok(dc[nA].v === String(dA) && dc[nA].notes === '' && dc[nB].notes === '', 'placing a digit clears its own pencil marks and that digit from cage-mate notes');
  await page.click('[data-undo]');
  dc = await domCells();
  ok(dc[nA].v === '' && dc[nA].notes === pairStr && dc[nB].notes === String(dA), 'Undo restores the cell and the notes it wiped');
  await page.click(`.gki__c[data-i="${nA}"]`);
  await page.click(`.gki__pad [data-key="${dA}"]`);
  await page.keyboard.press('n');
  await page.keyboard.press('5');
  dc = await domCells();
  ok(dc[nA].v === String(dA) && dc[nA].notes === '' && (await text('[data-status]')).includes('Erase the digit'), 'notes mode refuses to overwrite a placed digit');
  await page.keyboard.press('n');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'notes toggled off again with N');

  // Persistence across reload: entries, notes, notes mode, selection, timer, counters.
  await page.click(`.gki__c[data-i="${nB}"]`);
  await page.keyboard.press('n');
  await page.keyboard.press(String(+st.s[nB]));
  await page.keyboard.press(String(alt === +st.s[nB] ? (alt % 9) + 1 : alt));
  const before = await readState();
  await page.waitForTimeout(1200);
  await reload();
  st = await readState();
  dc = await domCells();
  ok(st.d === 'easy' && JSON.stringify(st.cg) === JSON.stringify(before.cg) && st.s === before.s, 'reload restores the same puzzle, cages and difficulty');
  ok(dc[nA].v === String(dA) && dc[nB].notes.includes(String(+st.s[nB])) && dc[nB].notes.length >= 2, 'reload restores placed digits and pencil marks');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'true' && (await selIdx()) === nB, 'reload restores notes mode and selection');
  ok((await text('[data-filled]')) === '1/81' && st.t >= before.t + 1 && sec(await text('[data-time]')) >= before.t && (await page.locator('.result').count()) === 0, `reload restores counters and elapsed time (${before.t}s → ${st.t}s)`);
  await page.keyboard.press('n');

  /* ================= D. wins, best times, wrong full grid, actions ================= */
  st = await readState();
  function near(base, empties, extra) {
    const v = [...base.s];
    empties.forEach((i) => { v[i] = '0'; });
    return { d: base.d, s: base.s, cg: base.cg.map((c) => ({ c: c.c.slice(), s: c.s })), v: v.join(''), n: Array(81).fill(0), t: 65, so: 0, no: 0, sel: empties[0], ...extra };
  }
  await writeState(near(st, [80], {}));
  await reload();
  ok((await page.locator('.result').count()) === 0 && (await text('[data-filled]')) === '80/81', 'near-solved state loads with 80/81 filled and no overlay');
  ok(sec(await text('[data-time]')) >= 65 && sec(await text('[data-time]')) <= 68 && (await selIdx()) === 80, 'crafted timer resumes at 1:05 and selection is restored');
  await page.keyboard.press(st.s[80]);
  await page.waitForTimeout(150);
  ok(await page.locator('.result__title').isVisible(), 'win overlay appears when the last cell completes a valid grid with every cage correct');
  let pairs = await resultPairs();
  const stat = (k) => (pairs.find((p) => p[0] === k) || [])[1];
  const winTime = sec(stat('Time'));
  ok((await text('.result__title')).includes('solved') && stat('Difficulty') === 'Easy' && stat('Cages') === String(st.cg.length), 'overlay shows title, difficulty and cage count');
  ok(winTime >= 65 && winTime <= 72, `overlay shows the solve time (${stat('Time')})`);
  ok((await text('.result__kicker')).includes('Easy') && (await text('.result__kicker')).includes(st.cg.length + ' cages'), 'overlay kicker repeats difficulty and cage count');
  ok((await text('.result__text')).includes('New best time for Easy'), 'first clean solve announces a new best');
  let best = await readBest();
  ok(best && best.easy === winTime && best.medium == null && best.hard == null, `best time saved for Easy (${JSON.stringify(best)})`);
  ok((await text('[data-best]')) === stat('Time'), 'HUD best matches the saved time');
  const solvedSt = await readState();
  ok(solvedSt.so === 1 && solvedSt.v === solvedSt.s, 'solved state persisted');
  ok((await text('[data-filled]')) === '81/81' && (await text('[data-cages]')) === `${st.cg.length}/${st.cg.length}`, 'HUD reads 81/81 cells and all cages complete');
  ok((await page.locator('.result__actions .btn--primary').textContent()) === 'Play again' && (await page.locator('.result__actions .btn--secondary').textContent()).includes('Medium') && (await page.locator('.result__actions .btn--ghost').textContent()) === 'View board', 'overlay actions: Play again, Try Medium, View board');
  await page.waitForTimeout(1250);
  pairs = await resultPairs();
  ok(sec((pairs.find((p) => p[0] === 'Time') || [])[1]) === winTime && (await readState()).t === solvedSt.t, 'timer stops when solved');
  await page.keyboard.press('n');
  await page.keyboard.press('ArrowLeft');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false' && (await readState()).sel === 80, 'game keys are ignored while the result overlay is open');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('win');

  // Next difficulty.
  {
    const prevCg = JSON.stringify((await readState()).cg);
    await page.click('.result__actions .btn--secondary');
    await waitCg('medium', prevCg);
  }
  st = await readState();
  ok((await page.locator('.result').count()) === 0 && st.d === 'medium' && st.so === 0 && puzzleErrors(st).length === 0 && profileErrors(st, 'medium').length === 0, 'Try Medium closes the overlay and starts a valid Medium puzzle');
  ok((await page.locator('[data-diff="medium"]').getAttribute('aria-pressed')) === 'true' && sec(await text('[data-time]')) <= 1 && (await text('[data-filled]')) === '0/81', 'Medium tab active, timer and HUD reset');
  ok((await text('[data-best]')) === '–' && (await readBest()).easy === winTime && (await page.locator('[data-undo]').isDisabled()), 'Medium has no best yet, Easy best kept, Undo disabled');

  // Full Sudoku-valid grid with wrong cage sums must NOT win: swap two digits of the solution.
  let swap = null;
  for (const [a, b] of [[1, 9], [2, 8], [1, 2], [3, 7], [4, 6]]) {
    const sw = swapDigits(st.s, a, b);
    if (st.cg.some((cg) => cg.c.reduce((x, i) => x + (+sw[i]), 0) !== cg.s)) { swap = sw; break; }
  }
  ok(!!swap && validComplete(swap.join('')), 'swapping two digits keeps a valid complete Sudoku');
  const FE = swap ? [...swap].findIndex((ch, i) => ch !== st.s[i]) : -1;
  if (swap && FE >= 0) {
    const vSw = [...swap];
    vSw[FE] = '0';
    await writeState({ d: 'medium', s: st.s, cg: st.cg, v: vSw.join(''), n: Array(81).fill(0), t: 41, so: 0, no: 0, sel: FE });
    await reload();
    await page.keyboard.press(swap[FE]);
    await page.waitForTimeout(200);
    dc = await domCells();
    ok((await page.locator('.result__title').count()) === 0 && (await readState()).so === 0, 'a full Sudoku-valid grid with wrong cage sums is not accepted as solved');
    ok((await text('[data-status]')).includes('Grid full') && (await text('[data-filled]')) === '81/81', 'status explains the grid is full but cages are off total');
    ok(dc.filter((c) => c.cls.includes('is-sumbad')).length > 0 && dc.filter((c) => c.cls.includes('is-bad')).length === 0, 'wrong-sum cages are marked even though no digit repeats in any row, column, box or cage');
    ok((await text('[data-cages]')) !== `${st.cg.length}/${st.cg.length}` && (await readBest()).medium == null, 'cages counter shows unfinished cages and no Medium best is saved');
  } else ok(false, 'could not find a digit swap that breaks a cage sum');

  // Win on Medium with two empty cells, then Play again.
  const mBase = { d: 'medium', s: st.s, cg: st.cg };
  await writeState(near(mBase, [0, 80], { t: 42 }));
  await reload();
  ok((await text('[data-filled]')) === '79/81', 'two-empty Medium state loads at 79/81');
  await page.keyboard.press(mBase.s[0]);
  ok((await page.locator('.result').count()) === 0 && (await text('[data-filled]')) === '80/81', 'one empty cell left, no overlay yet');
  await page.click('.gki__c[data-i="80"]');
  await page.click('.gki__pad [data-key="' + mBase.s[80] + '"]');
  await page.waitForTimeout(150);
  ok(await page.locator('.result__title').isVisible(), 'filling the final cell with the pad also wins');
  pairs = await resultPairs();
  const mt = sec((pairs.find((p) => p[0] === 'Time') || [])[1]);
  ok((pairs.find((p) => p[0] === 'Difficulty') || [])[1] === 'Medium' && (await text('.result__text')).includes('New best time for Medium') && mt >= 42 && mt <= 48, `Medium win records a new best (${pairs.find((p) => p[0] === 'Time')[1]})`);
  best = await readBest();
  ok(best && best.medium === mt && best.easy === winTime, `best times are saved per difficulty (${JSON.stringify(best)})`);
  {
    const prevCg = JSON.stringify((await readState()).cg);
    await page.click('.result__actions .btn--primary');
    await waitCg('medium', prevCg);
  }
  st = await readState();
  ok((await page.locator('.result').count()) === 0 && st.d === 'medium' && st.so === 0 && puzzleErrors(st).length === 0 && profileErrors(st, 'medium').length === 0, 'Play again starts a fresh valid Medium puzzle');
  ok((await text('[data-filled]')) === '0/81' && sec(await text('[data-time]')) <= 1 && (await text('[data-best]')) === fmtT(mt) && (await page.locator('[data-undo]').isDisabled()), `Play again resets progress and keeps the Medium best (${fmtT(mt)})`);

  // Solved reload: overlay returns, slower time does not overwrite the best, View board reveals the grid.
  cur = await readState();
  await writeState({ d: 'medium', s: cur.s, cg: cur.cg, v: cur.s, n: Array(81).fill(0), t: 95, so: 1, no: 0, sel: 0 });
  await reload();
  ok(await page.locator('.result__title').isVisible(), 'reloading a solved puzzle shows the result overlay');
  pairs = await resultPairs();
  ok((pairs.find((p) => p[0] === 'Time') || [])[1] === '1:35' && (await text('.result__text')).includes('Best time for Medium: ' + fmtT(mt)) && !(await text('.result__text')).includes('New best'), 'solved reload reports 1:35 and the existing Medium best without claiming a new one');
  ok((await readBest()).medium === mt, 'a slower solved reload does not overwrite the best time');
  await page.click('.result__actions .btn--ghost');
  await page.waitForTimeout(120);
  ok((await page.locator('.result').count()) === 0 && (await readState()).di === 1, 'View board closes the overlay and saves the dismissed flag');
  await reload();
  dc = await domCells();
  ok((await page.locator('.result').count()) === 0 && dc.every((c) => c.v !== ''), 'a dismissed result stays closed after reload and still shows the completed grid');
  await page.keyboard.press('5');
  ok((await readState()).v === cur.s, 'digits are ignored on a solved board');

  // Corrupt and tampered states are discarded safely.
  await page.evaluate((k) => {
    for (let i = 1; i < 5000; i++) clearInterval(i);
    localStorage.setItem(k, JSON.stringify({ d: 'easy', s: 'nope', cg: [{ c: [0, 1], s: 3 }], v: '0'.repeat(81), n: Array(81).fill(0), t: 10, so: 0, no: 0, sel: 0 }));
  }, KEY);
  await reload();
  st = await readState();
  ok(st.d === 'medium' && puzzleErrors(st).length === 0 && profileErrors(st, 'medium').length === 0 && (await domCells()).every((c) => c.v === '') && (await page.locator('.result').count()) === 0, 'corrupt saved state is replaced by a fresh empty Medium puzzle');
  const tam = st, badCg = tam.cg.map((c) => ({ c: c.c.slice(), s: c.s }));
  badCg[0].c = badCg[0].c.slice(0, Math.max(0, badCg[0].c.length - 1));
  badCg[0].s = 45;
  await writeState({ d: tam.d, s: tam.s, cg: badCg, v: tam.v, n: tam.n, t: 0, so: 0, no: 0, sel: 0 });
  await reload();
  st = await readState();
  ok(puzzleErrors(st).length === 0 && JSON.stringify(st.cg) !== JSON.stringify(badCg) && (await domCells()).every((c) => c.v === ''), 'tampered cage layout is rejected and a fresh valid puzzle is generated');

  /* ================= E. screenshots, geometry, themes, mobile ================= */
  st = await readState();
  const base = { d: st.d, s: st.s, cg: st.cg };
  const es = [...st.s].map((_, i) => i);
  const bigCage = st.cg.filter((c) => c.c.length >= 3).sort((a, b) => b.c.length - a.c.length)[0];
  const CK = bigCage.c.slice().sort((a, b) => a - b);
  const vArr = Array(81).fill('0'), nArr = Array(81).fill(0), filledSet = new Set([CK[0], CK[1]]);
  vArr[CK[0]] = st.s[CK[0]];
  vArr[CK[1]] = st.s[CK[1]];
  // deliberate row duplicate next to CK[1]
  let fCol = ((CK[1] % 9) + 1) % 9, F = ((CK[1] / 9) | 0) * 9 + fCol;
  if (filledSet.has(F) || F === CK[2]) { fCol = (fCol + 1) % 9; F = ((CK[1] / 9) | 0) * 9 + fCol; }
  vArr[F] = st.s[CK[1]];
  filledSet.add(F);
  // a few more correct entries so the grid looks mid-game
  for (const i of [4, 13, 22, 40, 58, 67, 76]) {
    if (filledSet.size >= 8) break;
    if (!filledSet.has(i) && i !== CK[2] && !(peer(i, F) && st.s[i] === st.s[CK[1]])) { vArr[i] = st.s[i]; filledSet.add(i); }
  }
  // pencil marks in the selected cell and a handful of empty cells
  const noteCells = [CK[2]];
  for (let i = 0; i < 81 && noteCells.length < 7; i++) if (vArr[i] === '0' && i !== CK[2]) noteCells.push(i);
  noteCells.forEach((i, k) => { nArr[i] = (1 << ((k % 9) + 1)) | (1 << (((k + 3) % 9) + 1)) | (1 << (+st.s[i])); });
  const mid = { d: base.d, s: base.s, cg: base.cg, v: vArr.join(''), n: nArr, t: 134, so: 0, no: 0, sel: CK[2] };

  await page.setViewportSize({ width: 1280, height: 800 });
  await writeState(mid);
  await reload();
  dc = await domCells();
  ok(dc.filter((c) => c.cls.includes('is-bad')).length >= 2 && dc.filter((c) => c.cls.includes('is-sel')).length === 1 && dc[CK[2]].cls.includes('is-sel'), 'mid-game state renders the conflict, selection and cage highlight');
  ok(dc.filter((c) => c.notes !== '').length >= 4, 'mid-game state renders pencil marks');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('midgame');
  let g = await geo();
  console.log(`  geo desktop 1280x800: ${JSON.stringify(g)}`);
  ok(g.sw <= g.iw, '1280×800: no horizontal overflow');
  ok(g.bottom <= 800, `1280×800: whole game fits above the fold (bottom ${g.bottom}px)`);
  ok(g.cell >= 36, `1280×800: cells are at least 36px (${g.cell}px)`);
  ok(g.key[0] >= 36 && g.key[1] >= 36, `1280×800: pad keys are comfortable (${g.key.join('×')})`);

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

  const freeNow = (await readState()).v;
  const target = es.find((i) => freeNow[i] === '0' && i !== CK[2]);
  await page.click(`.gki__c[data-i="${target}"]`);
  await page.click(`.gki__pad [data-key="${st.s[target]}"]`);
  dc = await domCells();
  ok(dc[target].v === st.s[target] && dc[target].cls.includes('is-sel') && !dc[target].cls.includes('is-bad'), 'cell tap + pad tap enters a digit on mobile');
  await page.click('[data-notes]');
  await page.click('.gki__pad [data-key="7"]');
  ok((await domCells())[target].v === st.s[target] && (await text('[data-status]')).includes('Erase the digit'), 'mobile Notes button works and blocks overwriting');
  await page.click('[data-notes]');
  ok((await page.locator('[data-notes]').getAttribute('aria-pressed')) === 'false', 'mobile Notes button toggles back off');

  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(250);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('dark'))), 'light theme toggles back on');
  g = await geo();
  ok(g.sw <= g.iw && g.bottom <= 844, '390×844 light: still no overflow and inside the first screen');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('mobile');

  // Mobile win overlay fits the phone viewport.
  await writeState(near({ d: base.d, s: base.s, cg: base.cg }, [80], { t: 92 }));
  await reload();
  await page.keyboard.press(base.s[80]);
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

  // 1360×900 sanity.
  await page.setViewportSize({ width: 1360, height: 900 });
  await writeState(mid);
  await reload();
  g = await geo();
  ok(g.sw <= g.iw && g.bottom <= 900, `1360×900: fits above the fold (bottom ${g.bottom}px)`);
}
