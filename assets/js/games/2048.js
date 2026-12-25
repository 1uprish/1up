/* 2048 · 1UP reference game. No dependencies; talks only to window.UP + its own root. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="2048"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var N = 4;
  var SLIDE = UP.reducedMotion() ? 0 : 110;
  var DIRS = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };
  var store = UP.store('2048');

  var el = {
    board: root.querySelector('[data-board]'),
    tiles: root.querySelector('[data-tiles]'),
    score: root.querySelector('[data-score]'),
    best: root.querySelector('[data-best]'),
    overlay: root.querySelector('[data-overlay]'),
    status: root.querySelector('[data-status]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]')
  };

  var grid = null;
  var best = Math.max(0, Number(store.get('best', 0)) || 0);
  var score = 0, won = false, keepGoing = false, over = false;
  var nextId = 1, history = [], lock = false, queued = null, gen = 0, resultToken = 0;
  var cell = 0, gap = 10;
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX;

  /* ---------- helpers ---------- */
  function inside(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }
  function emptyGrid() { return [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]]; }
  function eachTile(fn) {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c]) fn(grid[r][c]);
  }
  function cells() {
    return grid.map(function (row) {
      return row.map(function (t) { return t ? t.v : 0; });
    });
  }
  function snapshot() { return { cells: cells(), score: score, won: won, keepGoing: keepGoing }; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }

  function cellsFor(dir) {
    var out = [], r, c;
    if (dir === 'left' || dir === 'right') {
      for (r = 0; r < N; r++) {
        if (dir === 'left') { for (c = 0; c < N; c++) out.push([r, c]); }
        else { for (c = N - 1; c >= 0; c--) out.push([r, c]); }
      }
    } else {
      for (c = 0; c < N; c++) {
        if (dir === 'up') { for (r = 0; r < N; r++) out.push([r, c]); }
        else { for (r = N - 1; r >= 0; r--) out.push([r, c]); }
      }
    }
    return out;
  }

  /* ---------- tiles + layout ---------- */
  function tileClass(v) {
    if (v <= 512) return 'tile--' + v;
    if (v === 1024) return 'tile--1024';
    if (v === 2048) return 'tile--2048';
    return 'tile--super';
  }
  function paint(t) {
    t.el.className = 'tile ' + tileClass(t.v) + ' d' + String(t.v).length;
    t.el.textContent = t.v;
  }
  function makeTile(v, r, c) {
    var e = document.createElement('div');
    e.setAttribute('aria-hidden', 'true');
    var t = { id: nextId++, v: v, r: r, c: c, el: e, gone: false, merged: false, nv: 0 };
    paint(t);
    el.tiles.appendChild(e);
    return t;
  }
  function measure() {
    gap = parseFloat(getComputedStyle(el.board).getPropertyValue('--gap')) || 10;
    cell = Math.max(0, (el.tiles.clientWidth - gap * (N - 1)) / N);
  }
  function place(t, animate) {
    var e = t.el;
    if (!animate) e.classList.add('no-anim');
    var digits = String(t.v).length;
    var factor = digits <= 2 ? 0.43 : digits === 3 ? 0.35 : digits === 4 ? 0.285 : 0.225;
    e.style.width = cell + 'px';
    e.style.height = cell + 'px';
    e.style.fontSize = Math.max(11, Math.round(cell * factor)) + 'px';
    e.style.translate = (t.c * (cell + gap)) + 'px ' + (t.r * (cell + gap)) + 'px';
    if (!animate) {
      void e.offsetWidth;
      e.classList.remove('no-anim');
    }
  }
  function pop(t) {
    var e = t.el;
    e.classList.remove('is-pop');
    void e.offsetWidth;
    e.classList.add('is-pop');
  }
  function relayout() {
    measure();
    if (!grid) return;
    eachTile(function (t) { place(t, false); });
  }
  function paintScore(bump) {
    el.score.textContent = UP.fmt.num(score);
    el.best.textContent = UP.fmt.num(best);
    if (bump) {
      el.score.classList.remove('is-bump');
      void el.score.offsetWidth;
      el.score.classList.add('is-bump');
    }
  }
  function save() {
    store.set('best', best);
    store.set('state', { cells: cells(), score: score, won: won, keepGoing: keepGoing, over: over, undos: undosLeft });
  }
  function updateUndo() { UP.undoUi(el.undo, undosLeft, history.length > 0, false); }

  /* ---------- game flow ---------- */
  function spawn() {
    var empties = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!grid[r][c]) empties.push([r, c]);
    if (!empties.length) return null;
    var p = empties[Math.floor(Math.random() * empties.length)];
    var t = makeTile(Math.random() < 0.9 ? 2 : 4, p[0], p[1]);
    grid[p[0]][p[1]] = t;
    return t;
  }
  function movesLeft() {
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var t = grid[r][c];
        if (!t) return true;
        if (c + 1 < N && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true;
        if (r + 1 < N && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true;
      }
    }
    return false;
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function showWin(silent) {
    var tok = ++resultToken;
    if (!silent) UP.sfx('win');
    UP.result({
      mount: el.overlay,
      kicker: '2048 unlocked',
      title: 'You made 2048.',
      text: 'The board is still open. Keep going for 4096.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)]],
      actions: [
        { id: 'keep', label: 'Keep going', kind: 'primary' },
        { id: 'new', label: 'New game', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') { newGame(true); return; }
      keepGoing = true;
      over = false;
      if (!movesLeft()) { showLose(false); return; }
      save();
      focusBoard();
    });
  }

  function showLose(silent) {
    over = true;
    if (!silent) UP.sfx('lose');
    var tok = ++resultToken;
    var acts = [{ id: 'new', label: 'Try again', kind: 'primary' }];
    var canUndo = history.length > 0 && undosLeft > 0;
    if (canUndo) acts.push({ id: 'undo', label: 'Undo move', kind: 'secondary' });
    UP.result({
      mount: el.overlay,
      kicker: 'No moves left',
      title: 'Board full.',
      text: canUndo ? 'Undo still works (' + undosLeft + ' left), or start a fresh board.' : 'Start a fresh board.',
      stats: [['Score', UP.fmt.num(score)], ['Best', UP.fmt.num(best)]],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'undo') undo();
      else newGame(true);
    });
  }

  function evaluate(silent) {
    if (!won && !keepGoing) {
      var hit = false;
      eachTile(function (t) { if (t.v >= 2048) hit = true; });
      if (hit) {
        won = true;
        over = false;
        save();
        showWin();
        return;
      }
    }
    if (!movesLeft()) {
      save();
      showLose(silent);
      return;
    }
    if (over) { over = false; save(); }
  }

  function input(dir) {
    if (over || overlayOpen()) return;
    if (lock) { queued = dir; return; }
    slide(dir);
  }

  function slide(dir) {
    var vec = DIRS[dir], dr = vec[0], dc = vec[1];
    var order = cellsFor(dir);
    var before = snapshot();
    var moved = false, gained = 0;
    var gone = [], merged = [], slid = [];
    var k, r, c, t, nr, nc, tr, tc, n, into;

    for (k = 0; k < order.length; k++) {
      r = order[k][0]; c = order[k][1];
      t = grid[r][c];
      if (!t || t.merged) continue;
      nr = r; nc = c; into = null;
      while (true) {
        tr = nr + dr; tc = nc + dc;
        if (!inside(tr, tc)) break;
        n = grid[tr][tc];
        if (!n) { nr = tr; nc = tc; continue; }
        if (n.v === t.v && !n.merged) into = n;
        break;
      }
      if (into) {
        grid[r][c] = null;
        t.r = into.r; t.c = into.c; t.gone = true;
        into.merged = true;
        into.nv = into.v * 2;
        gained += into.nv;
        gone.push(t);
        merged.push(into);
        moved = true;
      } else if (nr !== r || nc !== c) {
        grid[r][c] = null;
        grid[nr][nc] = t;
        t.r = nr; t.c = nc;
        slid.push(t);
        moved = true;
      }
    }
    if (!moved) return;

    history.push(before);
    if (history.length > 12) history.shift();
    updateUndo();

    score += gained;
    if (score > best) best = score;
    paintScore(gained > 0);

    for (k = 0; k < slid.length; k++) place(slid[k], true);
    for (k = 0; k < gone.length; k++) place(gone[k], true);
    UP.sfx(merged.length ? 'ok' : 'move');

    var myGen = gen;
    lock = true;
    var finish = function () {
      if (myGen !== gen) return;
      var i;
      for (i = 0; i < gone.length; i++) if (gone[i].el.parentNode) gone[i].el.parentNode.removeChild(gone[i].el);
      for (i = 0; i < merged.length; i++) {
        var m = merged[i];
        m.v = m.nv; m.nv = 0; m.merged = false;
        paint(m);
        pop(m);
      }
      var fresh = spawn();
      if (fresh) { place(fresh, false); pop(fresh); }
      save();
      lock = false;
      el.status.textContent = 'Score ' + UP.fmt.num(score) + '. Best ' + UP.fmt.num(best) + '.';
      evaluate(false);
      if (queued !== null) {
        var q = queued;
        queued = null;
        if (!over && !overlayOpen()) slide(q);
      }
    };
    if (SLIDE === 0) finish();
    else setTimeout(finish, SLIDE);
  }

  function restore(snap, savedOver) {
    el.tiles.replaceChildren();
    grid = emptyGrid();
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var v = snap.cells[r] && snap.cells[r][c];
        if (v) {
          var t = makeTile(v, r, c);
          grid[r][c] = t;
          place(t, false);
        }
      }
    }
    score = Number(snap.score) || 0;
    won = !!snap.won;
    keepGoing = !!snap.keepGoing;
    over = !!savedOver;
    updateUndo();
    paintScore(false);
  }

  function undo() {
    if (!history.length) return;
    if (undosLeft <= 0) { el.status.textContent = 'No undos left this game (max 3).'; return; }
    undosLeft--;
    clearResult();
    gen++;
    lock = false;
    queued = null;
    var snap = history.pop();
    restore(snap, false);
    save();
    UP.sfx('tap');
    el.status.textContent = 'Move undone. Score ' + UP.fmt.num(score) + '.';
    focusBoard();
  }

  function newGame(focus) {
    clearResult();
    gen++;
    lock = false;
    queued = null;
    history = [];
    undosLeft = UNDO_MAX;
    updateUndo();
    el.tiles.replaceChildren();
    grid = emptyGrid();
    score = 0; won = false; keepGoing = false; over = false;
    measure();
    var a = spawn(), b = spawn();
    if (a) { place(a, false); pop(a); }
    if (b) { place(b, false); pop(b); }
    paintScore(false);
    save();
    el.status.textContent = 'New game. Score 0.';
    if (focus) { UP.sfx('tap'); focusBoard(); }
  }

  function validState(s) {
    if (!s || !Array.isArray(s.cells) || s.cells.length !== N) return false;
    for (var r = 0; r < N; r++) {
      var row = s.cells[r];
      if (!Array.isArray(row) || row.length !== N) return false;
      for (var c = 0; c < N; c++) {
        var v = row[c];
        if (v === 0) continue;
        if (typeof v !== 'number' || !isFinite(v) || v < 2 || v !== Math.floor(v) || (v & (v - 1)) !== 0) return false;
      }
    }
    return typeof s.score === 'number' && isFinite(s.score) && s.score >= 0;
  }

  function load() {
    measure();
    var saved = store.get('state', null);
    if (validState(saved)) {
      /* A finished run should not reopen its old result: start a fresh board.
         A win that is still being continued (Keep going) and any in-progress
         board resume normally. */
      if (saved.over || (saved.won && !saved.keepGoing)) { newGame(false); return; }
      restore(saved, false);
      undosLeft = typeof saved.undos === 'number' && saved.undos >= 0 && saved.undos <= UNDO_MAX ? Math.floor(saved.undos) : UNDO_MAX;
      updateUndo();
      el.status.textContent = 'Score ' + UP.fmt.num(score) + '. Best ' + UP.fmt.num(best) + '.';
      return;
    }
    newGame(false);
  }

  /* ---------- events ---------- */
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', function () { newGame(true); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dir = null;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') dir = 'left';
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') dir = 'right';
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') dir = 'up';
    else if (k === 'ArrowDown' || k === 's' || k === 'S') dir = 'down';
    if (dir) { e.preventDefault(); input(dir); return; }
    if ((k === 'u' || k === 'U') && !e.repeat) { e.preventDefault(); undo(); }
  });

  var pointer = null;
  el.board.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointer = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  el.board.addEventListener('pointerup', function (e) {
    if (!pointer || pointer.id !== e.pointerId) return;
    var dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) input(dx > 0 ? 'right' : 'left');
    else input(dy > 0 ? 'down' : 'up');
  });
  el.board.addEventListener('pointercancel', function () { pointer = null; });

  if (window.ResizeObserver) new ResizeObserver(relayout).observe(el.tiles);
  else window.addEventListener('resize', relayout);

  load();
})();
