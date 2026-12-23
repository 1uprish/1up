/* Block Fit · 1UP number puzzle. No dependencies; talks only to window.UP + its own root.
 *
 * Rules implemented (8x8 grid, 3 pieces in hand, no rotation, no gravity):
 * - Shapes are a fixed catalogue (index = id, used in saved state):
 *   0 1x1 | 1 1x2h | 2 1x2v | 3 1x3h | 4 1x3v | 5 1x4h | 6 1x4v | 7 1x5h | 8 1x5v
 *   9 2x2 | 10 3x3 | 11-14 L (2x3, four orientations) | 15-18 big L (3x3, four orientations)
 *   19-22 T (four orientations) | 23-26 S/Z (horizontal + vertical)
 * - A hand is 3 shape ids drawn from a weighted shuffled bag (27 shapes, 45 tokens), re-rolled
 *   up to 8 times if no piece in the hand would fit, so a fair hand is dealt when one exists.
 * - Placing a piece scores 1 point per cell. Full rows/columns clear immediately and score
 *   10 x distinct cells cleared x lines cleared at once x combo. Combo starts at 1 on the
 *   first clearing placement, +1 for each consecutive clearing placement, and resets to 0
 *   when a placement clears nothing. Rows and columns clear together; an intersection cell
 *   counts once. When all three pieces are placed a new hand is dealt.
 * - Game over when none of the remaining pieces in hand fits anywhere. No undo (standard).
 * Sources: block-blast.gg/scoring (10 points per cleared cell, combos by consecutive clears),
 *          block-blast.gg/faq (1 point per placed cell, no rotation).
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="block-fit"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var N = 8;
  var RM = UP.reducedMotion();
  var store = UP.store('block-fit');

  /* ---------- shape catalogue ---------- */
  var RAW = [
    'X', 'XX', 'X|X', 'XXX', 'X|X|X', 'XXXX', 'X|X|X|X', 'XXXXX', 'X|X|X|X|X',
    'XX|XX', 'XXX|XXX|XXX',
    'X.|X.|XX', 'XXX|X..', 'XX|.X|.X', '..X|XXX',
    'X..|X..|XXX', 'XXX|X..|X..', 'XXX|..X|..X', '..X|..X|XXX',
    'XXX|.X.', 'X.|XX|X.', '.X.|XXX', '.X|XX|.X',
    '.XX|XX.', 'XX.|.XX', 'X.|XX|.X', '.X|XX|X.'
  ];
  var COLOURS = [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6];
  var WEIGHTS = [2, 3, 3, 3, 3, 2, 2, 1, 1, 4, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  var POOL = [];
  var SHAPES = RAW.map(function (src, id) {
    var rows = src.split('|');
    var cells = [];
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) if (rows[r][c] === 'X') cells.push([r, c]);
    }
    for (var w = 0; w < WEIGHTS[id]; w++) POOL.push(id);
    return { id: id, w: rows[0].length, h: rows.length, cells: cells, colour: COLOURS[id] };
  });

  function shapeName(s) {
    if (s.w === 1 && s.h === 1) return 'single cell';
    if (s.w === 1 || s.h === 1) return Math.max(s.w, s.h) + ' cell bar';
    if (s.w === s.h && s.cells.length === s.w * s.h) return s.w + ' by ' + s.h + ' square';
    return s.w + ' by ' + s.h + ' block';
  }

  /* ---------- elements ---------- */
  var el = {
    board: root.querySelector('[data-board]'),
    grid: root.querySelector('[data-grid]'),
    ghost: root.querySelector('[data-ghost]'),
    fx: root.querySelector('[data-fx]'),
    overlay: root.querySelector('[data-overlay]'),
    tray: root.querySelector('[data-tray]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    combo: root.querySelector('[data-combo]'),
    status: root.querySelector('[data-status]'),
    fresh: root.querySelector('[data-new]')
  };
  var pieceBtns = Array.prototype.slice.call(root.querySelectorAll('[data-slot]'));
  var cellEls = Array.prototype.slice.call(el.grid.children);
  var ghostEls = Array.prototype.slice.call(el.ghost.children);
  var fxEls = Array.prototype.slice.call(el.fx.children);

  /* ---------- state ---------- */
  var board = null;
  var hand = [null, null, null];
  var score = 0;
  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var combo = 0;
  var over = false;
  var rngState = 0x9e3779b9;
  var bag = [];
  var sel = null;
  var hover = null;
  var drag = null;
  var kb = false;
  var gen = 0;
  var resultToken = 0;

  /* ---------- rng + bag ---------- */
  function rnd() {
    rngState = (rngState + 0x6d2b79f5) | 0;
    var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function takeFromBag() {
    if (!bag.length) {
      bag = POOL.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
    }
    return bag.pop();
  }
  function dealHand(b) {
    var h = null;
    for (var t = 0; t < 8; t++) {
      h = [takeFromBag(), takeFromBag(), takeFromBag()];
      if (h.some(function (id) { return anyFit(b, id); })) return h;
    }
    return h;
  }

  /* ---------- board helpers ---------- */
  function canPlace(b, shape, r0, c0) {
    if (r0 < 0 || c0 < 0 || r0 + shape.h > N || c0 + shape.w > N) return false;
    var cells = shape.cells;
    for (var k = 0; k < cells.length; k++) {
      if (b[(r0 + cells[k][0]) * N + c0 + cells[k][1]]) return false;
    }
    return true;
  }
  function anyFit(b, id) {
    var s = SHAPES[id];
    for (var r = 0; r <= N - s.h; r++) {
      for (var c = 0; c <= N - s.w; c++) if (canPlace(b, s, r, c)) return true;
    }
    return false;
  }
  function clampOrigin(shape, r, c) {
    return {
      r: Math.max(0, Math.min(N - shape.h, r)),
      c: Math.max(0, Math.min(N - shape.w, c))
    };
  }
  function fullLines(b) {
    var rows = [], cols = [], seen = {}, cells = [], r, c, full, i;
    for (r = 0; r < N; r++) {
      full = true;
      for (c = 0; c < N; c++) if (!b[r * N + c]) { full = false; break; }
      if (full) rows.push(r);
    }
    for (c = 0; c < N; c++) {
      full = true;
      for (r = 0; r < N; r++) if (!b[r * N + c]) { full = false; break; }
      if (full) cols.push(c);
    }
    rows.forEach(function (rr) {
      for (var cc = 0; cc < N; cc++) { i = rr * N + cc; if (!seen[i]) { seen[i] = 1; cells.push(i); } }
    });
    cols.forEach(function (cc) {
      for (var rr = 0; rr < N; rr++) { i = rr * N + cc; if (!seen[i]) { seen[i] = 1; cells.push(i); } }
    });
    return { rows: rows, cols: cols, cells: cells };
  }
  function anyFitLeft() {
    for (var i = 0; i < 3; i++) if (hand[i] != null && anyFit(board, hand[i])) return true;
    return false;
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  /* ---------- painting ---------- */
  function paintScore(bump) {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    el.combo.textContent = combo > 0 ? '\u00d7' + combo : '\u2013';
    if (bump) {
      el.score.classList.remove('is-bump');
      void el.score.offsetWidth;
      el.score.classList.add('is-bump');
    }
  }
  function paintBoard() {
    for (var i = 0; i < N * N; i++) {
      var v = board[i];
      cellEls[i].className = 'bfit-cell' + (v ? ' is-on c' + v : '');
    }
  }
  function mini(shape) {
    var d = document.createElement('span');
    d.className = 'bfit-mini';
    d.setAttribute('aria-hidden', 'true');
    d.style.setProperty('--w', shape.w);
    var on = {};
    shape.cells.forEach(function (rc) { on[rc[0] * shape.w + rc[1]] = 1; });
    for (var r = 0; r < shape.h; r++) {
      for (var c = 0; c < shape.w; c++) {
        var s = document.createElement('i');
        if (on[r * shape.w + c]) s.className = 'is-on c' + shape.colour;
        d.appendChild(s);
      }
    }
    return d;
  }
  function trayLabel(i, shape) {
    return 'Piece ' + (i + 1) + ': ' + shapeName(shape) + ', ' + shape.cells.length + ' cells' + (sel === i ? ', selected' : '');
  }
  function updateTraySel() {
    pieceBtns.forEach(function (btn, i) {
      var on = sel === i && hand[i] != null;
      btn.classList.toggle('is-sel', on);
      btn.setAttribute('aria-pressed', String(on));
      if (hand[i] != null) btn.setAttribute('aria-label', trayLabel(i, SHAPES[hand[i]]));
    });
  }
  function paintTray() {
    pieceBtns.forEach(function (btn, i) {
      var id = hand[i];
      btn.replaceChildren();
      if (id == null) {
        btn.disabled = true;
        btn.classList.remove('is-sel');
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', 'Piece ' + (i + 1) + ': placed');
        return;
      }
      btn.disabled = false;
      btn.appendChild(mini(SHAPES[id]));
    });
    updateTraySel();
  }
  function renderGhost() {
    var i;
    for (i = 0; i < N * N; i++) {
      ghostEls[i].className = 'bfit-gh';
      if (cellEls[i].classList.contains('is-will')) cellEls[i].classList.remove('is-will');
    }
    if (over || sel == null || hover == null || hand[sel] == null) return;
    var shape = SHAPES[hand[sel]];
    var k, idx;
    if (!canPlace(board, shape, hover.r, hover.c)) {
      for (k = 0; k < shape.cells.length; k++) {
        idx = (hover.r + shape.cells[k][0]) * N + hover.c + shape.cells[k][1];
        ghostEls[idx].classList.add('is-bad');
      }
      return;
    }
    var sim = board.slice();
    for (k = 0; k < shape.cells.length; k++) {
      idx = (hover.r + shape.cells[k][0]) * N + hover.c + shape.cells[k][1];
      sim[idx] = 1;
      ghostEls[idx].classList.add('is-ok');
    }
    var info = fullLines(sim);
    for (i = 0; i < info.cells.length; i++) {
      ghostEls[info.cells[i]].classList.add('is-line');
      cellEls[info.cells[i]].classList.add('is-will');
    }
  }
  function flashClear(list) {
    if (RM || !list.length) return;
    list.forEach(function (p) { fxEls[p[0]].className = 'bfit-fx is-clear c' + p[1]; });
    var myGen = gen;
    setTimeout(function () {
      if (myGen !== gen) return;
      fxEls.forEach(function (e) { e.className = 'bfit-fx'; });
    }, 300);
  }

  /* ---------- persistence ---------- */
  function save() {
    store.set('best', best);
    store.set('state', { v: 1, board: board, hand: hand, score: score, combo: combo, rng: rngState, bag: bag, over: over });
  }
  function validState(s) {
    if (!s || !Array.isArray(s.board) || s.board.length !== N * N) return false;
    if (!Array.isArray(s.hand) || s.hand.length !== 3) return false;
    for (var i = 0; i < N * N; i++) {
      var v = s.board[i];
      if (typeof v !== 'number' || v < 0 || v > 6 || v !== Math.floor(v)) return false;
    }
    for (var h = 0; h < 3; h++) {
      var id = s.hand[h];
      if (id === null) continue;
      if (typeof id !== 'number' || id < 0 || id >= SHAPES.length || id !== Math.floor(id)) return false;
    }
    if (typeof s.score !== 'number' || !isFinite(s.score) || s.score < 0) return false;
    return true;
  }

  /* ---------- game flow ---------- */
  function place(slot, r0, c0) {
    if (over || overlayOpen() || hand[slot] == null) return false;
    var wasKb = kb;
    var id = hand[slot], shape = SHAPES[id];
    var org = clampOrigin(shape, r0, c0);
    if (!canPlace(board, shape, org.r, org.c)) {
      UP.sfx('bad');
      el.status.textContent = 'That piece does not fit there.';
      return false;
    }
    shape.cells.forEach(function (rc) { board[(org.r + rc[0]) * N + org.c + rc[1]] = shape.colour; });
    var full = fullLines(board);
    var gain = shape.cells.length;
    var cleared = full.cells.length, lines = full.rows.length + full.cols.length, bonus = 0, nc = 0, fxList = [];
    if (cleared) {
      fxList = full.cells.map(function (i) { return [i, board[i]]; });
      combo += 1;
      nc = combo;
      bonus = 10 * cleared * lines * combo;
      gain += bonus;
      full.cells.forEach(function (i) { board[i] = 0; });
    } else {
      combo = 0;
    }
    score += gain;
    if (score > best) best = score;
    hand[slot] = null;
    var refilled = hand.every(function (h) { return h == null; });
    if (refilled) hand = dealHand(board);
    sel = null; hover = null; drag = null; kb = false;
    paintBoard();
    paintTray();
    renderGhost();
    paintScore(cleared > 0);
    if (cleared) {
      flashClear(fxList);
      UP.sfx(nc > 1 ? 'win' : 'ok');
    } else {
      UP.sfx('move');
    }

    var msg = 'Placed ' + shape.cells.length + ' cell' + (shape.cells.length === 1 ? '' : 's') + '.';
    if (cleared) {
      msg += ' ' + lines + ' line' + (lines === 1 ? '' : 's') + ' cleared, ' + cleared + ' cells, combo ' + nc + ', bonus ' + bonus + ' points.';
    }
    msg += ' Score ' + UP.fmt.num(score) + '.';
    if (refilled) msg += ' New hand dealt.';

    if (!anyFitLeft()) {
      over = true;
      el.board.classList.add('is-over');
      save();
      el.status.textContent = msg + ' No pieces fit. Game over.';
      showOver(false);
      return true;
    }
    save();
    el.status.textContent = msg;
    if (wasKb) focusBoard();
    return true;
  }

  function showOver(silent) {
    over = true;
    el.board.classList.add('is-over');
    if (!silent) UP.sfx('lose');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'No room left',
      title: 'No pieces fit.',
      text: 'The grid is locked. Start fresh and keep your combo going longer next run.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)]],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(true);
    });
  }

  function deselect() {
    sel = null; hover = null; kb = false;
    updateTraySel();
    renderGhost();
  }

  function selectPiece(slot, viaKeyboard) {
    if (over || overlayOpen() || hand[slot] == null) return;
    sel = slot;
    drag = null;
    kb = !!viaKeyboard;
    if (kb) {
      var shape = SHAPES[hand[slot]];
      hover = { r: Math.floor((N - shape.h) / 2), c: Math.floor((N - shape.w) / 2) };
      UP.sfx('tap');
      el.status.textContent = 'Piece ' + (slot + 1) + ' selected, ' + shapeName(shape) + '. Use the arrow keys to move the marker and Enter to place it.';
    } else {
      hover = null;
    }
    updateTraySel();
    renderGhost();
  }

  function newGame(focus) {
    clearResult();
    gen++;
    board = [];
    for (var i = 0; i < N * N; i++) board.push(0);
    score = 0; combo = 0; over = false; sel = null; hover = null; drag = null; kb = false;
    rngState = (Date.now() ^ ((Math.random() * 0x7fffffff) | 0)) | 0;
    if (!rngState) rngState = 0x9e3779b9;
    bag = [];
    hand = dealHand(board);
    fxEls.forEach(function (e) { e.className = 'bfit-fx'; });
    el.board.classList.remove('is-over');
    paintBoard();
    paintTray();
    renderGhost();
    paintScore(false);
    save();
    el.status.textContent = 'New game. Score 0.';
    if (focus) { UP.sfx('tap'); focusBoard(); }
  }

  function load() {
    var saved = store.get('state', null);
    var restored = validState(saved);
    if (restored) {
      board = saved.board.slice();
      hand = saved.hand.slice();
      score = saved.score;
      combo = typeof saved.combo === 'number' && saved.combo >= 0 ? Math.floor(saved.combo) : 0;
      rngState = typeof saved.rng === 'number' && isFinite(saved.rng) ? saved.rng | 0 : 0x9e3779b9;
      bag = Array.isArray(saved.bag) ? saved.bag.filter(function (x) { return typeof x === 'number' && x >= 0 && x < SHAPES.length && x === Math.floor(x); }) : [];
      over = false;
      if (hand.every(function (h) { return h == null; })) hand = dealHand(board);
      paintBoard();
      paintTray();
      renderGhost();
      paintScore(false);
      el.status.textContent = 'Score ' + UP.fmt.num(score) + '. Best ' + UP.fmt.num(best) + '.';
      if (saved.over || !anyFitLeft()) {
        if (!saved.over) { over = true; save(); }
        showOver(true);
      }
    } else {
      newGame(false);
    }
  }

  /* ---------- geometry ---------- */
  function boardCellAt(clientX, clientY) {
    var rect = el.grid.getBoundingClientRect();
    var x = clientX - rect.left, y = clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
    var gap = parseFloat(getComputedStyle(el.board).getPropertyValue('--bfit-gap')) || 5;
    var cs = (rect.width - gap * (N - 1)) / N;
    var c = Math.floor(x / (cs + gap)), r = Math.floor(y / (cs + gap));
    if (r < 0) r = 0; if (r > N - 1) r = N - 1;
    if (c < 0) c = 0; if (c > N - 1) c = N - 1;
    return { r: r, c: c };
  }

  /* ---------- events: tray pieces ---------- */
  pieceBtns.forEach(function (btn) {
    btn.addEventListener('pointerdown', function (e) {
      var slot = +btn.getAttribute('data-slot');
      if (over || overlayOpen() || hand[slot] == null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      var shape = SHAPES[hand[slot]];
      var grabR = 0, grabC = 0;
      var m = btn.querySelector('.bfit-mini');
      if (m) {
        /* measure before selecting: the selected state lifts the mini by 2px */
        var r = m.getBoundingClientRect();
        var mg = parseFloat(getComputedStyle(root).getPropertyValue('--bfit-mgap')) || 2;
        var cw = (r.width - mg * (shape.w - 1)) / shape.w;
        var ch = (r.height - mg * (shape.h - 1)) / shape.h;
        grabC = Math.max(0, Math.min(shape.w - 1, Math.floor((e.clientX - r.left) / (cw + mg))));
        grabR = Math.max(0, Math.min(shape.h - 1, Math.floor((e.clientY - r.top) / (ch + mg))));
      }
      selectPiece(slot, false);
      drag = { slot: slot, id: e.pointerId, grabR: grabR, grabC: grabC };
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });

    btn.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var id = hand[drag.slot];
      if (id == null) return;
      var shape = SHAPES[id];
      var cell = boardCellAt(e.clientX, e.clientY);
      kb = false;
      hover = cell ? clampOrigin(shape, cell.r - drag.grabR, cell.c - drag.grabC) : null;
      renderGhost();
    });

    function endDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      var d = drag;
      drag = null;
      var id = hand[d.slot];
      if (id == null) { hover = null; renderGhost(); return; }
      if (e.type === 'pointerup') {
        var shape = SHAPES[id];
        var cell = boardCellAt(e.clientX, e.clientY);
        if (cell) {
          var org = clampOrigin(shape, cell.r - d.grabR, cell.c - d.grabC);
          if (canPlace(board, shape, org.r, org.c)) {
            kb = false;
            if (place(d.slot, org.r, org.c)) return;
          } else {
            UP.sfx('bad');
          }
        }
      }
      hover = null;
      renderGhost();
    }
    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);

    btn.addEventListener('click', function (e) {
      /* keyboard activation only: pointer selection happens on pointerdown/up */
      if (e.detail !== 0) return;
      selectPiece(+btn.getAttribute('data-slot'), true);
      focusBoard();
    });
  });

  /* ---------- events: board ---------- */
  el.board.addEventListener('pointermove', function (e) {
    if (drag || over || sel == null || hand[sel] == null) return;
    var shape = SHAPES[hand[sel]];
    var cell = boardCellAt(e.clientX, e.clientY);
    kb = false;
    hover = cell ? clampOrigin(shape, cell.r, cell.c) : null;
    renderGhost();
  });
  el.board.addEventListener('pointerleave', function () {
    if (drag || kb) return;
    if (hover) { hover = null; renderGhost(); }
  });
  el.board.addEventListener('pointerdown', function (e) {
    if (over || overlayOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (sel == null || hand[sel] == null) return;
    var shape = SHAPES[hand[sel]];
    var cell = boardCellAt(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    var org = clampOrigin(shape, cell.r, cell.c);
    if (!canPlace(board, shape, org.r, org.c)) {
      UP.sfx('bad');
      el.status.textContent = 'That piece does not fit there.';
      focusBoard();
      return;
    }
    kb = false;
    focusBoard();
    place(sel, org.r, org.c);
  });

  /* ---------- events: buttons + keys ---------- */
  el.fresh.addEventListener('click', function () { newGame(true); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'Escape') {
      if (sel != null && !over) { e.preventDefault(); deselect(); }
      return;
    }
    if (sel == null || over || overlayOpen() || hand[sel] == null) return;
    var shape = SHAPES[hand[sel]];
    var cur = hover || { r: 0, c: 0 };
    var r = cur.r, c = cur.c, moved = false;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { c--; moved = true; }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { c++; moved = true; }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { r--; moved = true; }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { r++; moved = true; }
    if (moved) {
      e.preventDefault();
      kb = true;
      drag = null;
      hover = { r: Math.max(0, Math.min(N - shape.h, r)), c: Math.max(0, Math.min(N - shape.w, c)) };
      renderGhost();
      return;
    }
    if (k === 'Enter' || k === ' ') {
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY' || tag === 'SELECT') return;
      e.preventDefault();
      if (e.repeat) return;
      place(sel, cur.r, cur.c);
    }
  });

  load();
})();
