// Per-game test module for Wall Go. Runs inside the WIP harness.
// The computer is deterministic for a given saved state (seeded noise), and under prefers-reduced-motion it replies
// on a 0 ms timer, so crafted positions have exact expected answers.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:wall-go:';
  const ROOT = '[data-game="wall-go"]';
  const sel = (s) => `${ROOT} ${s}`;
  const cell = (n) => 'ABCDEFG'.indexOf(n[0]) + (Number(n[1]) - 1) * 7;
  const cname = (i) => 'ABCDEFG'[i % 7] + (Math.floor(i / 7) + 1);
  const E = (a, b) => { // interior edge id between two orthogonally adjacent named cells
    const ia = cell(a), ib = cell(b), r = Math.floor(ia / 7), c = ia % 7;
    for (let d = 0; d < 4; d++) {
      const e = d === 0 ? (r ? 42 + (r - 1) * 7 + c : -1) : d === 1 ? (c < 6 ? r * 6 + c : -1) : d === 2 ? (r < 6 ? 42 + r * 7 + c : -1) : (c ? r * 6 + c - 1 : -1);
      const nb = d === 0 ? ia - 7 : d === 1 ? ia + 1 : d === 2 ? ia + 7 : ia - 1;
      if (e >= 0 && nb === ib) return e;
    }
    throw new Error('not adjacent: ' + a + ' ' + b);
  };
  // Walls that split the board into the given groups of cells (everything else stays one empty region).
  const regionWalls = (groups) => {
    const owner = new Array(49).fill(-1);
    groups.forEach((g, i) => g.forEach((n) => { owner[cell(n)] = i; }));
    const walls = [];
    for (let i = 0; i < 49; i++) {
      const r = Math.floor(i / 7), c = i % 7;
      if (c < 6 && owner[i] !== owner[i + 1]) walls.push(r * 6 + c);
      if (r < 6 && owner[i] !== owner[i + 7]) walls.push(42 + r * 7 + c);
    }
    return walls;
  };
  // Saved state. pieces: cell names / null in piece-id order (2P: R0-3, B4-7; 3P: R0-1, B2-3, G4-5).
  const mk = (o) => {
    const mode = o.mode || 2;
    const pc = (o.pieces || []).map((n) => (n ? cell(n) : -1));
    while (pc.length < (mode === 2 ? 8 : 6)) pc.push(-1);
    const st = { mode, phase: o.phase || 'move', turn: o.turn || 0, diff: o.diff || 'medium', rival: o.rival || 'cpu', pc, walls: o.walls || [], place: mode === 2 ? 4 : 6, seq: o.seq || 20, seed: o.seed || 4242, why: '', result: null };
    if (mode === 3) st.brk = o.brk || [1, 1, 1];
    return st;
  };
  const read = () => page.evaluate((k) => ({
    state: JSON.parse(localStorage.getItem(k + 'state') || 'null'),
    stats: JSON.parse(localStorage.getItem(k + 'stats') || 'null')
  }), KEY);
  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(60); };
  const craft = async (state, stats) => {
    await page.evaluate(({ k, state, stats }) => {
      localStorage.setItem(k + 'state', JSON.stringify(state));
      if (stats) localStorage.setItem(k + 'stats', JSON.stringify(stats)); else if (stats === null) localStorage.removeItem(k + 'stats');
    }, { k: KEY, state, stats });
    await reload();
  };
  // Record every state the game saves, so replies that fire on a 0 ms timer can still be inspected.
  const trace = () => page.evaluate((k) => {
    window.__log = [];
    if (!window.__hooked) {
      window.__hooked = true;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) { if (key === k + 'state') window.__log.push(JSON.parse(value)); return orig.apply(this, arguments); };
    }
  }, KEY);
  const logs = () => page.evaluate(() => window.__log || []);
  const view = () => page.evaluate(({ root, key }) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const qa = (s) => [...document.querySelectorAll(root + ' ' + s)];
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
    return {
      state: JSON.parse(localStorage.getItem(key + 'state') || 'null'),
      stats: JSON.parse(localStorage.getItem(key + 'stats') || 'null'),
      status: q('[data-status]').textContent, time: q('[data-time]').textContent,
      turn: (qa('.go-chip').find((e) => e.classList.contains('is-turn'))?.querySelector('.go-chip__name')?.textContent) || '',
      walls: qa('.go-wall').map((e) => +e.getAttribute('data-edge')),
      slots: qa('.go-slot').map((e) => ({ e: +e.getAttribute('data-edge'), b: e.classList.contains('go-slot--build'), k: e.classList.contains('go-slot--break'), on: e.classList.contains('is-on'), key: e.classList.contains('is-key') })),
      moves: qa('.go-cell.is-move').map((e) => +e.getAttribute('data-c')),
      dests: qa('.go-cell.is-dest').map((e) => +e.getAttribute('data-c')),
      targets: qa('.go-cell.is-target').map((e) => +e.getAttribute('data-c')),
      sealed: qa('.go-cell.is-sec').map((e) => [+e.getAttribute('data-c'), +e.getAttribute('data-own')]),
      pieces: qa('.go-piece').filter((e) => !e.hidden).map((e) => ({ p: +/go-p(\d)/.exec(e.className)[1], c: +e.dataset.cell, sel: e.classList.contains('is-sel'), t: e.textContent })),
      chips: qa('.go-chip').filter((e) => !e.hidden).map((e) => ({ n: e.querySelector('.go-chip__n').textContent, name: e.querySelector('.go-chip__name').textContent, tag: e.querySelector('.go-chip__tag').textContent, on: e.classList.contains('is-turn') })),
      overlay: !!q('.result'), kicker: q('.result__kicker')?.textContent || '', title: q('.result__title')?.textContent || '',
      text: q('.result__text')?.textContent || '', rstats: qa('.result__stat').map((e) => e.querySelector('dt').textContent + '=' + e.querySelector('dd').textContent),
      rec: q('[data-time]').textContent + ' ' + q('[data-w]').textContent + 'W ' + q('[data-d]').textContent + 'D ' + q('[data-l]').textContent + 'L', rivalHidden: q('[data-rival-box]').hidden, kb: document.querySelector(root).classList.contains('is-kb'),
      mode: qa('[data-mode]').filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-mode'))[0],
      rival: qa('[data-rival]').filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-rival'))[0],
      level: qa('[data-level]').filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-level'))[0],
      fold: (() => { const b = q('.go-board').getBoundingClientRect(), gr = document.querySelector(root).getBoundingClientRect(); return { bottom: Math.round(gr.bottom), sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: Math.round(b.width), bh: Math.round(b.height) }; })(),
      cells: qa('.go-cell').map(rect), wrects: qa('.go-wall').map(rect)
    };
  }, { root: ROOT, key: KEY });
  const clickCell = (i) => page.click(sel(`.go-cell[data-c="${i}"]`));
  const clickSlot = (e) => page.click(sel(`.go-slot[data-edge="${e}"]`));
  const sorted = (arr) => arr.slice().sort((a, b) => a - b);
  const snap = async (name) => { await page.waitForTimeout(160); await shot(name); };
  const freeCell = (state) => { for (let i = 0; i < 49; i++) if (!state.pc.includes(i)) return i; };

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate((k) => { localStorage.removeItem(k + 'state'); localStorage.removeItem(k + 'stats'); }, KEY);
  await reload();

  /* ---------- 1. fresh Duel ---------- */
  let v = await view();
  ok(await page.locator(ROOT).count() === 1, 'root [data-game="wall-go"] renders once');
  ok(await page.locator(sel('.go-cell')).count() === 49 && await page.locator(sel('.go-coord--x span')).count() === 7 && await page.locator(sel('.go-coord--y span')).count() === 7, '7x7 cells and A-G / 1-7 coordinate labels render');
  ok(v.state.phase === 'place' && v.mode === '2' && v.level === 'medium' && v.rival === 'cpu' && !v.rivalHidden, 'fresh game defaults to Duel vs Computer on Medium, placement phase');
  ok(v.pieces.length === 4 && sorted(v.pieces.filter((p) => p.p === 0).map((p) => p.c)).join(',') === sorted([cell('B2'), cell('F6')]).join(',') && sorted(v.pieces.filter((p) => p.p === 1).map((p) => p.c)).join(',') === sorted([cell('F2'), cell('B6')]).join(','), 'Duel starts with Red on B2/F6 and Blue on F2/B6');
  ok(v.pieces.every((p) => p.t === ''), 'pieces are plain colour circles without letters');
  ok(v.targets.length === 45 && v.targets.every((c) => !v.pieces.some((p) => p.c === c)), 'placement highlights the 45 empty squares');
  ok(v.chips.length === 2 && v.chips.every((c) => c.n === '0') && v.turn === 'You' && v.time === '0:00', 'HUD shows You to place, 0-0 sealed scores, time and two chips');
  ok(v.fold.bottom <= 800 && v.fold.sw <= v.fold.iw, `1280x800: game fits above the fold (bottom ${v.fold.bottom}) with no horizontal overflow`);
  ok(v.fold.bw >= 425 && Math.abs(v.fold.bw - v.fold.bh) <= 1, `desktop board is a ~430px square (${v.fold.bw}x${v.fold.bh})`);
  await snap('initial');

  // Real click placement: Red, then the computer places twice, then Red again.
  await clickCell(cell('D4'));
  v = await view();
  ok(v.pieces.length >= 5 && v.pieces.some((p) => p.p === 0 && p.c === cell('D4')), 'clicking D4 places a red piece there');
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.place === 3 && s.phase === 'place'; }, [KEY], { timeout: 2500 });
  v = await view();
  ok(v.pieces.length === 7 && v.pieces.filter((p) => p.p === 1).length === 4, 'computer places its two Duel pieces in between (order You, Computer, Computer)');
  ok(v.targets.length === 42 && v.turn === 'You', 'You place again after the computer, 42 squares open');
  ok(new Set(v.pieces.map((p) => p.c)).size === 7, 'no two pieces share a square');
  await clickCell(v.pieces[0].c);
  v = await view();
  ok(v.pieces.length === 7 && v.state.place === 3, 'clicking an occupied square does not place');
  await clickCell(cell('C4'));
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.phase === 'move' && s.turn === 0; }, [KEY], { timeout: 1500 });
  v = await view();
  ok(v.pieces.length === 8 && v.state.phase === 'move' && v.state.turn === 0 && v.turn === 'You', 'after your second placement the move phase starts with You');
  ok(v.targets.length === 0 && v.chips.length === 2, 'move phase starts with no placement targets');

  /* ---------- 2. scoring on crafted final positions ---------- */
  const W1 = regionWalls([['A1', 'B1', 'A2', 'B2'], ['F7', 'G7', 'G6']]);
  await craft(mk({ phase: 'over', pieces: ['B2', null, null, null, 'G7', null, null, null], walls: W1 }));
  v = await view();
  ok(v.overlay && v.title === 'You win.' && v.text === 'You sealed 4 squares; Computer 3.', `sealed regions score their squares, the empty 42-cell region scores nobody (${v.title} / ${v.text})`);
  ok(v.rstats.join('|') === 'You=4 sq · 1 reg · max 4|Computer=3 sq · 1 reg · max 3', `result stats list squares, regions and largest region (${v.rstats.join(' | ')})`);
  ok(v.chips.map((c) => c.n).join(',') === '4,3', 'HUD chips show sealed squares so far (4 / 3)');
  ok(v.sealed.filter((s) => s[1] === 0).length === 4 && v.sealed.filter((s) => s[1] === 1).length === 3, 'sealed regions are tinted by owner on the board');
  ok((await read()).stats.duel.w === 1 && /1W 0D 0L/.test(v.rec), `win counted and shown in the Duel record (${v.rec})`);
  await snap('result');
  await reload();
  v = await view();
  ok(v.overlay && v.title === 'You win.' && (await read()).stats.duel.w === 1, 'reload keeps the finished game and does not count the win twice');
  await page.click(sel('.result .btn--primary')); // Rematch
  await page.waitForTimeout(80);
  v = await view();
  ok(!v.overlay && v.state.phase === 'place' && v.pieces.length === 4 && v.state.diff === 'medium' && v.mode === '2', 'Rematch starts a fresh game in the same mode');
  await page.click(sel('.go-seg--mode [data-mode="3"]'));
  await page.waitForTimeout(80);
  v = await view();
  ok(v.mode === '3' && v.rivalHidden && v.chips.length === 3 && v.pieces.length === 0 && v.targets.length === 49, 'switching to 3 players starts a fresh three-player placement (49 targets, 3 chips, rival control hidden)');
  await page.click(sel('.go-seg--mode [data-mode="2"]'));
  await page.waitForTimeout(80);

  // Stuck ending: a mixed two-cell pocket (Red A1, Blue B1) scores 1 per piece; Red's two pieces blocking each
  // other in {F6, G6} still score that whole single-owner region; the other 45 empty cells score nobody.
  const W2 = regionWalls([['A1', 'B1'], ['F6', 'G6']]);
  await craft(mk({ phase: 'over', pieces: ['A1', 'F6', 'G6', null, 'B1', null, null, null], walls: W2 }));
  v = await view();
  ok(v.overlay && v.title === 'You win.' && v.rstats.join('|') === 'You=3 sq · 1 reg · max 2|Computer=1 sq · 0 reg · max 1', `mixed region with immobile pieces scores 1 per piece, single-owner regions score fully (${v.rstats.join(' | ')})`);
  ok(v.text === 'You sealed 3 squares; Computer 1. Nobody could move; scored as it stood.', `stuck ending is explained (${v.text})`);
  ok(v.chips.map((c) => c.n).join(',') === '3,1' && v.sealed.length === 2 && v.sealed.every((x) => x[1] === 0), 'HUD and board tints agree with the stuck score');

  // Level on squares, decided by the larger single region: Red 6+2, Blue 4+4.
  const W3 = regionWalls([['A1', 'B1', 'A2', 'B2', 'A3', 'B3'], ['C1', 'D1'], ['E1', 'F1', 'E2', 'F2'], ['G1', 'G2', 'G3', 'G4']]);
  await craft(mk({ phase: 'over', pieces: ['A1', 'C1', null, null, 'E1', 'G1', null, null], walls: W3 }));
  v = await view();
  ok(v.overlay && v.title === 'You win.' && v.text === 'Level on 8 squares; You wins on the larger region (6 to 4).', `tie on squares is broken by the larger single region (${v.text})`);
  ok(v.rstats.join('|') === 'You=8 sq · 2 reg · max 6|Computer=8 sq · 2 reg · max 4', 'tie-break stats show 2 regions each and largest 6 vs 4');

  // Same squares and same largest region -> draw.
  const W4 = regionWalls([['A1', 'B1', 'A2', 'B2'], ['F6', 'G6', 'F7', 'G7']]);
  await craft(mk({ phase: 'over', pieces: ['A1', null, null, null, 'F6', null, null, null], walls: W4 }), { duel: { w: 0, d: 0, l: 0 }, three: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.overlay && v.title === 'Draw.' && v.text === 'Shared: level on 4 squares and on largest region (4 each).', `level on squares and largest region is a draw (${v.title} / ${v.text})`);
  ok(v.stats.duel.d === 1 && /0W 1D 0L/.test(v.rec), 'draw is counted and shown in the record');

  // Three-player final: a computer rival wins; three stat rows and a loss in the 3P record.
  const W5 = regionWalls([['A1', 'B1', 'A2', 'B2'], ['F1', 'G1'], ['D4', 'E4', 'D5', 'E5', 'D6', 'E6']]);
  await craft(mk({ mode: 3, phase: 'over', pieces: ['B2', null, 'G1', null, 'E5', null], walls: W5 }), { duel: { w: 0, d: 0, l: 0 }, three: { w: 0, d: 0, l: 0 } });
  v = await view();
  ok(v.overlay && v.kicker === 'Three players · finished' && v.title === 'Player 3 wins.' && v.text === 'Player 3 sealed 6 squares; Player 1 4, Player 2 2.', `three-player final names the winning rival and all scores (${v.kicker} / ${v.title} / ${v.text})`);
  ok(v.rstats.join('|') === 'Player 1=4 sq · 1 reg · max 4|Player 2=2 sq · 1 reg · max 2|Player 3=6 sq · 1 reg · max 6' && v.chips.map((c) => c.n).join(',') === '4,2,6', 'three-player overlay and chips list all three players');
  ok(v.stats.three.l === 1 && v.stats.duel.l === 0 && /0W 0D 1L/.test(v.rec), `3P loss is counted separately from the Duel record (${v.rec})`);

  /* ---------- 3. movement and wall rules (pass and play so turns stay put) ---------- */
  const mv = mk({ rival: 'local', pieces: ['D4', 'A1', null, null, 'F4', 'D5', null, null], walls: [E('D4', 'E4')] });
  await craft(mv);
  v = await view();
  ok(!v.overlay && v.rival === 'local' && v.turn === 'Player 1', 'pass-and-play state restores with Player 1 to move');
  await clickCell(cell('D4'));
  v = await view();
  ok(v.pieces.some((p) => p.sel && p.c === cell('D4')), 'clicking a red piece selects it');
  ok(sorted(v.moves).join(',') === sorted(['D2', 'C3', 'D3', 'E3', 'B4', 'C4', 'D4', 'C5'].map(cell)).join(','), `D4 reaches 2-step straight, L-shaped and stay squares, blocked by its wall and pieces (${v.moves.map(cname).join(' ')})`);
  ok(!v.moves.includes(cell('E4')) && !v.moves.includes(cell('D5')) && !v.moves.includes(cell('F4')) && !v.moves.includes(cell('D6')) && !v.moves.includes(cell('E5')), 'walls and pieces block steps and landings');
  await clickCell(cell('D6'));
  v = await view();
  ok(v.moves.length === 0 && !v.pieces.some((p) => p.sel) && v.state.pc[0] === cell('D4'), 'clicking a non-reachable square deselects without moving');
  await clickCell(cell('D4'));
  await clickCell(cell('C5'));
  v = await view();
  ok(!v.overlay && v.dests.join() === String(cell('C5')) && sorted(v.slots.map((s) => s.e)).join(',') === '25,26,65,72' && v.slots.every((s) => s.b), 'choosing a destination previews the piece and offers its 4 open sides as wall slots');
  ok(v.pieces.find((p) => p.sel).c === cell('C5') && v.state.pc[0] === cell('D4') && v.walls.length === 1 && v.state.walls.length === 1, 'the piece is only previewed at C5 and no wall is built until a slot is chosen');
  await clickCell(cell('C5'));
  v = await view();
  ok(v.slots.length === 0 && v.moves.length > 0 && v.pieces.find((p) => p.sel).c === cell('D4'), 'clicking the destination again cancels the build preview');
  await clickCell(cell('C5'));
  await clickSlot(26);
  v = await view();
  ok(v.state.pc[0] === cell('C5') && v.state.walls.includes(26) && v.state.walls.includes(21) && v.state.turn === 1 && v.turn === 'Player 2', 'clicking a wall slot commits the move and the wall, then passes the turn to Player 2');
  ok(v.walls.includes(26) && v.pieces.find((p) => p.p === 0 && !p.sel).c === cell('C5') && !v.overlay, 'board shows the piece on C5 and the new wall');
  ok(v.chips.find((c) => c.on).name === 'Player 2', 'pass-and-play hands the turn to Player 2');

  // Corner piece: staying put offers only the two interior sides (never the outer border).
  await craft(mk({ rival: 'local', pieces: ['A1', null, null, null, 'F4', 'G7', null, null], walls: [] }));
  await clickCell(cell('A1'));
  v = await view();
  ok(sorted(v.moves).join(',') === sorted(['A1', 'B1', 'C1', 'A2', 'B2', 'A3'].map(cell)).join(','), `A1 reaches B1/A2, C1/A3, B2 (L) and itself (${v.moves.map(cname).join(' ')})`);
  await clickCell(cell('A1'));
  v = await view();
  ok(sorted(v.slots.map((s) => s.e)).join(',') === sorted([E('A1', 'B1'), E('A1', 'A2')]).join(','), 'staying on corner A1 offers exactly its 2 interior sides, no border walls');
  await clickSlot(E('A1', 'A2'));
  v = await view();
  ok(v.state.pc[0] === cell('A1') && v.state.walls.includes(E('A1', 'A2')) && v.state.turn === 1 && v.walls.length === 1, 'building on the south side of A1 commits the stay-put move');

  // Boxed-in piece: cannot stay or build; another piece can still act.
  const d4w = ['E4', 'D3', 'D5'].map((n) => E('D4', n)).concat(E('C4', 'D4'));
  await craft(mk({ rival: 'local', pieces: ['D4', 'A1', null, null, 'F4', 'A7', null, null], walls: d4w }));
  v = await view();
  ok(!v.overlay, 'a boxed red piece does not stop play while other pieces can move');
  {
    // wall bars sit on the shared edges between cells
    const cD4 = v.cells[cell('D4')], cE4 = v.cells[cell('E4')], cD3 = v.cells[cell('D3')];
    const wV = v.wrects[v.walls.indexOf(E('D4', 'E4'))], wH = v.wrects[v.walls.indexOf(E('D3', 'D4'))];
    ok(wV && Math.abs(wV.x - (cD4.x + cE4.x) / 2) < 2 && Math.abs(wV.y - cD4.y) < 2 && wV.h > cD4.h * 0.7 && wV.w < 12, `vertical wall bar sits on the D4|E4 edge (dx ${(wV.x - (cD4.x + cE4.x) / 2).toFixed(1)}px, ${wV.w.toFixed(1)}x${wV.h.toFixed(1)}px)`);
    ok(wH && Math.abs(wH.y - (cD3.y + cD4.y) / 2) < 2 && Math.abs(wH.x - cD4.x) < 2 && wH.w > cD4.w * 0.7 && wH.h < 12, `horizontal wall bar sits on the D3-D4 edge (dy ${(wH.y - (cD3.y + cD4.y) / 2).toFixed(1)}px, ${wH.w.toFixed(1)}x${wH.h.toFixed(1)}px)`);
    ok(Math.abs(cE4.x - (cD4.x + cD4.w)) < 2.5 && Math.abs(cD4.y - (cD3.y + cD3.h)) < 2.5, 'grid cells are contiguous (uniform 7x7 squares)');
  }
  await clickCell(cell('D4'));
  v = await view();
  ok(v.moves.length === 0 && v.slots.length === 0 && v.pieces.some((p) => p.sel && p.c === cell('D4')), 'a fully walled-in piece has no moves');
  await clickCell(cell('D4'));
  v = await view();
  ok(!v.pieces.some((p) => p.sel), 'clicking a boxed-in selected piece deselects it (it cannot stay put)');
  await clickCell(cell('A1'));
  await clickCell(cell('A1'));
  v = await view();
  ok(sorted(v.slots.map((s) => s.e)).join(',') === sorted([E('A1', 'B1'), E('A1', 'A2')]).join(','), 'the other red piece can still stay and build');

  /* ---------- 4. wall break (three players only, once each) ---------- */
  const tpBase = { mode: 3, diff: 'medium', pieces: ['D4', 'A7', 'F4', 'G6', 'A1', 'G1'], walls: [E('D4', 'E4'), E('D3', 'D4')], brk: [1, 1, 1] };
  await craft(mk(tpBase));
  v = await view();
  ok(v.mode === '3' && v.chips.length === 3 && v.chips.every((c) => c.tag === 'Break ×1') && v.turn === 'Player 1' && v.state.brk.join() === '1,1,1', 'three-player state shows Player 1/2/3 chips with a wall break each');
  await clickCell(cell('D4'));
  v = await view();
  ok(sorted(v.slots.filter((s) => s.k).map((s) => s.e)).join(',') === sorted([E('D4', 'E4'), E('D3', 'D4')]).join(',') && v.slots.every((s) => s.k), 'selected piece offers its two adjacent walls as break slots');
  ok(v.moves.length === 8, 'normal moves stay available alongside the wall break');
  await clickSlot(E('D4', 'E4'));
  v = await view();
  ok(!v.walls.includes(E('D4', 'E4')) && v.slots.find((s) => s.e === E('D4', 'E4')).on, 'choosing a break opens the gap on the board and marks the slot');
  ok(sorted(v.moves).join(',') === sorted(['E3', 'E4', 'E5'].map(cell)).join(','), `after breaking, the piece must step through the gap, one or two steps (${v.moves.map(cname).join(' ')})`);
  ok(v.state.walls.includes(E('D4', 'E4')) && v.state.brk[0] === 1, 'the wall is not removed until the move is committed');
  await clickCell(cell('E5'));
  v = await view();
  ok(v.dests.join() === String(cell('E5')) && sorted(v.slots.map((s) => s.e)).join(',') === '27,28,67,74', 'after stepping through the gap the second step lands on E5 and its open sides are offered');
  await trace();
  await clickSlot(28);
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0 && s.phase === 'move'; }, [KEY], { timeout: 2500 });
  {
    const L = await logs(), s = L[0], last = L[L.length - 1];
    ok(s && s.pc[0] === cell('E5') && !s.walls.includes(E('D4', 'E4')) && s.walls.includes(28) && s.brk.join() === '0,1,1' && s.turn === 1, 'commit: piece on E5, the broken wall is gone for good, new wall built, Red\'s break is spent, Blue to move');
    ok(L.length >= 3 && last.turn === 0 && last.phase === 'move', `Blue and Green each reply, then it is Red's turn again (${L.length} states saved)`);
  }
  v = await view();
  ok(v.chips[0].tag === 'Break ×0' && !v.walls.includes(E('D4', 'E4')) && v.walls.includes(28), 'HUD shows Red\'s break spent and the broken wall stays gone');
  await snap('three-player');

  // Spent break: no break slots and B explains why.
  await craft(mk(Object.assign({}, tpBase, { brk: [0, 1, 1] })));
  await page.focus(sel('[data-board]'));
  await page.keyboard.press('Enter'); // cursor starts on D4
  v = await view();
  ok(v.slots.filter((s) => s.k).length === 0 && v.moves.length === 8 && v.pieces.some((p) => p.sel), 'a player who spent the break gets no break slots');
  await page.keyboard.press('b');
  v = await view();
  ok(/already used/i.test(v.status), `pressing B with the break spent explains it (${v.status})`);

  // Two-player games have no wall break at all.
  await craft(mk({ rival: 'local', pieces: ['D4', 'A1', null, null, 'F4', 'G7', null, null], walls: [E('D4', 'E4'), E('D3', 'D4')] }));
  await page.focus(sel('[data-board]'));
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.slots.filter((s) => s.k).length === 0 && v.slots.length === 0 && v.moves.length === 8, 'Duel never offers a wall break, even beside walls');
  await page.keyboard.press('b');
  v = await view();
  ok(/two-player/i.test(v.status), `pressing B in a Duel explains breaks are three-player only (${v.status})`);

  // Keyboard: B marks a breakable wall and jumps the cursor to the gap; Enter moves through and builds.
  await craft(mk(tpBase));
  await trace();
  await page.focus(sel('[data-board]'));
  await page.keyboard.press('Enter'); // select D4
  await page.keyboard.press('b'); // first breakable wall in up/right/down/left order: D3-D4
  v = await view();
  ok(v.slots.filter((s) => s.on).map((s) => s.e).join() === String(E('D3', 'D4')) && sorted(v.moves).join(',') === sorted(['D2', 'C3', 'D3', 'E3'].map(cell)).join(','), `B marks the wall above D4 and the cursor jumps through the gap (${v.moves.map(cname).join(' ')})`);
  await page.keyboard.press('b'); // B again cycles to the next breakable wall (east of D4)
  v = await view();
  ok(v.slots.filter((s) => s.on).map((s) => s.e).join() === String(E('D4', 'E4')) && sorted(v.moves).join(',') === sorted(['E3', 'E4', 'E5'].map(cell)).join(','), `pressing B again cycles to the wall east of D4 and moves the cursor to E4 (${v.moves.map(cname).join(' ')})`);
  await page.keyboard.press('b'); // and back to the wall above D4
  v = await view();
  ok(v.slots.filter((s) => s.on).map((s) => s.e).join() === String(E('D3', 'D4')) && sorted(v.moves).join(',') === sorted(['D2', 'C3', 'D3', 'E3'].map(cell)).join(','), 'B cycles back round to the first breakable wall');
  await page.keyboard.press('Enter'); // pick the gap cell D3
  v = await view();
  ok(v.dests.join() === String(cell('D3')) && v.slots.filter((s) => s.b).length === 3, 'Enter on the gap cell enters build mode on D3 with the broken side excluded');
  await page.keyboard.press('Enter'); // build on the first offered side (north of D3)
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0 && s.phase === 'move'; }, [KEY], { timeout: 2500 });
  {
    const s = (await logs())[0];
    ok(s && s.pc[0] === cell('D3') && !s.walls.includes(E('D3', 'D4')) && s.walls.includes(E('D2', 'D3')) && s.brk[0] === 0, 'keyboard break commits: piece on D3, wall above removed, wall above D3 built, break spent');
  }

  // Computer (Hard) uses its wall break to escape when boxed in.
  await craft({ mode: 3, phase: 'move', turn: 2, diff: 'hard', rival: 'cpu', pc: ['B2', 'F6', 'F2', 'B6', 'A1', 'G7'].map(cell), walls: [E('A1', 'B1'), E('A1', 'A2')], brk: [1, 1, 1], place: 6, seq: 20, seed: 777, why: '', result: null });
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0; }, [KEY], { timeout: 2500 });
  {
    const { state: s } = await read();
    ok(s.phase === 'move' && s.turn === 0 && s.brk.join() === '1,1,0' && s.pc[4] === cell('B1') && s.walls.includes(E('B1', 'B2')) && !s.walls.includes(E('A1', 'B1')) && s.walls.includes(E('A1', 'A2')), `Hard (Green) breaks out of the boxed corner A1 through B1, builds south of B1, spends its break and passes the turn (pc ${s.pc.join(',')} walls ${s.walls.join(',')} brk ${s.brk.join('')} turn ${s.turn})`);
  }

  /* ---------- 5. difficulty: Hard avoids the loss Medium walks into ---------- */
  const puzzle = { mode: 2, phase: 'move', turn: 1, diff: 'medium', rival: 'cpu', pc: [15, 33, 4, 36, 26, 44, 30, 21], walls: [3, 6, 10, 13, 16, 18, 21, 22, 23, 28, 30, 32, 33, 35, 37, 40, 49, 54, 60, 62, 63, 64, 65, 66, 68, 71, 72, 73, 75, 77, 79, 81, 83], place: 4, seq: 37, seed: 137514, why: '', result: null };
  await craft(puzzle, { duel: { w: 0, d: 0, l: 0 }, three: { w: 0, d: 0, l: 0 } });
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0 && s.seq === 38; }, [KEY], { timeout: 2500 });
  v = await view();
  ok(v.state.pc[7] === cell('A3') && v.state.walls.includes(12) && !v.state.walls.includes(17) && v.walls.includes(12) && v.turn === 'You', `Medium (Computer) moves A4 to A3 with wall 12, walking into your sealing move (pc ${v.state.pc.join(',')} add ${v.state.walls.filter((e) => !puzzle.walls.includes(e)).join(',')} turn ${v.state.turn} seq ${v.state.seq})`);
  await clickCell(cell('E1'));
  await clickCell(cell('E1'));
  v = await view();
  ok(v.slots.map((s) => s.e).includes(4), 'Red can stay on E1 and build on its east side');
  await clickSlot(4);
  v = await view();
  ok(v.overlay && v.title === 'You win.' && v.rstats.join('|') === 'You=25 sq · 3 reg · max 17|Computer=24 sq · 4 reg · max 11', `against Medium, You seal the board and win 25-24 (${v.rstats.join(' | ')})`);
  ok(v.text === 'You sealed 25 squares; Computer 24.' && (await read()).stats.duel.w === 1, 'overlay text and Duel record after the win');
  await snap('win');
  await page.click(sel('.result .btn--primary')); // New round
  await page.waitForTimeout(80);
  v = await view();
  ok(!v.overlay && v.state.phase === 'place' && v.mode === '2', 'New round on the overlay starts a fresh game');

  await craft(Object.assign({}, puzzle, { diff: 'hard' }));
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0 && s.seq === 38; }, [KEY], { timeout: 2500 });
  v = await view();
  ok(v.state.pc[4] === cell('G3') && v.state.walls.includes(17) && v.state.pc[7] === cell('A4') && v.walls.includes(17) && v.turn === 'You', `Hard (Computer) instead moves F4 to G3 with wall 17, covering the threat (pc ${v.state.pc.join(',')} add ${v.state.walls.filter((e) => !puzzle.walls.includes(e)).join(',')} turn ${v.state.turn} seq ${v.state.seq})`);
  await trace();
  await clickCell(cell('E1'));
  await clickCell(cell('E1'));
  await clickSlot(4);
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.phase === 'over' || s.turn === 0; }, [KEY], { timeout: 2500 });
  {
    const s = (await logs())[0];
    ok(s && s.turn === 1 && s.phase === 'move' && s.walls.includes(4) && s.seq === 39, 'the same Red reply no longer ends the game against Hard (Blue to move next)');
  }
  v = await view();
  ok(!v.overlay && v.state.phase === 'move' && v.state.turn === 0, 'Hard replies and the game continues');

  // Difficulty selector + accumulated record.
  await page.click(sel('.go-seg--lvl [data-level="easy"]'));
  v = await view();
  ok(v.level === 'easy' && v.state.diff === 'easy' && /1W 0D 0L/.test(v.rec), `difficulty buttons update level and state; record shows the accumulated Duel record (${v.rec})`);
  await page.click(sel('.go-seg--lvl [data-level="medium"]'));

  /* ---------- 6. skipped turns ---------- */
  // Blue's pieces are all walled into cells; one two-cell pocket is shared with a stuck red piece, so play goes on.
  const skipWalls = [
    E('F2', 'F1'), E('F2', 'G2'), E('F2', 'E2'), E('F3', 'E3'), E('F3', 'F4'), E('F3', 'G3'),
    E('G7', 'G6'), E('G7', 'F7'), E('A7', 'A6'), E('A7', 'B7'), E('G1', 'G2'), E('G1', 'F1')
  ];
  await craft(mk({ rival: 'local', turn: 0, pieces: ['D4', 'F3', null, null, 'F2', 'G7', 'A7', 'G1'], walls: skipWalls }));
  v = await view();
  ok(!v.overlay && v.turn === 'Player 1' && v.pieces.length === 6, 'crafted state with walled-in Player 2 pieces restores with Player 1 to move');
  await clickCell(cell('D4'));
  await clickCell(cell('D4'));
  await clickSlot(E('D4', 'E4'));
  v = await view();
  ok(!v.overlay && v.state.turn === 0 && v.turn === 'Player 1' && v.state.pc[0] === cell('D4') && v.state.walls.includes(E('D4', 'E4')), 'Player 2 has no legal move and is passed over: Player 1 moves, builds and moves again');
  ok(/Player 2 skipped/.test(v.status), `status announces the skipped turn (${v.status})`);

  /* ---------- 7. keyboard play (cursor, select, stay, side pick, cancel) ---------- */
  await craft(mk({ rival: 'local', pieces: ['D4', 'A1', null, null, 'G7', 'G6', null, null], walls: [] }));
  await page.focus(sel('[data-board]'));
  await page.keyboard.press('ArrowRight');
  v = await view();
  ok(v.kb && v.state.turn === 0, 'keyboard input enables the visible cursor');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter'); // select D4 (cursor starts on D4)
  v = await view();
  ok(v.pieces.some((p) => p.sel && p.c === cell('D4')) && v.moves.length === 13, 'Enter selects the red piece under the cursor; an open board offers 13 destinations');
  await page.keyboard.press('ArrowDown'); // cursor D5
  await page.keyboard.press('ArrowRight'); // cursor E5
  await page.keyboard.press('Enter'); // build mode on E5
  v = await view();
  ok(v.dests.join() === String(cell('E5')) && v.slots.length === 4, 'arrows move the cursor to a reachable square and Enter previews E5 with 4 wall sides');
  await page.keyboard.press('ArrowRight');
  v = await view();
  ok(v.slots.find((s) => s.key) && v.slots.find((s) => s.key).e === E('E5', 'F5'), 'arrow keys pick a wall side in build mode');
  await page.keyboard.press('Escape');
  v = await view();
  ok(v.dests.length === 0 && v.slots.length === 0 && v.pieces.some((p) => p.sel && p.c === cell('D4')), 'Escape leaves build mode but keeps the piece selected');
  await page.keyboard.press('Escape');
  v = await view();
  ok(!v.pieces.some((p) => p.sel) && v.state.pc[0] === cell('D4'), 'Escape again clears the selection without moving');
  // cursor is on E5: step back to D4, select, move to D5, build on its east side
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.state.pc[0] === cell('D5') && v.state.walls.includes(E('D5', 'E5')) && v.state.turn === 1 && v.walls.includes(E('D5', 'E5')) && v.pieces.some((p) => p.c === cell('D5')) && v.turn === 'Player 2', 'keyboard move D4 to D5 with a wall on its east side commits, shows on the board and passes the turn');
  await snap('keyboard');

  /* ---------- 8. three-player and pass-and-play placement via controls ---------- */
  await page.click('[data-game-new]');
  await page.click(sel('.go-seg--mode [data-mode="3"]'));
  await page.waitForTimeout(80);
  v = await view();
  ok(v.mode === '3' && v.state.phase === 'place' && v.targets.length === 49 && v.turn === 'Player 1' && v.chips[2].name === 'Player 3' && v.chips[2].tag === 'Break ×1', '3 players: empty board, Player 1 places first, Player 3 chip shows its wall break');
  await clickCell(cell('D4'));
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.phase === 'place' && s.place === 5 && s.turn === 0; }, [KEY], { timeout: 2500 });
  v = await view();
  ok(v.pieces.length === 5 && v.pieces.filter((p) => p.p === 1).length === 2 && v.pieces.filter((p) => p.p === 2).length === 2 && v.turn === 'Player 1', 'Players 2 and 3 place automatically in between');
  ok(v.targets.length === 44 && new Set(v.pieces.map((p) => p.c)).size === 5, 'five pieces on distinct squares, 44 squares left');
  await clickCell(freeCell(v.state));
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.phase === 'move' && s.turn === 0; }, [KEY], { timeout: 1500 });
  v = await view();
  ok(v.pieces.length === 6 && v.state.phase === 'move' && v.turn === 'Player 1' && v.pieces.filter((p) => p.p === 0).length === 2 && v.targets.length === 0, 'last Player 1 placement completes the 3-player setup: 2 pieces each, Player 1 to move');
  await snap('three-player-setup');

  // Pass and play Duel.
  await page.click(sel('.go-seg--mode [data-mode="2"]'));
  await page.click(sel('.go-seg--rival [data-rival="local"]'));
  v = await view();
  ok(v.mode === '2' && v.rival === 'local' && v.state.phase === 'place' && v.targets.length === 45 && v.turn === 'Player 1', 'Pass & play Duel starts with Player 1 placing');
  await clickCell(cell('D4'));
  v = await view();
  ok(v.state.turn === 1 && v.turn === 'Player 2' && v.targets.length === 44, 'no computer move: the device passes straight to Player 2');
  await clickCell(cell('D5'));
  v = await view();
  ok(v.state.turn === 1 && v.turn === 'Player 2' && v.targets.length === 43, 'Player 2 places twice in a row');
  await clickCell(cell('D3'));
  v = await view();
  ok(v.state.turn === 0 && v.turn === 'Player 1' && v.targets.length === 42, 'Player 1 places last (order 1, 2, 2, 1)');
  await clickCell(cell('C4'));
  v = await view();
  ok(v.state.phase === 'move' && v.turn === 'Player 1' && v.pieces.length === 8 && v.state.turn === 0, 'local Duel enters the move phase with Player 1');

  /* ---------- 9. persistence of an unfinished game ---------- */
  await page.click(sel('.go-seg--lvl [data-level="hard"]'));
  await clickCell(cell('D4'));
  await clickCell(cell('D4'));
  await clickSlot(E('D4', 'E4'));
  v = await view();
  ok(v.state.walls.includes(E('D4', 'E4')) && v.state.turn === 1 && v.state.diff === 'hard', 'Red moves and builds in the local game; turn passes to Blue');
  const before = JSON.stringify(v.state);
  await reload();
  v = await view();
  ok(JSON.stringify(v.state) === before && v.walls.includes(E('D4', 'E4')) && v.turn === 'Player 2' && v.level === 'hard' && v.rival === 'local', 'reload restores the exact position, turn, mode, level and rival');

  /* ---------- 10. dark mode, mobile fit, screenshots ---------- */
  // Three-player mid-game with two sealed regions, Red to move and Red's D4 piece next to two walls it could break.
  const midWalls = regionWalls([['A1', 'B1', 'A2', 'B2'], ['F6', 'F7', 'G7']]).concat([E('C4', 'D4'), E('D3', 'D4')]);
  const mid = { mode: 3, phase: 'move', turn: 0, diff: 'medium', rival: 'cpu', pc: ['B2', 'D4', 'G7', 'D6', 'C3', 'F5'].map(cell), walls: midWalls, brk: [1, 1, 1], place: 6, seq: 30, seed: 99, why: '', result: null };
  await craft(mid, { duel: { w: 1, d: 0, l: 0 }, three: { w: 0, d: 1, l: 0 } });
  v = await view();
  ok(!v.overlay && v.chips.map((c) => c.n).join(',') === '4,3,0' && v.sealed.length === 7, `mid-game three-player state: sealed Red 4 and Blue 3 (${v.sealed.length} tinted cells)`);
  await clickCell(cell('D4'));
  v = await view();
  ok(v.pieces.some((p) => p.sel && p.c === cell('D4')) && v.moves.length === 7 && sorted(v.slots.filter((s) => s.k).map((s) => s.e)).join(',') === sorted([E('C4', 'D4'), E('D3', 'D4')]).join(','), `mid-game piece D4 offers 7 moves and 2 breakable walls (${v.moves.map(cname).join(' ')})`);
  const midState = JSON.stringify(v.state);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(220);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  v = await view();
  ok(v.fold.bottom <= 800 && v.fold.sw <= v.fold.iw, `1280x800 dark: still fits above the fold (bottom ${v.fold.bottom})`);
  await snap('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  await snap('mobile-break');
  v = await view();
  ok(v.fold.sw <= v.fold.iw, `390x844: no horizontal overflow (${v.fold.sw} <= ${v.fold.iw})`);
  ok(v.fold.bottom <= 844, `390x844: HUD, scores and board fit above the fold (bottom ${v.fold.bottom})`);
  ok(v.fold.bw >= 320 && Math.abs(v.fold.bw - v.fold.bh) <= 1, `mobile board is a ~324px square (${v.fold.bw}x${v.fold.bh})`);
  ok(JSON.stringify(v.state) === midState, 'resizing keeps the game state (selection and all)');
  {
    const hit = await page.evaluate((root) => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
      const s = document.querySelector(root + ' .go-slot'), c = document.querySelector(root + ' .go-cell'), seg = document.querySelector(root + ' .go-seg'), btn = document.querySelector(root + ' .go-seg__b');
      const cs = s ? getComputedStyle(s, '::after') : null;
      return { cell: r(c), seg: r(seg), btn: r(btn), after: cs ? { t: cs.top, b: cs.bottom, l: cs.left, r: cs.right } : null };
    }, ROOT);
    ok(hit.cell.w >= 40 && hit.cell.h >= 40, `mobile cells are ${hit.cell.w}x${hit.cell.h}px tap targets`);
    ok(hit.seg.h >= 36 && hit.btn.h >= 30 && hit.after !== null, `mobile segmented controls are ${hit.seg.h}px tall (buttons ${hit.btn.h}px) and wall slots expand their hit area (${hit.after ? hit.after.l + ' / ' + hit.after.r : 'n/a'})`);
  }
  // mobile tap flow: tap the selected piece's own cell to stay put, then build on a highlighted side
  await clickCell(cell('D4'));
  v = await view();
  ok(v.dests.join() === String(cell('D4')) && sorted(v.slots.filter((s) => s.b).map((s) => s.e)).join(',') === sorted([E('D4', 'E4'), E('D4', 'D5')]).join(','), 'tap flow: tapping the selected piece\'s own square means stay put and offers its 2 open wall sides');
  await snap('mobile-build');
  await clickSlot(E('D4', 'E4'));
  await page.waitForFunction(([key]) => { const s = JSON.parse(localStorage.getItem(key + 'state')); return s.turn === 0 && s.phase === 'move'; }, [KEY], { timeout: 2500 });
  v = await view();
  ok(v.state.pc[1] === cell('D4') && v.state.walls.includes(E('D4', 'E4')) && !v.overlay && v.fold.bottom <= 844, `tap build commits (stay on D4, wall built), rivals reply and the board still fits (bottom ${v.fold.bottom})`);
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(200);
  await snap('mobile-dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);

  // fresh Duel placement on mobile
  await page.click('[data-game-new]');
  await page.click(sel('.go-seg--mode [data-mode="2"]'));
  await page.waitForTimeout(80);
  v = await view();
  ok(v.fold.bottom <= 844 && v.fold.sw <= v.fold.iw && v.targets.length === 45, `390x844: fresh Duel placement fits above the fold (bottom ${v.fold.bottom})`);
  await snap('mobile-duel');

  /* ---------- 11. clicking a player name renames that player ---------- */
  ok(await page.locator(sel('[data-rename]')).count() === 0, 'no separate Rename button in the control bar');
  await page.click(sel('.go-chip[data-chip="0"] .go-chip__name'));
  await page.waitForSelector('.go-rename-dlg[open]');
  await page.waitForTimeout(60);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-rn') === '0'), 'clicking You opens the rename dialog focused on that player');
  await page.fill('.go-rename-input, .go-rename__input[data-rn="0"]', 'Alice');
  await page.click('.go-rename__actions button[type="submit"]');
  await page.waitForTimeout(120);
  v = await view();
  ok(v.chips[0].name === 'Alice' && v.turn === 'Alice', 'renaming from the score name updates the active chip name');
  await page.click(sel('.go-chip[data-chip="1"] .go-chip__name'));
  await page.waitForSelector('.go-rename-dlg[open]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  ok(await page.locator('.go-rename-dlg[open]').count() === 0, 'Escape closes the rename dialog');
}
