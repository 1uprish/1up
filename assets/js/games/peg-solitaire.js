/* Peg Solitaire · 1UP. English 33-hole cross board (7x7 grid, four 2x2 corners removed).
   Start: every hole holds a peg except the centre. A move jumps one peg orthogonally over an
   adjacent peg into the empty hole directly beyond; the jumped peg is removed. The game is won
   when one peg remains anywhere on the board, and ends when no jumps are left.
   Rules reference: https://en.wikipedia.org/wiki/Peg_solitaire
   Undo is capped at 3 per game via UP.undoUi. Board, history and undo count persist in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="peg-solitaire"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('peg-solitaire');
  var N = 7, SIZE = 49, UNDO_MAX = UP.UNDO_MAX || 3, CENTRE = 24;
  var DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var VALID = [], INVALID = [];
  for (var i = 0; i < SIZE; i++) { var rr = Math.floor(i / N), cc = i % N; if (rr >= 2 && rr <= 4 || cc >= 2 && cc <= 4) VALID.push(i); else INVALID.push(i); }

  var el = {
    pegs: root.querySelector('[data-ps-pegs]'), moves: root.querySelector('[data-ps-moves]'), best: root.querySelector('[data-ps-best]'),
    undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-new]'), board: root.querySelector('[data-ps-board]'),
    overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-ps-status]')
  };
  var S = null, best = null, cur = 22, nodes = [], resultToken = 0, dismissed = false;

  /* ---------- rules ---------- */
  function baseBoard() { var h = new Array(SIZE).fill(1); INVALID.forEach(function (k) { h[k] = 2; }); h[CENTRE] = 0; return h; }
  function pegsLeft(h) { var n = 0; for (var k = 0; k < SIZE; k++) if (h[k] === 1) n++; return n; }
  function jumpsFrom(h, from) {
    var out = [], r = Math.floor(from / N), c = from % N;
    if (h[from] !== 1) return out;
    for (var d = 0; d < 4; d++) {
      var mr = r + DIRS[d][0], mc = c + DIRS[d][1], lr = r + DIRS[d][0] * 2, lc = c + DIRS[d][1] * 2;
      if (lr < 0 || lr >= N || lc < 0 || lc >= N) continue;
      var mid = mr * N + mc, land = lr * N + lc;
      if (h[mid] === 1 && h[land] === 0) out.push(land);
    }
    return out;
  }
  function anyJump(h) { for (var k = 0; k < VALID.length; k++) if (jumpsFrom(h, VALID[k]).length) return true; return false; }

  function fresh() {
    return { v: 1, h: baseBoard(), sel: -1, hist: [], undos: UNDO_MAX, moves: 0, done: 0, dismissed: 0 };
  }
  function validBoard(h) {
    if (!Array.isArray(h) || h.length !== SIZE) return false;
    for (var k = 0; k < SIZE; k++) { if (h[k] !== 0 && h[k] !== 1 && h[k] !== 2) return false; }
    for (var j = 0; j < INVALID.length; j++) if (h[INVALID[j]] !== 2) return false;
    for (var v = 0; v < VALID.length; v++) if (h[VALID[v]] === 2) return false;
    return true;
  }
  function valid(s) {
    if (!s || !validBoard(s.h) || !Array.isArray(s.hist)) return false;
    if (typeof s.moves !== 'number' || s.moves < 0 || s.moves !== Math.floor(s.moves)) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX) return false;
    return true;
  }
  function save() { if (S) store.set('state', S); }

  /* ---------- rendering ---------- */
  function buildBoard() {
    el.board.replaceChildren();
    nodes = [];
    for (var k = 0; k < SIZE; k++) {
      var r = Math.floor(k / N), c = k % N;
      if (INVALID.indexOf(k) !== -1) {
        var v = document.createElement('span'); v.className = 'ps-void'; v.setAttribute('aria-hidden', 'true');
        el.board.appendChild(v); nodes.push(null);
      } else {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'ps-hole'; b.setAttribute('data-ps-i', String(k));
        b.addEventListener('click', function (e) { cellClick(Number(e.currentTarget.getAttribute('data-ps-i'))); });
        el.board.appendChild(b); nodes.push(b);
      }
    }
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function targets() {
    if (!S || S.sel < 0) return [];
    return jumpsFrom(S.h, S.sel);
  }
  function paint() {
    var t = targets(), left = pegsLeft(S.h);
    el.pegs.textContent = String(left);
    el.moves.textContent = String(S.moves);
    el.best.textContent = best === null ? '–' : String(best);
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, false);
    for (var k = 0; k < SIZE; k++) {
      var b = nodes[k]; if (!b) continue;
      var r = Math.floor(k / N), c = k % N, peg = S.h[k] === 1, isSel = S.sel === k, isT = t.indexOf(k) !== -1;
      b.className = 'ps-hole' + (peg ? ' is-peg' : '') + (isSel ? ' is-sel' : '') + (isT ? ' is-target' : '') + (cur === k ? ' is-cur' : '');
      b.tabIndex = cur === k ? 0 : -1;
      b.setAttribute('aria-pressed', String(isSel));
      b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + (peg ? (isSel ? 'peg selected' : 'peg') : isT ? 'empty, jump here' : 'empty'));
    }
  }
  function setCur(k, focus) {
    if (cur === k) { if (focus && nodes[cur]) nodes[cur].focus({ preventScroll: true }); return; }
    if (nodes[cur]) { nodes[cur].classList.remove('is-cur'); nodes[cur].tabIndex = -1; }
    cur = k;
    if (nodes[cur]) { nodes[cur].classList.add('is-cur'); nodes[cur].tabIndex = 0; if (focus) nodes[cur].focus({ preventScroll: true }); }
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* ---------- game flow ---------- */
  function cellClick(k) {
    if (!S || S.h[k] === 2) return;
    setCur(k, false);
    if (overlayOpen()) return;
    if (S.h[k] === 1) {
      if (S.sel === k) { S.sel = -1; UP.sfx('tap'); paint(); setStatus('Selection cleared.'); return; }
      S.sel = k; paint(); UP.sfx('tap');
      var opts = jumpsFrom(S.h, k);
      setStatus(opts.length ? 'Peg selected. ' + opts.length + ' jump' + (opts.length === 1 ? '' : 's') + ' available; pick a marked hole.' : 'Peg selected, but it has no jump right now.');
      return;
    }
    if (S.sel >= 0) {
      if (targets().indexOf(k) !== -1) { move(S.sel, k); return; }
      UP.sfx('bad'); setStatus('A peg jumps over one neighbour into the empty hole directly beyond. That hole is not a legal landing.');
      return;
    }
    setStatus('Empty hole. Select a peg first.');
  }

  function move(from, to) {
    if (!S || S.done || overlayOpen()) return;
    if (jumpsFrom(S.h, from).indexOf(to) === -1) return;
    var mid = (from + to) / 2;
    S.hist.push({ h: S.h.slice(), moves: S.moves });
    if (S.hist.length > 12) S.hist.shift();
    S.h[from] = 0; S.h[mid] = 0; S.h[to] = 1;
    S.sel = -1; S.moves++; cur = to;
    UP.sfx('ok');
    var left = pegsLeft(S.h);
    if (left === 1) S.done = 1; else if (!anyJump(S.h)) S.done = 2;
    save(); paint();
    if (S.done) { finish(false); return; }
    if (el.board.contains(document.activeElement) && nodes[to]) { try { nodes[to].focus({ preventScroll: true }); } catch (e) { nodes[to].focus(); } }
    setStatus('Jump made. ' + left + ' pegs left.');
  }

  function finish(loaded) {
    var left = pegsLeft(S.h), win = S.done === 1;
    if (!loaded) {
      if (best === null || left < best) { best = left; store.set('best', best); }
      save(); paint();
      UP.sfx(win ? 'win' : 'lose');
    }
    setStatus(win ? 'Solved with one peg left in ' + S.moves + ' jumps.' : 'No jumps left with ' + left + ' pegs on the board.');
    if (loaded && S.dismissed) return;
    var tok = ++resultToken, canUndo = S.hist.length > 0 && S.undos > 0;
    var actions = win
      ? [{ id: 'new', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }]
      : [{ id: 'new', label: 'New game', kind: 'primary' }];
    if (!win && canUndo) actions.push({ id: 'undo', label: 'Undo jump', kind: 'secondary' });
    UP.result({
      mount: el.overlay,
      kicker: win ? 'Board cleared' : 'No jumps left',
      title: win ? 'One peg left.' : 'Out of moves.',
      text: win
        ? (best === 1 ? 'Down to a single peg in ' + S.moves + ' jumps. That is the best possible result.' : 'Down to a single peg in ' + S.moves + ' jumps.')
        : left + ' pegs remain. ' + (canUndo ? 'Take back the last jump (' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left), or start again.' : 'Start a new game to try again.'),
      stats: [['Jumps', String(S.moves)], ['Pegs left', String(left)], ['Best left', best === null ? '–' : String(best)]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      if (id === 'new') { newGame(true); return; }
      el.overlay.replaceChildren(); dismissed = true;
      if (id === 'undo') { undo(); return; }
      S.dismissed = 1; save();
      if (nodes[cur]) nodes[cur].focus({ preventScroll: true });
    });
  }

  function undo() {
    if (!S) return;
    if (S.undos <= 0) { setStatus('No undos left this game (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length) return;
    clearResult();
    S.undos--;
    var snap = S.hist.pop();
    S.h = snap.h.slice(); S.moves = snap.moves; S.sel = -1; S.done = 0; S.dismissed = 0;
    UP.sfx('tap'); save(); paint();
    setStatus('Jump undone. ' + pegsLeft(S.h) + ' pegs left. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left.');
    if (nodes[cur]) nodes[cur].focus({ preventScroll: true });
  }

  function newGame(announce) {
    clearResult(); dismissed = false;
    S = fresh(); cur = 22;
    save(); paint();
    if (announce) { UP.sfx('tap'); setStatus('New game. 32 pegs. Select a peg to see its jumps.'); if (nodes[cur]) nodes[cur].focus({ preventScroll: true }); }
  }

  function load() {
    best = store.get('best', null);
    if (typeof best !== 'number' || !isFinite(best) || best < 1 || best > 33) best = null;
    var s = store.get('state', null);
    if (valid(s)) {
      S = { v: 1, h: s.h.slice(), sel: -1, hist: [], undos: Math.floor(s.undos), moves: Math.floor(s.moves), done: 0, dismissed: s.dismissed ? 1 : 0 };
      for (var k = 0; k < s.hist.length; k++) {
        var o = s.hist[k];
        if (o && validBoard(o.h) && typeof o.moves === 'number' && o.moves >= 0) S.hist.push({ h: o.h.slice(), moves: Math.floor(o.moves) });
      }
      if (S.hist.length > 12) S.hist = S.hist.slice(-12);
      var left = pegsLeft(S.h);
      if (left === 1) S.done = 1;
      else if (left === 0 || !anyJump(S.h)) S.done = 2;
      else S.done = 0;
      // do not persist a stale selection from an older board
      if (typeof s.sel === 'number' && s.h[s.sel] === 1) S.sel = -1;
      cur = 22; if (S.h[cur] !== 1 && VALID.indexOf(cur) !== -1) { for (var j = 0; j < VALID.length; j++) if (S.h[VALID[j]] === 1) { cur = VALID[j]; break; } }
    } else {
      S = fresh(); cur = 22;
    }
  }

  /* ---------- events ---------- */
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { newGame(true); });

  function stepCursor(dr, dc) {
    var r = Math.floor(cur / N), c = cur % N, nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < N && nc >= 0 && nc < N) {
      var k = nr * N + nc;
      if (S.h[k] !== 2) { setCur(k, true); return; }
      nr += dr; nc += dc;
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dir = null;
    if (k === 'ArrowLeft') dir = 2; else if (k === 'ArrowRight') dir = 3; else if (k === 'ArrowUp') dir = 0; else if (k === 'ArrowDown') dir = 1;
    if (dir !== null) {
      e.preventDefault();
      if (overlayOpen()) return;
      if (S.sel >= 0) { // arrow keys jump the selected peg in that direction when legal
        var r = Math.floor(S.sel / N), c = S.sel % N, lr = r + DIRS[dir][0] * 2, lc = c + DIRS[dir][1] * 2;
        if (lr >= 0 && lr < N && lc >= 0 && lc < N) {
          var land = lr * N + lc;
          if (jumpsFrom(S.h, S.sel).indexOf(land) !== -1) { move(S.sel, land); return; }
        }
      }
      stepCursor(DIRS[dir][0], DIRS[dir][1]);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      if (t && t.classList && t.classList.contains('ps-hole')) return; // native click handles it
      e.preventDefault();
      if (!overlayOpen()) cellClick(cur);
      return;
    }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); return; }
    if (k === 'n' || k === 'N') { e.preventDefault(); newGame(true); }
  });

  window.__ps = { get state() { return S; }, click: cellClick, move: move, undo: undo, newGame: newGame, jumpsFrom: jumpsFrom };

  buildBoard(); load(); paint();
  if (S.done) finish(true); else setStatus(pegsLeft(S.h) + ' pegs on the board. Select a peg to see its jumps.');
})();
