/* Lights Out · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules: an n×n grid of lamps; pressing a lamp toggles it and its orthogonal neighbours
   (up / down / left / right, never diagonals). Goal: every lamp off.
   Every puzzle is generated from all-off by applying N distinct random presses, so a solution
   in N presses ("Par") always exists. Best = fewest moves, saved per board size.
   Sources: https://en.wikipedia.org/wiki/Lights_Out_(game) · https://iqpuzzlegames.com/games/lights-out */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="lights-out"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('lights-out');
  var SIZES = [3, 4, 5];
  var PAR = { 3: 3, 4: 5, 5: 8 };
  var MAX_HIST = 500;

  var el = {
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    modes: root.querySelector('[data-modes]'),
    moves: root.querySelector('[data-moves]'),
    par: root.querySelector('[data-par]'),
    best: root.querySelector('[data-best]'),
    status: root.querySelector('[data-status]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]')
  };

  var size = 5, cells = [], moves = 0, history = [], solved = false, newBest = false;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;
  var cellEls = [], focusIdx = 0, resultToken = 0;
  var bests = loadBests();

  /* ---------- pure helpers ---------- */
  function loadBests() {
    var raw = store.get('best', null), out = {};
    if (raw && typeof raw === 'object') {
      SIZES.forEach(function (n) {
        var v = Number(raw[n]);
        if (isFinite(v) && v >= 1 && v === Math.floor(v)) out[n] = v;
      });
    }
    return out;
  }
  function bestFor(n) { return bests[n] || 0; }
  function allOff(a) {
    for (var i = 0; i < a.length; i++) if (a[i]) return false;
    return true;
  }
  function onCount(a) {
    var c = 0;
    for (var i = 0; i < a.length; i++) c += a[i];
    return c;
  }
  function toggle(a, n, idx) {
    var r = Math.floor(idx / n), c = idx % n, out = a.slice();
    var pts = [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
    for (var k = 0; k < pts.length; k++) {
      var rr = pts[k][0], cc = pts[k][1];
      if (rr >= 0 && rr < n && cc >= 0 && cc < n) out[rr * n + cc] ^= 1;
    }
    return out;
  }
  function onePressAway(a, n) {
    for (var i = 0; i < a.length; i++) if (allOff(toggle(a, n, i))) return true;
    return false;
  }
  /* Scramble from all-off with PAR[n] distinct random presses. Reject empty boards and boards that
     are trivial (one press from solved, or almost dark when par is high). */
  function makePuzzle(n) {
    var par = PAR[n], total = n * n;
    for (var tries = 0; tries < 300; tries++) {
      var pool = [], a = new Array(total).fill(0), i, k;
      for (i = 0; i < total; i++) pool.push(i);
      for (k = 0; k < par; k++) {
        var j = k + Math.floor(Math.random() * (total - k));
        var t = pool[k]; pool[k] = pool[j]; pool[j] = t;
        a = toggle(a, n, pool[k]);
      }
      if (allOff(a)) continue;
      if (par >= 5 && (onCount(a) < 3 || onePressAway(a, n))) continue;
      if (par === 3 && onCount(a) < 2) continue;
      return a;
    }
    return toggle(new Array(total).fill(0), n, 0);
  }

  /* ---------- rendering ---------- */
  function buildBoard() {
    cellEls = [];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < size * size; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lo-cell';
      b.dataset.cell = String(i);
      b.tabIndex = -1;
      frag.appendChild(b);
      cellEls.push(b);
    }
    el.board.style.setProperty('--n', String(size));
    el.board.insertBefore(frag, el.overlay);
    el.board.setAttribute('aria-label', 'Lights Out board, ' + size + ' by ' + size);
    focusIdx = 0;
    cellEls[0].tabIndex = 0;
  }
  function paintCell(i) {
    var b = cellEls[i], on = !!cells[i];
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', 'Row ' + (Math.floor(i / size) + 1) + ', column ' + (i % size + 1) + ': ' + (on ? 'on' : 'off'));
  }
  function paintAll() {
    for (var i = 0; i < cellEls.length; i++) paintCell(i);
  }
  function paintHud(bump) {
    var b = bestFor(size);
    el.moves.textContent = UP.fmt.num(moves);
    el.par.textContent = String(PAR[size]);
    el.best.textContent = b ? UP.fmt.num(b) : '–';
    UP.undoUi(el.undo, undosLeft, history.length > 0, false);
    for (var k = 0; k < SIZES.length; k++) {
      var btn = el.modes.querySelector('[data-size="' + SIZES[k] + '"]');
      if (btn) btn.setAttribute('aria-pressed', SIZES[k] === size ? 'true' : 'false');
    }
    if (bump) {
      el.moves.classList.remove('is-bump');
      void el.moves.offsetWidth;
      el.moves.classList.add('is-bump');
    }
  }
  function save() {
    store.set('size', size);
    store.set('best', bests);
    store.set('state', { size: size, cells: cells.slice(), moves: moves, hist: history.slice(-MAX_HIST), solved: solved, nb: newBest, undos: undosLeft });
  }
  function focusCell(i, doFocus) {
    i = Math.max(0, Math.min(cellEls.length - 1, i));
    focusIdx = i;
    for (var k = 0; k < cellEls.length; k++) cellEls[k].tabIndex = k === i ? 0 : -1;
    if (doFocus) {
      try { cellEls[i].focus({ preventScroll: true }); } catch (e) { cellEls[i].focus(); }
    }
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  /* ---------- game flow ---------- */
  function showWin(silent) {
    var tok = ++resultToken;
    var par = PAR[size], best = bestFor(size), d = size + '×' + size;
    var parText = moves < par ? 'Under par' : moves === par ? 'On par' : 'Par ' + par;
    var text = parText + '. ' + (newBest ? 'New best for ' + d + '.' : 'Best for ' + d + ' is ' + best + '.');
    if (!silent) UP.sfx('win');
    var acts = [{ id: 'new', label: 'New puzzle', kind: 'primary' }];
    if (history.length && undosLeft > 0) acts.push({ id: 'undo', label: 'Undo last press', kind: 'secondary' });
    UP.result({
      mount: el.overlay,
      result: { variant: d },
      kicker: d + ' cleared',
      title: 'All lamps off.',
      text: text,
      stats: [['Moves', String(moves)], ['Par', String(par)], ['Best', String(best)]],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'undo') undo();
      else newPuzzle(size, true);
    });
  }

  function press(i) {
    if (solved || overlayOpen() || i < 0 || i >= cells.length) return;
    cells = toggle(cells, size, i);
    moves++;
    history.push(i);
    if (history.length > MAX_HIST) history.shift();
    paintAll();
    focusIdx = i;
    UP.sfx('tap');
    var r = Math.floor(i / size) + 1, c = (i % size) + 1;
    if (allOff(cells)) {
      solved = true;
      var prev = bestFor(size);
      newBest = !prev || moves < prev;
      if (newBest) bests[size] = moves;
      paintHud(false);
      save();
      el.status.textContent = 'All lamps off in ' + plural(moves, 'move') + '.';
      showWin(false);
      return;
    }
    paintHud(true);
    save();
    el.status.textContent = 'Row ' + r + ', column ' + c + ' pressed. ' + onCount(cells) + ' lamps on, ' + plural(moves, 'move') + '.';
  }

  function undo() {
    if (!history.length) return;
    if (undosLeft <= 0) { el.status.textContent = 'No undos left for this puzzle (max 3).'; return; }
    undosLeft--;
    clearResult();
    solved = false;
    var i = history.pop();
    cells = toggle(cells, size, i);
    moves = Math.max(0, moves - 1);
    paintAll();
    paintHud(false);
    save();
    UP.sfx('tap');
    el.status.textContent = 'Undo. ' + plural(moves, 'move') + ', ' + onCount(cells) + ' lamps on.';
    focusCell(i, true);
  }

  function removeCells() {
    for (var k = 0; k < cellEls.length; k++) if (cellEls[k].parentNode) cellEls[k].parentNode.removeChild(cellEls[k]);
    cellEls = [];
  }

  function newPuzzle(n, fromUser) {
    clearResult();
    size = n;
    solved = false;
    newBest = false;
    moves = 0;
    history = [];
    undosLeft = UNDO_MAX;
    cells = makePuzzle(n);
    removeCells();
    buildBoard();
    paintAll();
    paintHud(false);
    save();
    el.status.textContent = 'New ' + n + '×' + n + ' puzzle. Par ' + PAR[n] + '.';
    if (fromUser) {
      UP.sfx('tap');
      focusCell(0, true);
    }
  }

  function validState(s) {
    if (!s || typeof s !== 'object') return false;
    var n = s.size, i;
    if (SIZES.indexOf(n) < 0) return false;
    if (!Array.isArray(s.cells) || s.cells.length !== n * n) return false;
    for (i = 0; i < s.cells.length; i++) if (s.cells[i] !== 0 && s.cells[i] !== 1) return false;
    if (typeof s.moves !== 'number' || !isFinite(s.moves) || s.moves < 0 || s.moves !== Math.floor(s.moves)) return false;
    if (!Array.isArray(s.hist) || s.hist.length > s.moves) return false;
    for (i = 0; i < s.hist.length; i++) {
      var h = s.hist[i];
      if (typeof h !== 'number' || h !== Math.floor(h) || h < 0 || h >= n * n) return false;
    }
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (validState(saved)) {
      size = saved.size;
      cells = saved.cells.slice();
      moves = saved.moves;
      history = saved.hist.slice();
      undosLeft = typeof saved.undos === 'number' && saved.undos >= 0 && saved.undos <= UNDO_MAX ? Math.floor(saved.undos) : UNDO_MAX;
      solved = !!saved.solved && moves > 0 && allOff(cells);
      newBest = solved && !!saved.nb;
      removeCells();
      buildBoard();
      paintAll();
      paintHud(false);
      el.status.textContent = size + '×' + size + ' puzzle. Par ' + PAR[size] + '. ' + plural(moves, 'move') + '.';
      if (solved) showWin(true);
      return;
    }
    var n = store.get('size', 5);
    newPuzzle(SIZES.indexOf(n) >= 0 ? n : 5, false);
  }

  /* ---------- events ---------- */
  el.board.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.lo-cell') : null;
    if (!b || !el.board.contains(b)) return;
    var i = Number(b.dataset.cell);
    focusCell(i, false);
    press(i);
  });

  el.board.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (!t || !t.classList || !t.classList.contains('lo-cell')) return;
    var i = Number(t.dataset.cell), r = Math.floor(i / size), c = i % size, nr = r, nc = c;
    if (e.key === 'ArrowUp') nr = r - 1;
    else if (e.key === 'ArrowDown') nr = r + 1;
    else if (e.key === 'ArrowLeft') nc = c - 1;
    else if (e.key === 'ArrowRight') nc = c + 1;
    else if (e.key === 'Home') nc = 0;
    else if (e.key === 'End') nc = size - 1;
    else return;
    e.preventDefault();
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) return;
    focusCell(nr * size + nc, true);
  });

  el.modes.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-size]') : null;
    if (!b) return;
    var n = Number(b.dataset.size);
    if (n === size) return;
    newPuzzle(n, true);
  });
  el.undo.addEventListener('click', function () { undo(); });
  el.fresh.addEventListener('click', function () { newPuzzle(size, true); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if ((k === 'u' || k === 'U') && !e.repeat) { e.preventDefault(); undo(); }
    else if ((k === 'n' || k === 'N') && !e.repeat) { e.preventDefault(); newPuzzle(size, true); }
  });

  load();
})();
