/* Checkers (English draughts) · 1UP board game. Talks only to window.UP + its own root.
   Rules implemented:
   - 8x8 board, shaded squares only; Red (bottom, rows 5-7) moves first; Black (top, rows 0-2) second.
   - A man steps one square diagonally forward. Kings step one square diagonally in any direction.
   - Captures are compulsory. A man or king jumps an adjacent enemy to the empty square beyond.
     House rule (per the 1UP brief): men may jump forwards OR backwards; steps stay forward-only.
   - Multi-jumps must be continued with the same piece (direction may change). A man that lands on
     the far row by a jump is crowned and the turn ends there at once - no further jumps that turn.
   - No majority-capture rule: any offered capture may be chosen.
   - Win: opponent has no pieces or no legal move. Draws: threefold repetition (same position and
     side to move) or 40 moves each (80 half-moves) with no capture and no man moving.
   - vs Computer: human is Red. Easy = random / occasional blunder (55% random, 45% one-ply
     greedy); Medium = alpha-beta 3 plies; Hard = alpha-beta 6 plies with piece / king /
     advancement / back-row / centre weights.
   Sources: https://en.wikipedia.org/wiki/English_draughts
            https://www.pagat.com/checkers/ (English draughts; WCDF 40-move & threefold draws)
            https://boardgammon.com/checkers/rules/ (crowning ends the move mid-jump) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="checkers"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('checkers');
  var DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var AI_WAIT = 360, END_WAIT = 400, MATE = 90000;
  var CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.2 7.1 7.6 11 12 4.3 16.4 11l4.4-3.9-1.7 10.4H4.9L3.2 7.1Zm1.6 12.4h14.4v1.7H4.8v-1.7Z" fill="currentColor"/></svg>';
  var DARK = [];

  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    board: $('[data-board]'), grid: $('[data-grid]'), overlay: $('[data-overlay]'),
    status: $('[data-status]'), undo: $('[data-undo]'), fresh: $('[data-new]'),
    w: $('[data-w]'), d: $('[data-d]'), l: $('[data-l]'), labW: $('[data-lab-w]'), labL: $('[data-lab-l]'),
    modes: $all('[data-mode]'), levels: $all('[data-level]'), levelsWrap: $('[data-levels]')
  };
  var btns = new Array(64);
  var i, r, c;
  for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) if ((r + c) % 2 === 1) DARK.push(r * 8 + c);
  DARK.forEach(function (sq) { btns[sq] = el.grid.querySelector('[data-sq="' + sq + '"]'); });

  /* ---------- pure rules ---------- */
  function id(r, c) { return r * 8 + c; }
  function inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function sideOf(v) { return v > 0 ? 1 : v < 0 ? 2 : 0; }
  function sqName(sq) { return 'abcdefgh'.charAt(sq & 7) + (8 - (sq >> 3)); }
  function startBoard() {
    var b = new Array(64).fill(0), rr, cc;
    for (rr = 0; rr < 8; rr++) for (cc = 0; cc < 8; cc++) {
      if ((rr + cc) % 2 !== 1) continue;
      if (rr < 3) b[id(rr, cc)] = -1;
      else if (rr > 4) b[id(rr, cc)] = 1;
    }
    return b;
  }
  // Legal jumps from square (r,c): { r, c, cr, cc, crown }. Men and kings use all four diagonals.
  function jumpsFrom(b, r, c) {
    var v = b[id(r, c)], out = [], k, dr, dc, mr, mc, lr, lc, mv;
    if (!v) return out;
    var red = v > 0, man = v === 1 || v === -1;
    for (k = 0; k < 4; k++) {
      dr = DIRS[k][0]; dc = DIRS[k][1];
      mr = r + dr; mc = c + dc; lr = r + 2 * dr; lc = c + 2 * dc;
      if (!inB(lr, lc)) continue;
      mv = b[id(mr, mc)];
      if (!mv || (mv > 0) === red) continue;
      if (b[id(lr, lc)] !== 0) continue;
      out.push({ r: lr, c: lc, cr: mr, cc: mc, crown: man && lr === (red ? 0 : 7) });
    }
    return out;
  }
  // Plain steps from (r,c): { r, c, crown }.
  function stepsFrom(b, r, c) {
    var v = b[id(r, c)], out = [], k, dr, dc, nr, nc, crownRow;
    if (!v) return out;
    var red = v > 0, king = v === 2 || v === -2;
    crownRow = red ? 0 : 7;
    for (k = 0; k < 4; k++) {
      dr = DIRS[k][0]; dc = DIRS[k][1];
      if (!king && dr !== (red ? -1 : 1)) continue;
      nr = r + dr; nc = c + dc;
      if (!inB(nr, nc) || b[id(nr, nc)] !== 0) continue;
      out.push({ r: nr, c: nc, crown: !king && nr === crownRow });
    }
    return out;
  }
  function collectJumps(b, r, c, v, path, cap, out, from) {
    var js = jumpsFrom(b, r, c), k, j, f, o, t, nv, jv;
    for (k = 0; k < js.length; k++) {
      j = js[k]; f = id(r, c); o = id(j.cr, j.cc); t = id(j.r, j.c);
      nv = j.crown ? (v > 0 ? 2 : -2) : v;
      jv = b[o];
      b[f] = 0; b[o] = 0; b[t] = nv;
      path.push(t); cap.push(o);
      if (j.crown || !jumpsFrom(b, j.r, j.c).length) out.push({ from: from, to: t, path: path.slice(), cap: cap.slice(), crown: j.crown });
      else collectJumps(b, j.r, j.c, nv, path, cap, out, from);
      path.pop(); cap.pop();
      b[t] = 0; b[o] = jv; b[f] = v;
    }
  }
  // All completed turns for `side`: every maximal jump sequence if any jump exists, else every step.
  function genMoves(b, side) {
    var caps = [], quiets = [], s, v, rr, cc, qs, q, k;
    for (s = 0; s < 32; s++) {
      v = b[DARK[s]];
      if (!v || sideOf(v) !== side) continue;
      rr = DARK[s] >> 3; cc = DARK[s] & 7;
      collectJumps(b, rr, cc, v, [], [], caps, DARK[s]);
      qs = stepsFrom(b, rr, cc);
      for (k = 0; k < qs.length; k++) {
        q = qs[k];
        quiets.push({ from: DARK[s], to: id(q.r, q.c), path: [id(q.r, q.c)], cap: [], crown: q.crown });
      }
    }
    return caps.length ? caps : quiets;
  }
  function applyMove(b, m) {
    var nb = b.slice(), k, v;
    for (k = 0; k < m.cap.length; k++) nb[m.cap[k]] = 0;
    v = nb[m.from];
    nb[m.from] = 0;
    nb[m.to] = m.crown ? (v > 0 ? 2 : -2) : v;
    return nb;
  }
  function countPieces(b, side) {
    var n = 0;
    for (var s = 0; s < 32; s++) if (sideOf(b[DARK[s]]) === side) n++;
    return n;
  }

  /* ---------- computer opponent ---------- */
  function hashBoard(b) {
    var h = 2166136261, s;
    for (s = 0; s < 32; s++) h = Math.imul(h ^ (b[DARK[s]] + 3), 16777619);
    return h >>> 0;
  }
  // Positive = good for `side` to move. Material, advancement, back-row defence, centre, kings.
  function evaluate(b, side) {
    var sum = 0, s, v, mine, val, rr, cc;
    for (s = 0; s < 32; s++) {
      v = b[DARK[s]];
      if (!v) continue;
      mine = sideOf(v) === side;
      rr = DARK[s] >> 3; cc = DARK[s] & 7;
      if (v === 2 || v === -2) val = 172;
      else {
        val = 100;
        if (v > 0) val += (6 - rr) * 4 + (rr === 7 ? 10 : 0);
        else val += (rr - 1) * 4 + (rr === 0 ? 10 : 0);
        if (cc >= 2 && cc <= 5) val += 3;
      }
      sum += mine ? val : -val;
    }
    return sum;
  }
  function orderMoves(ms) {
    return ms.slice().sort(function (a, b) {
      return (b.cap.length - a.cap.length) || ((b.crown ? 1 : 0) - (a.crown ? 1 : 0));
    });
  }
  function search(b, side, depth, alpha, beta, ply) {
    var ms = genMoves(b, side), k, sc, best, nb;
    if (!ms.length) return -MATE + ply;
    if (depth <= 0) return evaluate(b, side);
    if (ms.length > 1) ms = orderMoves(ms);
    best = -Infinity;
    for (k = 0; k < ms.length; k++) {
      nb = applyMove(b, ms[k]);
      sc = -search(nb, 3 - side, depth - 1, -beta, -alpha, ply + 1);
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }
  function bestOf(b, side, ms, depth) {
    var k, sc, best = -Infinity, pick = ms[0], nb;
    if (ms.length > 1) ms = orderMoves(ms);
    for (k = 0; k < ms.length; k++) {
      nb = applyMove(b, ms[k]);
      sc = -search(nb, 3 - side, depth - 1, -Infinity, Infinity, 1);
      if (sc > best) { best = sc; pick = ms[k]; }
    }
    return pick;
  }
  function aiPick(b, side, level, moveNo) {
    var ms = genMoves(b, side), h, nb;
    if (!ms.length) return null;
    if (ms.length === 1) return ms[0];
    if (level === 'easy') {
      h = (hashBoard(b) ^ Math.imul(moveNo + 1, 2654435761) ^ Math.imul(side, 40503)) >>> 0;
      h = (h ^ (h >>> 15)) >>> 0;
      if (h % 100 < 45) return bestOf(b, side, ms, 1);
      return ms[(h >>> 7) % ms.length];
    }
    if (level === 'medium') return bestOf(b, side, ms, 3);
    return bestOf(b, side, ms, 6);
  }

  /* ---------- state ---------- */
  var mode = 'cpu', level = 'medium';
  var scores = { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } };

  function levelLabel() { return level.charAt(0).toUpperCase() + level.slice(1); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      cur = {};
      cur[level] = { w: s.w, d: s.d, l: s.l };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, d: s.d, l: s.l });
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l }); }
  function hudRecord() {
    if (mode !== 'cpu') return scores.pvp;
    ensureLb();
    return UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
  }
  function lbResultFor(outcome) {
    if (mode !== 'cpu') return { excluded: true, outcome: 'neutral' };
    ensureLb();
    var rec = UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
    return {
      metric: { label: 'Wins', value: rec.w, display: String(rec.w), hi: true },
      variant: 'vs Computer \u00B7 ' + levelLabel(),
      details: [['Record', rec.w + 'W \u00B7 ' + rec.d + 'D \u00B7 ' + rec.l + 'L'], ['Last result', outcome === 'win' ? 'Win' : outcome === 'loss' ? 'Loss' : 'Draw']],
      outcome: outcome,
      excluded: false,
    };
  }
  var board = startBoard();
  var turn = 1, quiet = 0, reps = {}, hist = [], over = false, winner = 0, reason = '', recorded = false, moveNo = 0;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var cont = null, tx = null, tc = false;
  var sel = -1, destMap = {}, victimMap = {}, liveMap = {};
  var last = -1, tabSq = id(5, 0);
  var lock = false, pending = 0, gen = 0, resultToken = 0, resultShown = false;

  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(t) { el.status.textContent = t; }
  function cloneReps(o) { var n = {}, k; for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) n[k] = o[k]; return n; }
  function posKey() { return board.join(',') + '|' + turn; }

  function syncControls() {
    el.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    el.levels.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === level));
      b.disabled = mode !== 'cpu';
    });
    el.levelsWrap.classList.toggle('is-off', mode !== 'cpu');
    el.labW.textContent = mode === 'cpu' ? 'Wins' : 'Red wins';
    el.labL.textContent = mode === 'cpu' ? 'Losses' : 'Black wins';
    var sc = hudRecord();
    el.w.textContent = String(sc.w); el.d.textContent = String(sc.d); el.l.textContent = String(sc.l);
  }
  function canUndo() {
    if (mode === 'cpu') { for (var k = 0; k < hist.length; k++) if (hist[k].turn === 1) return true; return false; }
    return hist.length > 0;
  }
  function updateUndo() { UP.undoUi(el.undo, undosLeft, canUndo(), false); }

  function saveScores() { store.set('scores', scores); }
  function save() {
    store.set('state', {
      mode: mode, level: level, board: board.slice(), turn: turn, quiet: quiet, reps: reps, hist: hist,
      over: over, winner: winner, reason: reason, recorded: recorded, cont: cont,
      tx: tx, tc: tc ? 1 : 0, mc: moveNo, undos: undosLeft
    });
  }
  function pushSnap() {
    hist.push({ board: board.slice(), turn: turn, quiet: quiet, reps: cloneReps(reps) });
    if (hist.length > 36) hist.shift();
  }
  function turnStatus() {
    if (over) return endStatus();
    var ms = genMoves(board, turn), cap = ms.length > 0 && ms[0].cap.length > 0;
    if (mode === 'cpu' && turn === 2) return 'Computer thinking\u2026';
    if (mode === 'cpu') return cap ? 'Your turn. A capture is available.' : 'Your turn. Move a red piece.';
    var who = turn === 1 ? 'Red' : 'Black';
    return cap ? who + ' must capture.' : who + ' to play.';
  }
  function endStatus() {
    if (!winner) return reason === 'repetition' ? 'Draw by threefold repetition.' : 'Draw: 40 moves each without a capture or man move.';
    var w = winner === 1 ? 'Red' : 'Black', l = winner === 1 ? 'black' : 'red';
    return w + ' wins. ' + (reason === 'blocked' ? (l[0].toUpperCase() + l.slice(1)) + ' has no legal move.' : 'Every ' + l + ' piece has been captured.');
  }

  /* ---------- rendering ---------- */
  function computeMarks() {
    destMap = {}; victimMap = {}; liveMap = {};
    var myTurn = !over && !lock && !(mode === 'cpu' && turn !== 1);
    var ms = myTurn || !over ? genMoves(board, turn) : [];
    var anyCap = ms.length > 0 && ms[0].cap.length > 0, k, js, qs, s;
    if (cont) {
      js = jumpsFrom(board, cont.r, cont.c);
      for (k = 0; k < js.length; k++) destMap[id(js[k].r, js[k].c)] = id(js[k].cr, js[k].cc);
      liveMap[id(cont.r, cont.c)] = true;
    } else if (myTurn && sel >= 0 && board[sel]) {
      s = sel >> 3; var c0 = sel & 7;
      if (anyCap) {
        js = jumpsFrom(board, s, c0);
        for (k = 0; k < js.length; k++) destMap[id(js[k].r, js[k].c)] = id(js[k].cr, js[k].cc);
      } else {
        qs = stepsFrom(board, s, c0);
        for (k = 0; k < qs.length; k++) destMap[id(qs[k].r, qs[k].c)] = -1;
      }
    }
    if (myTurn && !cont) {
      for (k = 0; k < 32; k++) {
        s = DARK[k];
        if (sideOf(board[s]) !== turn) continue;
        if (anyCap ? jumpsFrom(board, s >> 3, s & 7).length : stepsFrom(board, s >> 3, s & 7).length) liveMap[s] = true;
      }
    }
    for (k in destMap) if (destMap[k] >= 0) victimMap[destMap[k]] = true;
  }
  function paintSq(sq, anim) {
    var b = btns[sq], v = board[sq], rr = sq >> 3, cc = sq & 7, label = sqName(sq), disc, extra = '';
    b.className = 'chk-sq' + (sel === sq ? ' is-sel' : '') + (destMap[sq] !== undefined ? ' is-dest' : '') +
      (last === sq ? ' is-last' : '') + (victimMap[sq] ? ' is-victim' : '') + (liveMap[sq] ? ' is-live' : '');
    b.replaceChildren();
    if (v) {
      disc = document.createElement('span');
      disc.className = 'chk-disc ' + (v > 0 ? 'chk-disc--r' : 'chk-disc--k') + (Math.abs(v) === 2 ? ' chk-disc--king' : '');
      if (Math.abs(v) === 2) disc.innerHTML = CROWN;
      if (sq === anim) disc.classList.add('is-snap');
      b.appendChild(disc);
      label += ': ' + (v > 0 ? 'Red ' : 'Black ') + (Math.abs(v) === 2 ? 'king' : 'man');
      if (Math.abs(v) === 2) extra += ' (crowned)';
    } else label += ': empty';
    if (sel === sq) label += ', selected';
    if (destMap[sq] !== undefined) label += ', legal move';
    if (victimMap[sq]) label += ', will be captured';
    b.setAttribute('aria-label', label + extra);
    b.setAttribute('aria-pressed', String(sel === sq));
    b.tabIndex = sq === tabSq ? 0 : -1;
  }
  function render(anim) {
    if (destMap === null) return;
    computeMarks();
    for (var k = 0; k < 32; k++) paintSq(DARK[k], anim);
    syncControls();
    updateUndo();
    root.setAttribute('data-turn', String(turn));
  }

  /* ---------- result overlay ---------- */
  function clearResult() {
    resultToken++;
    resultShown = false;
    el.overlay.replaceChildren();
  }
  function showResult() {
    if (resultShown || !over) return;
    resultShown = true;
    var tok = ++resultToken, sc = hudRecord(), kicker, title, text, side = winner === 1 ? 'Red' : 'Black';
    if (!winner) {
      kicker = 'Draw';
      if (reason === 'repetition') { title = 'Threefold repetition.'; text = 'The same position came up three times with the same player to move.'; }
      else { title = 'Forty moves, no progress.'; text = '40 moves each passed with no capture and no man moving forward.'; }
    } else if (reason === 'blocked') {
      text = (winner === 1 ? 'Black' : 'Red') + ' has no legal move left.';
      title = mode === 'cpu' ? (winner === 1 ? 'Black is stuck.' : 'Red is stuck.') : side + ' wins.';
      kicker = mode === 'cpu' ? (winner === 1 ? 'You win' : 'Computer wins') : side + ' wins';
    } else {
      text = 'Every ' + (winner === 1 ? 'black' : 'red') + ' piece has been captured.';
      title = mode === 'cpu' ? (winner === 1 ? 'Board cleared.' : 'Red is beaten.') : side + ' wins.';
      kicker = mode === 'cpu' ? (winner === 1 ? 'You win' : 'Computer wins') : side + ' wins';
    }
    var lbResult = lbResultFor(!winner ? 'draw' : winner === 1 ? 'win' : 'loss');
    UP.result({
      mount: el.overlay, kicker: kicker, title: title, text: text, result: lbResult,
      stats: [[el.labW.textContent, String(sc.w)], ['Draws', String(sc.d)], [el.labL.textContent, String(sc.l)]],
      actions: [{ id: 'again', label: 'New game', kind: 'primary' }, { id: 'view', label: 'View board', kind: 'secondary' }]
    }).then(function (aid) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      resultShown = false;
      if (aid === 'again') { newGame(true); return; }
      focusActive();
    });
  }

  /* ---------- game flow ---------- */
  function finish(w, why, anim) {
    over = true; winner = w; reason = why; lock = true;
    cont = null; sel = -1; tx = null; tc = false;
    if (!recorded) {
      recorded = true;
      if (mode === 'cpu') ensureLb();
      var sc = scores[mode];
      if (!w) sc.d++;
      else if (w === 1) sc.w++;
      else sc.l++;
      saveScores();
      if (mode === 'cpu') { UP.lbLocal.add(store, 'lb', level, !w ? 'draw' : w === 1 ? 'win' : 'loss'); syncLbSrc(); }
    }
    save();
    render(anim);
    setStatus(endStatus());
    UP.sfx(!w ? 'move' : mode === 'cpu' && w === 2 ? 'lose' : 'win');
    resultShown = false;
    var g = gen, t = pause(END_WAIT);
    if (t === 0) { showResult(); return; }
    pending = setTimeout(function () { if (g !== gen) return; pending = 0; showResult(); }, t);
  }
  function completeTurn(mover, anim) {
    var snap = hist.length ? hist[hist.length - 1] : null, orig = 0, nxt, ms, key;
    if (snap && tx !== null) orig = snap.board[tx];
    var manMoved = orig === 0 ? true : (orig === 1 || orig === -1);
    quiet = (manMoved || tc) ? 0 : quiet + 1;
    nxt = 3 - mover;
    turn = nxt; cont = null; sel = -1; tx = null; tc = false; moveNo++;
    ms = genMoves(board, turn);
    if (!ms.length) { finish(mover, countPieces(board, turn) ? 'blocked' : 'pieces', anim); return; }
    key = posKey();
    reps[key] = (reps[key] || 0) + 1;
    if (reps[key] >= 3) { finish(0, 'repetition', anim); return; }
    if (quiet >= 80) { finish(0, 'forty', anim); return; }
    save();
    render(anim);
    setStatus(turnStatus());
    if (mode === 'cpu' && turn === 2) scheduleAI();
  }
  function stepQuiet(r, c) {
    var from = sel, v = board[from], to = id(r, c);
    pushSnap();
    tx = from; tc = false;
    board[from] = 0;
    board[to] = Math.abs(v) === 1 && r === (v > 0 ? 0 : 7) ? (v > 0 ? 2 : -2) : v;
    sel = -1; last = to;
    el.status.textContent = '';
    UP.sfx('move');
    completeTurn(turn, to);
  }
  function stepJump(r, c) {
    var to = id(r, c), victim = destMap[to], from = sel, v = board[from], crown, more;
    if (victim === undefined || victim < 0 || !(from >= 0)) return;
    if (tx === null) { pushSnap(); tx = from; }
    tc = true;
    board[from] = 0; board[victim] = 0;
    crown = Math.abs(v) === 1 && r === (v > 0 ? 0 : 7);
    board[to] = crown ? (v > 0 ? 2 : -2) : v;
    last = to;
    more = !crown && jumpsFrom(board, r, c).length > 0;
    UP.sfx('ok');
    if (more) {
      cont = { r: r, c: c, fr: tx >> 3, fc: tx & 7 };
      sel = to;
      save();
      render(to);
      setStatus('Keep jumping. The same piece must capture again.');
      return;
    }
    cont = null; sel = -1;
    completeTurn(turn, to);
  }
  function pick(sq) {
    if (over || lock) return;
    if (mode === 'cpu' && turn !== 1) return;
    var r = sq >> 3, c = sq & 7, v = board[sq], ms;
    if (cont) {
      if (destMap[sq] !== undefined) stepJump(r, c);
      return;
    }
    if (sel === sq) { sel = -1; UP.sfx('tap'); render(-1); setStatus(turnStatus()); return; }
    if (v && sideOf(v) === turn) {
      if (liveMap[sq]) {
        sel = sq; UP.sfx('tap'); render(-1);
        var cap = false;
        for (var k in destMap) if (destMap[k] >= 0) cap = true;
        setStatus(cap ? 'Capture selected. Choose a highlighted landing square.' : 'Piece selected. Choose a highlighted square.');
      } else {
        ms = genMoves(board, turn);
        if (ms.length && ms[0].cap.length) {
          setStatus('Captures are compulsory. Choose a piece that can jump.');
          UP.sfx('bad');
        }
      }
      return;
    }
    if (sel >= 0 && destMap[sq] !== undefined) {
      if (destMap[sq] >= 0) stepJump(r, c); else stepQuiet(r, c);
      return;
    }
    if (sel >= 0) { sel = -1; render(-1); setStatus(turnStatus()); }
  }
  function scheduleAI() {
    if (over || mode !== 'cpu' || turn !== 2) return;
    var wait = pause(AI_WAIT), g = gen;
    if (wait === 0) { lock = false; aiTurn(); return; }
    lock = true;
    render(-1);
    setStatus('Computer thinking\u2026');
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0; lock = false;
      aiTurn();
    }, wait);
  }
  function aiTurn() {
    if (over || mode !== 'cpu' || turn !== 2) return;
    var mv = aiPick(board, 2, level, moveNo);
    if (!mv) { finish(1, countPieces(board, 2) ? 'blocked' : 'pieces', -1); return; }
    pushSnap();
    tx = mv.from; tc = mv.cap.length > 0;
    board = applyMove(board, mv);
    last = mv.to; sel = -1; cont = null;
    UP.sfx(tc ? 'ok' : 'move');
    completeTurn(2, mv.to);
  }
  function focusActive() {
    var target = sel >= 0 ? sel : null;
    if (target === null) {
      if (cont) target = id(cont.r, cont.c);
      else {
        for (var k = 0; k < 32; k++) if (liveMap[DARK[k]]) { target = DARK[k]; break; }
      }
    }
    if (target === null) target = 40;
    tabSq = target;
    for (var s = 0; s < 32; s++) btns[DARK[s]].tabIndex = DARK[s] === tabSq ? 0 : -1;
    try { btns[tabSq].focus({ preventScroll: true }); } catch (e) { btns[tabSq].focus(); }
  }
  function restore(snap) {
    board = snap.board.slice();
    turn = snap.turn;
    quiet = snap.quiet || 0;
    reps = cloneReps(snap.reps || {});
    cont = null; sel = -1; tx = null; tc = false; last = -1;
    over = false; winner = 0; reason = ''; recorded = false;
  }
  function undo() {
    if (!canUndo()) return;
    if (undosLeft <= 0) { setStatus('No undos left this game (max 3).'); return; }
    undosLeft--;
    var snap = null, s;
    clearResult();
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    lock = false;
    if (mode === 'cpu') {
      while (hist.length) { s = hist.pop(); if (s.turn === 1) { snap = s; break; } }
    } else snap = hist.pop();
    if (!snap) { updateUndo(); return; }
    if (over && recorded) {
      var sc = scores[mode], k = !winner ? 'd' : winner === 1 ? 'w' : 'l';
      sc[k] = Math.max(0, sc[k] - 1);
      saveScores();
      if (mode === 'cpu') {
        ensureLb();
        var lr = store.get('lb', null), b = lr && lr[level];
        if (b && typeof b === 'object') { b[k] = Math.max(0, (Number(b[k]) || 0) - 1); store.set('lb', lr); }
        syncLbSrc();
      }
    }
    restore(snap);
    save();
    UP.sfx('tap');
    render(-1);
    setStatus(turnStatus());
    focusActive();
  }
  function newGame(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    board = startBoard(); turn = 1; quiet = 0; reps = {}; hist = []; undosLeft = UNDO_MAX;
    over = false; winner = 0; reason = ''; recorded = false; moveNo = 0;
    cont = null; tx = null; tc = false; sel = -1; last = -1; lock = false;
    reps[posKey()] = 1;
    save();
    render(-1);
    setStatus(turnStatus());
    if (focus) { UP.sfx('tap'); focusActive(); }
  }

  /* ---------- persistence ---------- */
  function validBoard(b) {
    if (!Array.isArray(b) || b.length !== 64) return false;
    for (var k = 0; k < 64; k++) {
      var v = b[k];
      if (v !== 0 && v !== 1 && v !== -1 && v !== 2 && v !== -2) return false;
    }
    return true;
  }
  function validSnap(s) {
    return !!s && validBoard(s.board) && (s.turn === 1 || s.turn === 2) && typeof s.quiet === 'number' && s.reps && typeof s.reps === 'object';
  }
  function validState(st) {
    if (!st || (st.mode !== 'cpu' && st.mode !== 'pvp')) return false;
    if (st.level !== 'easy' && st.level !== 'medium' && st.level !== 'hard') return false;
    if (!validBoard(st.board) || (st.turn !== 1 && st.turn !== 2)) return false;
    if (typeof st.quiet !== 'number' || !(st.quiet >= 0)) return false;
    if (!st.reps || typeof st.reps !== 'object' || Array.isArray(st.reps)) return false;
    if (!Array.isArray(st.hist) || !st.hist.every(validSnap)) return false;
    if (st.cont !== null && st.cont !== undefined) {
      var q = st.cont;
      if (!q || typeof q !== 'object' || !(q.r >= 0 && q.r < 8 && q.c >= 0 && q.c < 8)) return false;
    }
    if (st.tx !== null && st.tx !== undefined && !(st.tx >= 0 && st.tx < 64)) return false;
    return true;
  }
  function load() {
    var sc = store.get('scores', null);
    if (sc && typeof sc === 'object') {
      ['cpu', 'pvp'].forEach(function (m) {
        var o = sc[m];
        if (o && typeof o === 'object') ['w', 'd', 'l'].forEach(function (k) { scores[m][k] = Math.max(0, Math.floor(Number(o[k]) || 0)); });
      });
    }
    var st = store.get('state', null);
    if (!validState(st)) { newGame(false); return; }
    mode = st.mode; level = st.level; board = st.board.slice(); turn = st.turn; quiet = Math.floor(st.quiet);
    reps = cloneReps(st.reps); hist = st.hist.slice(-36);
    undosLeft = typeof st.undos === 'number' && st.undos >= 0 && st.undos <= UNDO_MAX ? Math.floor(st.undos) : UNDO_MAX;
    over = !!st.over; winner = st.winner === 1 || st.winner === 2 ? st.winner : 0;
    reason = typeof st.reason === 'string' ? st.reason : '';
    recorded = !!st.recorded; moveNo = Math.max(0, Math.floor(Number(st.mc) || 0));
    tx = st.tx === 0 || (st.tx > 0 && st.tx < 64) ? st.tx : null;
    tc = !!st.tc; last = -1; lock = false; pending = 0;
    cont = st.cont && st.cont !== null && typeof st.cont === 'object' ? st.cont : null;
    sel = cont ? id(cont.r, cont.c) : -1;
    syncControls();
    if (over) { render(-1); setStatus(endStatus()); showResult(); return; }
    if (cont) { render(-1); setStatus('Keep jumping. The same piece must capture again.'); return; }
    if (!genMoves(board, turn).length) {
      render(-1);
      finish(3 - turn, countPieces(board, turn) ? 'blocked' : 'pieces', -1);
      return;
    }
    render(-1);
    if (mode === 'cpu' && turn === 2) { scheduleAI(); return; }
    setStatus(turnStatus());
  }

  /* ---------- events ---------- */
  el.grid.addEventListener('click', function (e) {
    var b = e.target.closest('.chk-sq');
    if (b) pick(Number(b.getAttribute('data-sq')));
  });
  el.grid.addEventListener('focusin', function (e) {
    var b = e.target.closest('.chk-sq');
    if (!b) return;
    var sq = Number(b.getAttribute('data-sq'));
    if (sq === tabSq) return;
    tabSq = sq;
    for (var s = 0; s < 32; s++) btns[DARK[s]].tabIndex = DARK[s] === tabSq ? 0 : -1;
  });
  el.grid.addEventListener('keydown', function (e) {
    var b = e.target.closest('.chk-sq');
    if (!b) return;
    var sq = Number(b.getAttribute('data-sq')), p = DARK.indexOf(sq), n = -1;
    if (e.key === 'ArrowLeft' && p % 4 !== 0) n = DARK[p - 1];
    else if (e.key === 'ArrowRight' && p % 4 !== 3) n = DARK[p + 1];
    else if (e.key === 'ArrowUp' && p >= 4) n = DARK[p - 4];
    else if (e.key === 'ArrowDown' && p < 28) n = DARK[p + 4];
    else if (e.key === 'Home') n = DARK[0];
    else if (e.key === 'End') n = DARK[31];
    if (n >= 0) { e.preventDefault(); tabSq = n; btns[n].focus(); }
  });
  el.modes.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === mode) return;
      mode = m; UP.sfx('tap'); newGame(false);
    });
  });
  el.levels.forEach(function (b) {
    b.addEventListener('click', function () {
      if (mode !== 'cpu') return;
      var lv = b.getAttribute('data-level');
      if (lv === level) return;
      level = lv; UP.sfx('tap'); newGame(false);
    });
  });
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(true); });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if ((e.key === 'u' || e.key === 'U') && !e.repeat) { e.preventDefault(); undo(); }
  });

  load();
})();
