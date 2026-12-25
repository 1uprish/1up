// Per-game test module for Chess. Runs inside the WIP harness.
// Engine rules are verified with perft through window.__chessPerft (exposed by chess.js for tests);
// UI rules are exercised with crafted positions written to UP.store('chess') keys + reloads.
// Under prefers-reduced-motion the computer replies on a 0 ms timer, so tests await its status.
export default async function ({ page, ok, shot }) {
  const KEY = '1up:v1:chess:';
  const ROOT = '[data-game="chess"]';
  const FILES = 'abcdefgh';
  const G2C = { '\u265f': 'p', '\u265e': 'n', '\u265d': 'b', '\u265c': 'r', '\u265b': 'q', '\u265a': 'k' };
  // 0x88 square index: a1=0, h1=7, a8=112, h8=119
  const sq = (name) => (Number(name[1]) - 1) * 16 + FILES.indexOf(name[0]);
  const sel = (name) => `${ROOT} .ch-sq[data-sq="${sq(name)}"]`;
  const zero = () => ({ cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } });
  const mk = (fen, over = {}) => ({ fen, hist: [], mode: 'pvp', level: 'medium', flip: 0, rec: 0, ...over });
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const P = (s) => s; // readability marker for placement strings

  const view = () => page.evaluate((root) => {
    const q = (s) => document.querySelector(root + ' ' + s);
    const all = (s) => [...document.querySelectorAll(root + ' ' + s)];
    const cells = {};
    all('.ch-sq').forEach((b) => {
      const p = b.querySelector('.ch-p');
      cells[Number(b.getAttribute('data-sq'))] = {
        cls: b.className, glyph: p ? p.textContent : '',
        side: p && p.classList.contains('ch-p--w') ? 'w' : p && p.classList.contains('ch-p--b') ? 'b' : '',
        order: b.style.order, cf: b.querySelector('.ch-cf').textContent, cr: b.querySelector('.ch-cr').textContent,
      };
    });
    const boardPs = all('.ch-board .ch-p');
    const promo = q('[data-promo]');
    const ae = document.activeElement;
    return {
      cells, cellsN: all('.ch-sq').length,
      pieces: boardPs.filter((p) => p.textContent).length,
      whites: boardPs.filter((p) => p.textContent && p.classList.contains('ch-p--w')).length,
      blacks: boardPs.filter((p) => p.textContent && p.classList.contains('ch-p--b')).length,
      sel: all('.ch-sq.is-sel').map((b) => Number(b.getAttribute('data-sq'))),
      dests: all('.ch-sq.is-dest').map((b) => Number(b.getAttribute('data-sq'))),
      caps: all('.ch-sq.is-cap').map((b) => Number(b.getAttribute('data-sq'))),
      last: all('.ch-sq.is-last').map((b) => Number(b.getAttribute('data-sq'))),
      checks: all('.ch-sq.is-check').map((b) => Number(b.getAttribute('data-sq'))),
      own: all('.ch-sq.is-own').length,
      status: q('[data-status]').textContent,
      moves: all('.ch-moves li').map((li) => li.textContent.replace(/\s+/g, ' ').trim()),
      movesLast: q('.ch-moves .is-last') ? q('.ch-moves .is-last').textContent : '',
      capTop: q('[data-cap-top]').textContent.replace(/\s+/g, ' ').trim(),
      capBot: q('[data-cap-bot]').textContent.replace(/\s+/g, ' ').trim(),
      overlay: !!q('.result'),
      kicker: q('.result__kicker') ? q('.result__kicker').textContent : '',
      title: q('.result__title') ? q('.result__title').textContent : '',
      text: q('.result__text') ? q('.result__text').textContent : '',
      actions: all('.result__actions .btn').map((b) => b.textContent),
      hud: all('.hud .stat__v').map((n) => n.textContent),
      labels: all('.hud .stat .t-label').map((n) => n.textContent),
      undo: q('[data-undo]').disabled,
      mode: all('[data-mode]').map((b) => b.getAttribute('aria-pressed')),
      level: all('[data-level]').map((b) => b.getAttribute('aria-pressed')),
      levelDisabled: all('[data-level]').every((b) => b.disabled),
      flip: q('[data-flip]').getAttribute('aria-pressed'),
      promo: !promo.hidden,
      promoBtns: all('[data-promo-p]').map((b) => b.getAttribute('data-promo-p')),
      promoFocus: ae && ae.getAttribute ? ae.getAttribute('data-promo-p') : null,
      promoGlyphs: all('[data-promo-p] .ch-p').map((p) => p.className),
      activeSq: ae && ae.getAttribute ? ae.getAttribute('data-sq') : null,
      state: JSON.parse(localStorage.getItem('1up:v1:chess:state') || 'null'),
      scores: JSON.parse(localStorage.getItem('1up:v1:chess:stats') || 'null'),
    };
  }, ROOT);

  // Placement field (rank 8 first) rebuilt from the rendered board.
  const placement = (v) => {
    const out = [];
    for (let r = 7; r >= 0; r--) {
      let row = '', e = 0;
      for (let f = 0; f < 8; f++) {
        const c = v.cells[sq(FILES[f] + (r + 1))];
        if (!c.glyph) { e++; continue; }
        if (e) { row += e; e = 0; }
        const ch = G2C[c.glyph];
        row += c.side === 'w' ? ch.toUpperCase() : ch;
      }
      if (e) row += e;
      out.push(row);
    }
    return out.join('/');
  };
  const at = (v, name) => { const c = v.cells[sq(name)]; return (c.glyph ? c.side + G2C[c.glyph].toUpperCase() : '-'); };
  const same = (arr, names) => arr.slice().sort((a, b) => a - b).join(',') === names.map(sq).sort((a, b) => a - b).join(',');

  const reload = async () => { await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(40); };
  const craft = async (state, scores) => {
    await page.evaluate(({ key, state, scores }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores !== undefined) localStorage.setItem(key + 'stats', JSON.stringify(scores));
    }, { key: KEY, state, scores });
    await reload();
  };
  const craftNow = async (state, scores) => {
    await page.evaluate(({ key, state, scores }) => {
      localStorage.setItem(key + 'state', JSON.stringify(state));
      if (scores !== undefined) localStorage.setItem(key + 'stats', JSON.stringify(scores));
    }, { key: KEY, state, scores });
    await page.reload({ waitUntil: 'domcontentloaded' });
  };
  const tapp = async (name) => { await page.click(sel(name)); await page.waitForTimeout(20); };
  const seq = async (...names) => { for (const n of names) await tapp(n); };
  const waitHuman = () => page.waitForFunction((s) => {
    const e = document.querySelector(s);
    return e && e.textContent.indexOf('Computer is thinking') < 0;
  }, `${ROOT} [data-status]`, { timeout: 8000 });
  const fold = () => page.evaluate((root) => {
    const g = document.querySelector(root).getBoundingClientRect();
    const b = document.querySelector(root + ' .ch-board').getBoundingClientRect();
    const c = document.querySelector(root + ' .ch-sq').getBoundingClientRect();
    const s = document.querySelector(root + ' .ch-status').getBoundingClientRect();
    return {
      bottom: Math.round(g.bottom), top: Math.round(g.top), sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      bw: Math.round(b.width), bh: Math.round(b.height), cw: Math.round(c.width), ch: Math.round(c.height),
      statusTop: Math.round(s.top), boardBottom: Math.round(b.bottom),
    };
  }, ROOT);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((key) => { localStorage.removeItem(key + 'state'); localStorage.removeItem(key + 'stats'); }, KEY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await reload();

  /* ---------- 1. initial render ---------- */
  ok((await page.locator(ROOT).count()) === 1, 'root [data-game="chess"] renders once');
  let v = await view();
  ok(v.cellsN === 64 && (await page.locator(`${ROOT} .ch-sq`).count()) === 64, '8x8 board renders 64 square buttons');
  ok(v.pieces === 32 && v.whites === 16 && v.blacks === 16, '32 pieces set up: 16 white, 16 black');
  ok(placement(v) === P('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), `starting placement matches (${placement(v)})`);
  ok(at(v, 'e1') === 'wK' && at(v, 'd1') === 'wQ' && at(v, 'd8') === 'bQ' && at(v, 'e8') === 'bK' && at(v, 'e2') === 'wP' && at(v, 'e7') === 'bP', 'kings, queens and pawns start on their home squares');
  ok(v.cells[sq('a1')].cf === 'a' && v.cells[sq('a1')].cr === '1' && v.cells[sq('h1')].cf === 'h' && v.cells[sq('a8')].cr === '8' && v.cells[sq('a1')].order === '56', 'coordinates a-h / 1-8 sit on the bottom row and left column');
  ok(v.status === 'Your move.' && v.undo === true && !v.overlay && v.moves.length === 0, 'fresh status "Your move.", Undo disabled, empty move list, no overlay');
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && v.hud.join('|') === '0|0|0', 'HUD defaults to Wins / Draws / Losses at 0');
  ok(v.mode.join('|') === 'true|false' && v.level.join('|') === 'false|true|false' && !v.levelDisabled, 'defaults are vs Computer / Medium');
  ok(v.own === 16, 'all 16 white pieces are pickable at the start');

  let f = await fold();
  ok(f.sw <= f.iw, `1280x800: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 800, `1280x800: game fits above the fold (bottom ${f.bottom})`);
  ok(f.cw >= 44 && Math.abs(f.bw - f.bh) < 3, `desktop board is square with ${f.cw}px squares (${f.bw}x${f.bh})`);
  await shot('initial');

  /* ---------- 2. engine perft (rules verification) ---------- */
  const hook = await page.evaluate(() => ({ ok: !!window.__chessPerft, start: window.__chessPerft.start, kiwi: window.__chessPerft.kiwipete }));
  ok(hook.ok && hook.start === START && hook.kiwi.indexOf('r3k2r/p1ppqpb1') === 0, 'perft hook window.__chessPerft is exposed with reference positions');
  const perft = (fen, d) => page.evaluate(({ fen, d }) => window.__chessPerft.perft(fen, d), { fen, d });
  for (const [d, exp] of [[1, 20], [2, 400], [3, 8902], [4, 197281]]) {
    const n = await perft(START, d);
    ok(n === exp, `perft startpos depth ${d} = ${n} (expected ${exp})`);
  }
  for (const [d, exp] of [[1, 48], [2, 2039], [3, 97862]]) {
    const n = await perft(hook.kiwi, d);
    ok(n === exp, `perft Kiwipete (castling) depth ${d} = ${n} (expected ${exp})`);
  }
  const EP_POS = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
  for (const [d, exp] of [[1, 14], [2, 191], [3, 2812], [4, 43238]]) {
    const n = await perft(EP_POS, d);
    ok(n === exp, `perft en-passant position depth ${d} = ${n} (expected ${exp})`);
  }
  const PROMO_POS = 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1';
  for (const [d, exp] of [[1, 6], [2, 264], [3, 9467]]) {
    const n = await perft(PROMO_POS, d);
    ok(n === exp, `perft promotion/castling position depth ${d} = ${n} (expected ${exp})`);
  }

  /* ---------- 3. 2 Players: select, move, SAN list, undo, keyboard, flip ---------- */
  await page.click(`${ROOT} [data-mode="pvp"]`);
  await page.waitForTimeout(30);
  v = await view();
  ok(v.labels.join('|') === 'White wins|Draws|Black wins' && v.levelDisabled && v.status === 'White to move.' && v.undo, '2 Players: White to move, levels disabled, tally relabelled');
  await tapp('e2');
  v = await view();
  ok(v.sel.join(',') === String(sq('e2')) && same(v.dests, ['e3', 'e4']) && v.caps.length === 0 && v.own === 16, 'clicking e2 selects it and marks e3/e4 dots only');
  await tapp('e4');
  v = await view();
  ok(at(v, 'e4') === 'wP' && at(v, 'e2') === '-' && v.status === 'Black to move.' && v.moves.join('|') === '1. e4' && v.movesLast === 'e4', 'e2-e4 moves the pawn, logs "1. e4" and passes the turn');
  ok(same(v.last, ['e2', 'e4']) && v.undo === false, 'last-move highlight covers e2 and e4; Undo enabled');
  await seq('e7', 'e5', 'g1', 'f3', 'b8', 'c6');
  v = await view();
  ok(v.moves.join('|') === '1. e4 e5|2. Nf3 Nc6' && v.movesLast === 'Nc6' && v.status === 'White to move.', '1. e4 e5 2. Nf3 Nc6 is logged in algebraic notation');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.moves.join('|') === '1. e4 e5|2. Nf3' && at(v, 'c6') === '-' && at(v, 'b8') === 'bN' && same(v.last, ['g1', 'f3']) && v.status === 'Black to move.', 'Undo in 2 Players takes back only Black\'s last move');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.moves.join('|') === '1. e4 e5' && at(v, 'f3') === '-' && at(v, 'g1') === 'wN' && v.status === 'White to move.' && same(v.last, ['e7', 'e5']), 'second Undo takes back White\'s knight move and returns the turn to White');

  // selection switching and deselect
  await tapp('g1');
  v = await view();
  ok(v.sel.join(',') === String(sq('g1')) && same(v.dests, ['e2', 'f3', 'h3']), 'knight g1 offers e2, f3 and h3');
  await tapp('d2');
  v = await view();
  ok(v.sel.join(',') === String(sq('d2')) && same(v.dests, ['d3', 'd4']), 'clicking another own piece switches the selection (d2 pawn)');
  await tapp('e5');
  v = await view();
  ok(v.sel.length === 0 && at(v, 'd2') === 'wP', 'clicking a non-destination square deselects without moving');
  await tapp('e5');
  v = await view();
  ok(v.sel.length === 0 && v.own === 16, 'clicking an enemy piece does not select it');

  // keyboard: roving focus, Enter selects, arrows move focus, Enter moves, U undoes, F flips
  await page.click(`${ROOT} [data-new]`);
  await page.waitForTimeout(30);
  v = await view();
  ok(v.pieces === 32 && v.status === 'White to move.' && v.undo === true && v.moves.length === 0, 'New game resets the board in 2 Players');
  await page.focus(sel('e2'));
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.sel.join(',') === String(sq('e2')) && same(v.dests, ['e3', 'e4']), 'Enter on focused e2 selects the pawn');
  await page.keyboard.press('ArrowUp');
  v = await view();
  ok(v.activeSq === String(sq('e3')), 'ArrowUp moves focus from e2 to e3');
  await page.keyboard.press('Enter');
  v = await view();
  ok(at(v, 'e3') === 'wP' && at(v, 'e2') === '-' && v.status === 'Black to move.' && v.movesLast === 'e3', 'Enter on e3 plays the move');
  await page.keyboard.press('u');
  v = await view();
  ok(at(v, 'e2') === 'wP' && at(v, 'e3') === '-' && v.status === 'White to move.' && v.undo === true, 'U key undoes the move');
  await page.focus(sel('e2'));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  v = await view();
  ok(v.activeSq === String(sq('d1')), 'ArrowLeft then ArrowDown walks focus from e2 to d1');
  await page.keyboard.press('Enter');
  v = await view();
  ok(v.sel.join(',') === String(sq('d1')) && v.dests.length === 0, 'Enter selects the queen on d1, which is boxed in by its own pawns');
  await page.keyboard.press('Escape');
  v = await view();
  ok(v.sel.length === 0, 'Escape clears the selection');

  // flip board
  await page.click(`${ROOT} [data-flip]`);
  v = await view();
  ok(v.flip === 'true' && v.cells[sq('h8')].order === '56' && v.cells[sq('h8')].cf === 'h' && v.cells[sq('h8')].cr === '8' && v.cells[sq('a1')].order === '7' && v.cells[sq('a1')].cf === '' && v.cells[sq('a1')].cr === '', 'Flip puts h8 at bottom-left with its coordinate and clears a1 labels');
  await page.focus(sel('h8'));
  await page.keyboard.press('ArrowUp');
  v = await view();
  ok(v.activeSq === String(sq('h7')), 'when flipped, ArrowUp moves up the screen (h8 -> h7)');
  await page.keyboard.press('ArrowDown');
  v = await view();
  ok(v.activeSq === String(sq('h8')), 'when flipped, ArrowDown returns down the screen (h7 -> h8)');
  await page.keyboard.press('f');
  v = await view();
  ok(v.flip === 'false' && v.cells[sq('a1')].order === '56' && v.cells[sq('a1')].cf === 'a' && v.cells[sq('a1')].cr === '1', 'F key flips back to White at the bottom');

  /* ---------- 4. castling ---------- */
  const CASTLE = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1';
  await craft(mk(CASTLE), zero());
  await tapp('e1');
  v = await view();
  ok(['g1', 'c1', 'd1', 'f1'].every((n) => v.dests.includes(sq(n))), 'king e1 offers both castles (g1, c1) and normal moves');
  await tapp('g1');
  v = await view();
  ok(at(v, 'g1') === 'wK' && at(v, 'f1') === 'wR' && at(v, 'h1') === '-' && v.movesLast === 'O-O' && same(v.last, ['e1', 'g1']), 'White kingside castling: king g1, rook f1, logged O-O');
  await tapp('e8');
  v = await view();
  ok(v.dests.includes(sq('g8')) && v.dests.includes(sq('c8')), 'Black king e8 offers both castles');
  await tapp('g8');
  v = await view();
  ok(at(v, 'g8') === 'bK' && at(v, 'f8') === 'bR' && at(v, 'h8') === '-' && v.moves.join('|') === '1. O-O O-O' && v.status === 'White to move.', 'Black kingside castling works and is logged O-O');

  await craft(mk(CASTLE), zero());
  await seq('e1', 'c1');
  v = await view();
  ok(at(v, 'c1') === 'wK' && at(v, 'd1') === 'wR' && at(v, 'a1') === '-' && v.movesLast === 'O-O-O', 'White queenside castling: king c1, rook d1, logged O-O-O');

  await craft(mk('r3kr1r/pppp2pp/8/8/8/8/PPPP11PP/R3K2R w KQkq - 0 1'), zero());
  await tapp('e1');
  v = await view();
  ok(v.dests.includes(sq('c1')) && !v.dests.includes(sq('g1')) && !v.dests.includes(sq('f1')), 'cannot castle through check (f1 attacked by rook f8) but queenside is offered');

  await craft(mk('4r1k1/pppp1ppp/8/8/8/8/PPPP1PPP/R3K2R w KQ - 0 1'), zero());
  v = await view();
  ok(v.checks.join(',') === String(sq('e1')) && v.status === 'White to move. Check.' && v.own === 10, 'king in check is marked and status says Check');
  await tapp('e1');
  v = await view();
  ok(!v.dests.includes(sq('g1')) && !v.dests.includes(sq('c1')) && v.dests.includes(sq('d1')) && v.dests.includes(sq('f1')), 'cannot castle out of check');

  await craft(mk('6rk/pppppp1p/8/8/8/8/PPPPP11P/R3K2R w KQ - 0 1'), zero());
  await tapp('e1');
  v = await view();
  ok(!v.dests.includes(sq('g1')) && v.dests.includes(sq('c1')), 'cannot castle into check (g1 attacked by rook g8)');

  await craft(mk('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/RN2K2R w KQkq - 0 1'), zero());
  await tapp('e1');
  v = await view();
  ok(!v.dests.includes(sq('c1')) && v.dests.includes(sq('g1')), 'queenside castling blocked by a piece on b1');

  await craft(mk(CASTLE), zero());
  await seq('a1', 'b1', 'h8', 'g8', 'b1', 'a1', 'g8', 'h8');
  v = await view();
  ok(v.moves.join('|') === '1. Rb1 Rg8|2. Ra1 Rh8' && v.status === 'White to move.', 'rooks tour a1-b1-a1 and h8-g8-h8');
  await tapp('e1');
  v = await view();
  ok(!v.dests.includes(sq('c1')) && v.dests.includes(sq('g1')) && v.dests.includes(sq('d1')) && v.dests.includes(sq('f1')) && v.state.fen.split(' ')[2] === 'Kq', 'castling rights are lost after a rook moves, even when it returns (FEN rights Kq)');

  /* ---------- 5. en passant ---------- */
  const EP = '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1';
  await craft(mk(EP), zero());
  await seq('d7', 'd5');
  v = await view();
  ok(at(v, 'd5') === 'bP' && v.state.fen.split(' ')[3] === 'd6', 'double push d7-d5 sets the en passant square d6');
  await tapp('e5');
  v = await view();
  ok(v.dests.includes(sq('e6')) && v.caps.join(',') === String(sq('d6')) && v.dests.length === 1, 'white pawn e5 marks e6 as a dot and d6 as an en passant capture ring');
  await tapp('d6');
  v = await view();
  ok(at(v, 'd6') === 'wP' && at(v, 'd5') === '-' && at(v, 'e5') === '-' && v.moves.join('|') === '1. d5|2. exd6' && v.pieces === 3, 'en passant exd6 removes the black pawn from d5');
  ok(v.capBot.indexOf('White took') === 0 && v.capTop.indexOf('Black took') === 0, 'captured trays are labelled White took (bottom) / Black took (top)');
  ok(v.capBot.indexOf('\u265f') > 0 && v.capBot.indexOf('+1') > 0 && v.capTop.indexOf('+') < 0, 'White\'s tray shows the captured pawn and +1; Black\'s tray has no advantage');
  await shot('midgame');

  await craft(mk(EP), zero());
  await seq('d7', 'd5', 'e1', 'd1', 'e8', 'd8');
  await tapp('e5');
  v = await view();
  ok(v.dests.join(',') === String(sq('e6')) && v.caps.length === 0, 'en passant expires after one move (only e6 remains)');

  await craft(mk('4k3/8/8/KPp4r/8/8/8/8 w - c6 0 1'), zero());
  await tapp('b5');
  v = await view();
  ok(v.dests.join(',') === String(sq('b6')) && v.caps.length === 0, 'en passant that would expose the king along the rank is illegal');

  /* ---------- 6. promotion ---------- */
  const PROMO = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  await craft(mk(PROMO), zero());
  await tapp('a7');
  v = await view();
  ok(v.dests.join(',') === String(sq('a8')), 'pawn a7 has only a8 as a destination');
  await tapp('a8');
  v = await view();
  ok(v.promo && v.promoBtns.join(',') === '5,4,3,2' && v.promoFocus === '5' && v.promoGlyphs.every((c) => c === 'ch-p ch-p--w'), 'reaching a8 opens the promotion dialog with Q R B N and Queen focused by default');
  ok(v.status === 'Choose a promotion piece.' && at(v, 'a7') === 'wP', 'pawn waits on a7 while the dialog is open');
  await page.click(`${ROOT} [data-promo-p="4"]`);
  v = await view();
  ok(!v.promo && at(v, 'a8') === 'wR' && v.movesLast === 'a8=R+' && v.status === 'Black to move. Check.' && v.activeSq === String(sq('a8')), 'choosing Rook under-promotes to a rook with check, logged a8=R+, focus returns to a8');
  await page.click(`${ROOT} [data-undo]`);
  await seq('a7', 'a8');
  await page.keyboard.press('Enter');
  v = await view();
  ok(!v.promo && at(v, 'a8') === 'wQ' && v.movesLast === 'a8=Q+' && v.checks.join(',') === String(sq('e8')) && v.status === 'Black to move. Check.', 'Enter accepts the default Queen: a8=Q+ with check on e8');
  await page.click(`${ROOT} [data-undo]`);
  await seq('a7', 'a8');
  await page.click(`${ROOT} [data-promo-p="2"]`);
  v = await view();
  ok(at(v, 'a8') === 'wN' && v.movesLast === 'a8=N' && v.checks.length === 0, 'under-promotion to knight: a8=N, no check');
  await page.click(`${ROOT} [data-undo]`);
  await seq('a7', 'a8');
  await page.keyboard.press('Escape');
  v = await view();
  ok(!v.promo && at(v, 'a7') === 'wP' && at(v, 'a8') === '-' && v.sel.length === 0 && v.status === 'White to move.', 'Escape cancels promotion and leaves the pawn on a7');

  await craft(mk('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1'), zero());
  await seq('a7', 'b8');
  v = await view();
  ok(v.promo && v.promoBtns.length === 4, 'capturing into the last rank also opens promotion');
  await page.click(`${ROOT} [data-promo-p="5"]`);
  v = await view();
  ok(at(v, 'b8') === 'wQ' && at(v, 'a7') === '-' && v.movesLast === 'axb8=Q+' && v.checks.join(',') === String(sq('e8')), 'capture-promotion axb8=Q+ replaces the rook and checks e8');

  await craft(mk('4k3/8/8/8/8/8/p7/4K3 b - - 0 1'), zero());
  await seq('a2', 'a1');
  v = await view();
  ok(v.promo && v.promoGlyphs.every((c) => c === 'ch-p ch-p--b'), 'Black promotion shows black piece glyphs in the dialog');
  await page.click(`${ROOT} [data-promo-p="5"]`);
  v = await view();
  ok(at(v, 'a1') === 'bQ' && v.movesLast === 'a1=Q+' && v.checks.join(',') === String(sq('e1')), 'Black promotes with a1=Q+ checking the white king');

  /* ---------- 7. pins, check, checkmate ---------- */
  await craft(mk('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1'), zero());
  await tapp('e2');
  v = await view();
  ok(v.sel.join(',') === String(sq('e2')) && v.dests.length === 0 && v.status === 'That piece has no legal move.', 'a pinned knight has no legal destination');

  await craft(mk('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1'), zero());
  await tapp('e1');
  v = await view();
  ok(same(v.caps, ['e2']) && same(v.dests, ['d1', 'f1']), 'king in check can capture the rook (ring on e2) or step to d1/f1 only');

  // Scholar's mate as White vs Computer
  const SCHOLAR = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  await craft(mk(SCHOLAR, { mode: 'cpu', level: 'medium' }), zero());
  v = await view();
  ok(v.status === 'Your move.' && v.undo === true && !v.overlay, 'crafted vs Computer position waits for White');
  await tapp('h5');
  v = await view();
  ok(v.caps.includes(sq('f7')) && v.caps.includes(sq('e5')) && v.dests.includes(sq('h6')) && !v.dests.includes(sq('f7')), 'queen h5 shows capture rings on f7 and e5 and plain dots elsewhere');
  await tapp('f7');
  v = await view();
  ok(v.overlay && v.kicker === 'You win' && v.title === 'Checkmate.' && v.text === 'You checkmated the computer.', 'Qxf7# shows the win overlay (You win / Checkmate.)');
  ok(v.status === 'Checkmate. You win.' && v.moves.join('|') === '4. Qxf7#' && v.checks.join(',') === String(sq('e8')), 'status, SAN "Qxf7#" and check mark on e8');
  ok(v.hud.join('|') === '1|0|0' && v.scores && v.scores.cpu.w === 1, 'win is counted and saved to stats.cpu.w');
  ok(v.actions.join('|') === 'Play again|Undo last move', 'overlay offers Play again and Undo last move');
  await shot('win');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && at(v, 'h5') === 'wQ' && at(v, 'f7') === 'bP' && v.status === 'Your move.' && v.hud.join('|') === '0|0|0' && v.scores.cpu.w === 0, 'Undo last move from the overlay restores the position and takes the win off the record');
  await seq('h5', 'f7');
  v = await view();
  ok(v.overlay && v.hud.join('|') === '1|0|0', 'mate can be replayed');
  await page.click(`${ROOT} .result .btn--primary`);
  v = await view();
  ok(!v.overlay && v.pieces === 32 && v.status === 'Your move.' && v.undo === true && v.moves.length === 0 && v.hud.join('|') === '1|0|0', 'Play again starts a fresh vs Computer game and keeps the record');

  // Fool's mate in 2 Players (Black wins)
  await craft(mk(START, { mode: 'pvp' }), zero());
  await seq('f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
  v = await view();
  ok(v.overlay && v.kicker === 'Black wins' && v.title === 'Checkmate.' && v.text === 'Black delivered checkmate.', 'Fool\'s mate: overlay says Black wins by checkmate');
  ok(v.status === 'Black wins by checkmate.' && v.moves.join('|') === '1. f3 e5|2. g4 Qh4#' && v.checks.join(',') === String(sq('e1')), 'Fool\'s mate status, SAN "Qh4#" and check mark on e1');
  ok(v.labels.join('|') === 'White wins|Draws|Black wins' && v.hud.join('|') === '0|0|1' && v.scores.pvp.l === 1, 'Black win counted in the 2 Players tally');
  ok(v.actions.join('|') === 'Play again|Undo last move', 'checkmate overlay offers Play again and Undo last move');
  await shot('mate');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && at(v, 'd8') === 'bQ' && at(v, 'h4') === '-' && at(v, 'g4') === 'wP' && v.status === 'Black to move.' && v.scores.pvp.l === 0, 'Undo last move after checkmate restores Qd8 and clears the loss');
  await seq('d8', 'h4');
  v = await view();
  ok(v.overlay && v.hud.join('|') === '0|0|1', 'Fool\'s mate can be replayed after undo');
  await page.click(`${ROOT} .result .btn--primary`);
  v = await view();
  ok(!v.overlay && v.pieces === 32 && v.status === 'White to move.' && v.undo === true && v.hud.join('|') === '0|0|1', 'Play again resets the 2 Players board and keeps the tally');

  /* ---------- 8. draws ---------- */
  // stalemate: Qe4-g6 leaves the black king on h8 with no legal move and no check
  await craft(mk('7k/8/5K2/8/4Q3/8/8/8 w - - 0 1'), zero());
  await seq('e4', 'g6');
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Stalemate.' && v.text === 'The side to move has no legal move and is not in check.', 'stalemate overlay (Draw / Stalemate.)');
  ok(v.status === 'Draw by stalemate.' && v.movesLast === 'Qg6' && v.scores.pvp.d === 1, 'stalemate status, SAN Qg6 (no check suffix) and draw counted');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && at(v, 'e4') === 'wQ' && v.status === 'White to move.' && v.scores.pvp.d === 0, 'Undo after stalemate restores the queen and removes the draw');

  // threefold repetition: Ra1-b1-a1 with Ke8-d8-e8 twice
  await craft(mk('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'), zero());
  await seq('a1', 'b1', 'e8', 'd8', 'b1', 'a1', 'd8', 'e8');
  v = await view();
  ok(!v.overlay && v.status === 'White to move.' && v.moves.length === 2, 'second occurrence of the start position is not yet a draw');
  await seq('a1', 'b1', 'e8', 'd8', 'b1', 'a1', 'd8', 'e8');
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Threefold repetition.' && v.status === 'Draw by threefold repetition.', 'third occurrence of the same position is a draw');
  ok(v.moves.join('|') === '1. Rb1 Kd8|2. Ra1 Ke8|3. Rb1 Kd8|4. Ra1 Ke8' && v.scores.pvp.d === 1, 'repetition line logged and draw counted');

  // 50-move rule
  await craft(mk('4k3/8/8/8/8/8/8/R3K3 w - - 99 60'), zero());
  v = await view();
  ok(!v.overlay && v.status === 'White to move.', 'halfmove clock 99 is still playable');
  await seq('a1', 'b1');
  v = await view();
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Fifty-move rule.' && v.status === 'Draw by the 50-move rule.' && v.scores.pvp.d === 1, '100th half-move without pawn move or capture is a draw (Fifty-move rule.)');
  await craft(mk('4k3/8/8/8/8/8/4P3/4K3 w - - 99 60'), zero());
  await seq('e2', 'e4');
  v = await view();
  ok(!v.overlay && v.status === 'Black to move.' && v.state.fen.split(' ')[4] === '0', 'a pawn move resets the 50-move counter to 0');

  // insufficient material
  const insuf = async (fen) => { await craft(mk(fen), zero()); return view(); };
  v = await insuf('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  ok(v.overlay && v.kicker === 'Draw' && v.title === 'Insufficient material.' && v.status === 'Draw by insufficient material.', 'K vs K is an automatic draw');
  v = await insuf('4k3/8/8/8/8/8/8/4KB2 w - - 0 1');
  ok(v.overlay && v.title === 'Insufficient material.', 'K+B vs K is an automatic draw');
  v = await insuf('4k3/8/8/8/8/8/8/4KN2 w - - 0 1');
  ok(v.overlay && v.title === 'Insufficient material.', 'K+N vs K is an automatic draw');
  v = await insuf('4k3/8/5b2/8/8/8/8/2B1K3 w - - 0 1');
  ok(v.overlay && v.title === 'Insufficient material.', 'K+B vs K+B with same-colour bishops is a draw');
  v = await insuf('2b1k3/5b2/8/8/8/8/8/2B1K3 w - - 0 1');
  ok(!v.overlay && v.status === 'White to move.', 'bishops on both colours are not an automatic draw');
  v = await insuf('4k3/8/8/8/8/8/8/1N2KB2 w - - 0 1');
  ok(!v.overlay && v.status === 'White to move.', 'K+N+B vs K is not treated as insufficient material');
  v = await insuf('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1');
  ok(!v.overlay && v.status === 'White to move.', 'K+N+N vs K is not treated as insufficient material');

  /* ---------- 9. computer opponent ---------- */
  // Hard and Medium take a free queen
  for (const lv of ['hard', 'medium']) {
    await craft(mk('4k3/8/5n2/3Q4/8/8/P7/4K3 b - - 0 1', { mode: 'cpu', level: lv }), zero());
    await waitHuman();
    v = await view();
    ok(at(v, 'd5') === 'bN' && at(v, 'd5') !== 'wQ' && v.pieces === 4 && v.movesLast === 'Nxd5', `${lv}: takes the free queen with Nxd5`);
    ok(v.status === 'Your move.' && v.undo === true && v.moves.length === 1, `${lv}: turn returns to the human after the reply`);
  }
  // Hard and Medium decline a poisoned pawn (Nxe4?? dxe4 loses the knight)
  for (const lv of ['hard', 'medium']) {
    await craft(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 b - - 0 1', { mode: 'cpu', level: lv }), zero());
    await waitHuman();
    v = await view();
    ok(at(v, 'f6') === 'bN' && at(v, 'e4') === 'wP' && v.moves.length === 1, `${lv}: declines Nxe4 (pawn e4 is defended by d3) and keeps the knight on f6`);
  }
  // mate in 1 for the computer
  for (const lv of ['hard', 'medium']) {
    await craft(mk('4r1k1/8/8/8/8/8/5PPP/6K1 b - - 0 1', { mode: 'cpu', level: lv }), zero());
    await waitHuman();
    v = await view();
    ok(v.overlay && v.kicker === 'Computer wins' && v.title === 'Checkmate.' && v.text === 'The computer checkmated you. Undo to try another line.', `${lv}: finds Re1# and shows the Computer wins overlay`);
    ok(v.status === 'Checkmate. The computer wins.' && v.movesLast === 'Re1#' && v.hud.join('|') === '0|0|1' && v.actions.join('|') === 'Play again', `${lv}: loss counted, SAN Re1#, only Play again is offered (no human move to undo)`);
    if (lv === 'hard') {
      await shot('lose');
      await page.click(`${ROOT} .result .btn--primary`);
      v = await view();
      ok(!v.overlay && v.pieces === 32 && v.status === 'Your move.' && v.hud.join('|') === '0|0|1', 'Play again after a computer win starts a fresh game and keeps the loss');
    }
  }
  // Easy is deterministic for the same position (seeded) and legal
  await craft(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 b - - 0 1', { mode: 'cpu', level: 'easy' }), zero());
  await waitHuman();
  let e1 = await view();
  await craft(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 b - - 0 1', { mode: 'cpu', level: 'easy' }), zero());
  await waitHuman();
  let e2 = await view();
  ok(e1.pieces === 6 && placement(e1) === placement(e2) && e1.movesLast === e2.movesLast && e1.moves.length === 1, `Easy reply is seeded/deterministic for the same position (${e1.movesLast})`);

  // human blunders into mate, computer mates, Undo takes back the human move and the loss
  await craft(mk('4r1k1/8/8/8/8/8/P4PPP/6K1 w - - 0 1', { mode: 'cpu', level: 'medium' }), zero());
  v = await view();
  ok(v.status === 'Your move.' && v.undo === true && v.overlay === false, 'crafted White-to-move position waits for the human');
  await seq('a2', 'a3');
  await waitHuman();
  v = await view();
  ok(v.overlay && v.kicker === 'Computer wins' && v.moves.join('|') === '1. a3 Re1#' && v.hud.join('|') === '0|0|1', 'after 1. a3 the computer answers Re1# and the loss is recorded');
  ok(v.actions.join('|') === 'Play again|Undo last move', 'overlay offers Undo last move when a human move exists');
  await page.click(`${ROOT} .result .btn--secondary`);
  v = await view();
  ok(!v.overlay && at(v, 'a2') === 'wP' && at(v, 'a3') === '-' && at(v, 'e8') === 'bR' && v.status === 'Your move.' && v.hud.join('|') === '0|0|0' && v.scores.cpu.l === 0, 'Undo after the loss takes back 1. a3 and Re1#, and removes the loss from the record');

  // human move + computer reply, then Undo takes back both
  const MID = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/8/3B1N2/PPP2PPP/RN1Q1RK1 w kq - 4 5';
  await craft(mk(MID, { mode: 'cpu', level: 'medium' }), zero());
  await seq('c2', 'c3');
  await waitHuman();
  v = await view();
  ok(v.moves.length === 1 && v.moves[0].indexOf('5. c3 ') === 0 && v.undo === false && v.status === 'Your move.', `Medium replies to 5. c3 (${v.moves[0]})`);
  const afterReply = placement(v);
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(placement(v) === P('r1bqk2r/pppp1ppp/2n2n2/2b1p3/8/3B1N2/PPP2PPP/RN1Q1RK1') && afterReply !== placement(v) && v.moves.length === 0 && v.undo === true && v.status === 'Your move.', 'Undo in vs Computer reverts the human move and the computer reply together');

  // check status in vs Computer
  await craft(mk('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1', { mode: 'cpu', level: 'medium' }), zero());
  v = await view();
  ok(v.status === 'Check. Your move.' && v.checks.join(',') === String(sq('e1')), 'vs Computer: status reads "Check. Your move." while the king is attacked');

  /* ---------- 10. live timing: thinking state, locked board, Hard budget, stale timer ---------- */
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await craft(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 w - - 0 1', { mode: 'cpu', level: 'medium' }), zero());
  await seq('a2', 'a3');
  v = await view();
  ok(v.status === 'Computer is thinking\u2026' && v.own === 0, 'immediately after the human move the status reads "Computer is thinking…" and the board is locked');
  await page.click(sel('e4'), { force: true });
  await page.waitForTimeout(30);
  v = await view();
  ok(v.sel.length === 0, 'clicks on the board are ignored while the computer is thinking');
  await waitHuman();
  v = await view();
  ok(v.status === 'Your move.' && v.moves.length === 1 && v.undo === false, 'computer replies after the thinking state and hands the turn back');

  // Hard search time in a middlegame position (AI moves as Black on load)
  await craftNow(mk(MID.replace(' w ', ' b '), { mode: 'cpu', level: 'hard' }), zero());
  v = await view();
  ok(v.status === 'Computer is thinking\u2026', 'Hard starts thinking on load when it is Black\'s turn');
  const t0 = Date.now();
  await waitHuman();
  const dt = Date.now() - t0;
  v = await view();
  ok(dt < 2600 && v.status === 'Your move.' && v.moves.length === 1, `Hard replies in ${dt} ms (250 ms paint delay + <= 900 ms search budget)`);
  ok(v.pieces === 29 && v.movesLast.length >= 2, `Hard played a legal move (${v.movesLast})`);

  // switching mode while the computer is thinking cancels the pending reply
  await craftNow(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 b - - 0 1', { mode: 'cpu', level: 'hard' }), zero());
  v = await view();
  ok(v.status === 'Computer is thinking\u2026', 'position with Black to move starts the computer');
  await page.click(`${ROOT} [data-mode="pvp"]`);
  await page.waitForTimeout(650);
  v = await view();
  ok(v.pieces === 32 && v.status === 'White to move.' && v.moves.length === 0 && placement(v) === P('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), 'switching to 2 Players while thinking cancels the reply and resets the board');
  await page.emulateMedia({ reducedMotion: 'reduce' });

  /* ---------- 11. settings, persistence, dark mode, mobile ---------- */
  await page.click(`${ROOT} [data-mode="cpu"]`);
  v = await view();
  ok(v.labels.join('|') === 'Wins|Draws|Losses' && !v.levelDisabled && v.status === 'Your move.' && v.pieces === 32, 'back to vs Computer: labels and levels restored, fresh board');
  await page.click(`${ROOT} [data-level="hard"]`);
  v = await view();
  ok(v.level.join('|') === 'false|false|true' && v.pieces === 32 && v.undo === true, 'choosing Hard starts a new game at that level');
  await page.click(`${ROOT} [data-mode="pvp"]`);
  v = await view();
  ok(v.labels.join('|') === 'White wins|Draws|Black wins' && v.levelDisabled && v.level.join('|') === 'false|false|true', 'switching to 2 Players keeps the Hard setting disabled and starts fresh');
  await page.click(`${ROOT} [data-mode="cpu"]`);

  // persistence: play a move, let Hard reply, flip, reload
  await craft(mk('4k3/p7/5n2/8/4P3/3P4/P7/4K3 w - - 0 1', { mode: 'cpu', level: 'hard' }), zero());
  await seq('a2', 'a3');
  await waitHuman();
  v = await view();
  const savedPlacement = placement(v), savedMoves = v.moves.join('|');
  await page.click(`${ROOT} [data-flip]`);
  await reload();
  v = await view();
  ok(placement(v) === savedPlacement && v.moves.join('|') === savedMoves && v.moves.length === 1, 'reload restores the position and move list');
  ok(v.mode.join('|') === 'true|false' && v.level.join('|') === 'false|false|true' && v.flip === 'true' && v.cells[sq('a1')].order === '7', 'reload restores mode, difficulty and flipped board');
  ok(v.undo === false && v.status === 'Your move.' && !v.overlay, 'reload keeps Undo available for the saved move');
  await page.click(`${ROOT} [data-undo]`);
  v = await view();
  ok(v.moves.length === 0 && at(v, 'a2') === 'wP' && v.undo === true && v.status === 'Your move.', 'Undo still works after reload');
  await page.click(`${ROOT} [data-flip]`);
  await page.waitForTimeout(30);

  // dark mode + selected bishop with a capture ring (mid-game)
  await craft(mk(MID, { mode: 'cpu', level: 'medium' }), { cpu: { w: 3, d: 2, l: 1 }, pvp: { w: 1, d: 0, l: 1 } });
  v = await view();
  ok(v.hud.join('|') === '3|2|1' && v.scores.cpu.d === 2, 'saved record is shown in the HUD after reload');
  await tapp('d3');
  v = await view();
  ok(v.sel.join(',') === String(sq('d3')) && v.caps.join(',') === String(sq('h7')) && ['c4', 'b5', 'a6', 'e4', 'f5', 'g6'].every((n) => v.dests.includes(sq(n))), 'bishop d3 shows six dots and a capture ring on h7');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(160);
  ok(await page.evaluate(() => document.documentElement.classList.contains('dark')), 'dark theme active via toggle');
  await shot('dark');
  await page.click('[data-theme-toggle]');
  await page.waitForTimeout(120);

  // mobile 390x844
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(160);
  f = await fold();
  ok(f.sw <= f.iw, `390x844: no horizontal overflow (${f.sw} <= ${f.iw})`);
  ok(f.bottom <= 844, `390x844: game fits in the first screen (bottom ${f.bottom})`);
  ok(f.cw >= 40 && Math.abs(f.cw - f.ch) <= 1 && Math.abs(f.bw - f.bh) < 3, `mobile squares are ${f.cw}x${f.ch}px targets in a ${f.bw}x${f.bh} board`);
  await shot('mobile');
  // tap a piece and its destination on the touch-sized viewport
  await tapp('d3');
  v = await view();
  ok(v.sel.join(',') === String(sq('d3')) && v.caps.join(',') === String(sq('h7')), 'tapping a bishop on mobile selects it with the same markers');
  await tapp('c4');
  await waitHuman();
  v = await view();
  ok(at(v, 'c4') === 'wB' && at(v, 'd3') === '-' && v.moves.length === 1 && v.moves[0].indexOf('5. Bc4 ') === 0 && v.status === 'Your move.', `mobile tap moves the bishop and the computer replies (${v.moves[0]})`);
  f = await fold();
  ok(f.bottom <= 844 && f.sw <= f.iw, `mobile game still fits after moves (bottom ${f.bottom})`);

  // mobile promotion dialog stays inside the board
  await craft(mk('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'), zero());
  await seq('a7', 'a8');
  v = await view();
  ok(v.promo && v.promoFocus === '5', 'promotion dialog opens on mobile with Queen focused');
  const fits = await page.evaluate((root) => {
    const b = document.querySelector(root + ' .ch-board').getBoundingClientRect();
    const d = document.querySelector(root + ' .ch-promo__box').getBoundingClientRect();
    return d.left >= b.left && d.right <= b.right && d.top >= b.top && d.bottom <= b.bottom;
  }, ROOT);
  ok(fits, 'promotion dialog sits fully inside the board frame on mobile');
  await shot('promo');
  await page.keyboard.press('Enter');
  v = await view();
  ok(!v.promo && at(v, 'a8') === 'wQ' && v.movesLast === 'a8=Q+', 'Enter promotes to queen on mobile');

  // mobile result overlay stays inside the board
  await craft(mk(SCHOLAR, { mode: 'cpu', level: 'medium' }), zero());
  await seq('h5', 'f7');
  v = await view();
  ok(v.overlay && v.kicker === 'You win', 'win overlay appears on mobile');
  const ofit = await page.evaluate((root) => {
    const b = document.querySelector(root + ' .ch-boardwrap').getBoundingClientRect();
    const p = document.querySelector(root + ' .result__panel').getBoundingClientRect();
    return p.left >= b.left - 1 && p.right <= b.right + 1 && p.top >= 0 && p.bottom <= window.innerHeight;
  }, ROOT);
  ok(ofit, 'result panel stays on screen within the board frame width on mobile');
  await shot('mobile-result');
  await page.click(`${ROOT} .result .btn--primary`);
  v = await view();
  ok(!v.overlay && v.pieces === 32 && v.status === 'Your move.', 'Play again closes the mobile overlay');

  // corrupt save falls back to a fresh game
  await page.evaluate((key) => localStorage.setItem(key + 'state', JSON.stringify({ fen: 'not a fen', hist: [], mode: 'cpu', level: 'medium' })), KEY);
  await reload();
  v = await view();
  ok(v.pieces === 32 && v.status === 'Your move.' && v.overlay === false, 'a corrupt saved position falls back to a fresh game');
}
