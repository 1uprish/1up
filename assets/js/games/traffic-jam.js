/* Traffic Jam · 1UP. Sliding-block puzzle on a 6x6 car park.
   Cars occupy 2 or 3 squares and slide only along their own axis (horizontal cars left/right,
   vertical cars up/down) without passing through each other. The red car starts in the middle
   row (row 3) and is freed when its front reaches the exit on the right edge (column 6).
   One slide of one car counts as one move. All 30 levels were generated and checked with BFS
   for a shortest solution (par). Reference: https://en.wikipedia.org/wiki/Rush_Hour_(puzzle)
   Undo is capped at 3 per level via UP.undoUi. Level, positions, history and undos persist. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="traffic-jam"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('traffic-jam');
  var UNDO_MAX = UP.UNDO_MAX || 3, N = 6, DATA_URL = '/assets/data/traffic-jam.json';
  var el = {
    level: root.querySelector('[data-level]'), moves: root.querySelector('[data-tj-moves]'), solved: root.querySelector('[data-tj-solved]'),
    undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-new]'), board: root.querySelector('[data-board]'),
    cells: root.querySelector('[data-cells]'), cars: root.querySelector('[data-cars]'), overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]')
  };
  var data = null, P = null, S = null, selCar = -1, cur = 0, solved = {}, best = {}, cellEls = [], carEls = [], drag = null, resultToken = 0;

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function solvedCount() { return Object.keys(solved).length; }
  function carName(i) { return i === 0 ? 'Red' : String.fromCharCode(64 + i); }
  function save() { if (S) store.set('state', S); }

  /* ---------- rules ---------- */
  function occGrid(ignore) {
    var occ = new Int8Array(N * N).fill(-1);
    for (var i = 0; i < P.c.length; i++) {
      if (i === ignore) continue;
      var c = P.c[i], pr = S.pos[i][0], pc = S.pos[i][1];
      for (var k = 0; k < c[2]; k++) occ[(c[3] ? pr + k : pr) * N + (c[3] ? pc : pc + k)] = i;
    }
    return occ;
  }
  function canPlace(i, r, c) {
    var car = P.c[i], len = car[2], o = car[3];
    if (r < 0 || c < 0 || r + (o ? len - 1 : 0) >= N || c + (o ? 0 : len - 1) >= N) return false;
    var occ = occGrid(i);
    for (var k = 0; k < len; k++) if (occ[(o ? r + k : r) * N + (o ? c : c + k)] !== -1) return false;
    return true;
  }
  function carAt(r, c) {
    for (var i = 0; i < P.c.length; i++) {
      var car = P.c[i], pr = S.pos[i][0], pc = S.pos[i][1];
      if (car[3] === 0) { if (r === pr && c >= pc && c < pc + car[2]) return i; }
      else if (c === pc && r >= pr && r < pr + car[2]) return i;
    }
    return -1;
  }
  function freeRange(i) {
    var car = P.c[i], o = car[3], pr = S.pos[i][0], pc = S.pos[i][1], neg = 0, pos = 0;
    while (canPlace(i, o ? pr - neg - 1 : pr, o ? pc : pc - neg - 1)) neg++;
    while (canPlace(i, o ? pr + pos + 1 : pr, o ? pc : pc + pos + 1)) pos++;
    return { neg: neg, pos: pos };
  }

  /* ---------- persistence ---------- */
  function validPositions(pos, lvl) {
    var cars = data.levels[lvl].c;
    if (!Array.isArray(pos) || pos.length !== cars.length) return false;
    var occ = new Int8Array(N * N).fill(-1), i, k;
    for (i = 0; i < cars.length; i++) {
      var p = pos[i], car = cars[i];
      if (!Array.isArray(p) || p.length !== 2) return false;
      var r = p[0], c = p[1];
      if (typeof r !== 'number' || typeof c !== 'number' || r !== Math.floor(r) || c !== Math.floor(c)) return false;
      if (car[3] === 0 && r !== car[0]) return false;
      if (car[3] === 1 && c !== car[1]) return false;
      if (r < 0 || c < 0 || r + (car[3] ? car[2] - 1 : 0) >= N || c + (car[3] ? 0 : car[2] - 1) >= N) return false;
      for (k = 0; k < car[2]; k++) { var idx = (car[3] ? r + k : r) * N + (car[3] ? c : c + k); if (occ[idx] !== -1) return false; occ[idx] = i; }
    }
    return true;
  }
  function validState(s) {
    if (!s || typeof s.lvl !== 'number' || s.lvl < 0 || s.lvl >= data.levels.length || s.lvl !== Math.floor(s.lvl)) return false;
    if (!validPositions(s.pos, s.lvl) || !Array.isArray(s.hist)) return false;
    if (typeof s.moves !== 'number' || s.moves < 0 || s.moves !== Math.floor(s.moves)) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX || s.undos !== Math.floor(s.undos)) return false;
    return true;
  }

  /* ---------- rendering ---------- */
  function buildCells() {
    el.cells.replaceChildren(); cellEls = [];
    for (var i = 0; i < N * N; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'tj-cell'; b.setAttribute('data-tj-cell', String(i)); b.setAttribute('role', 'gridcell');
      b.addEventListener('click', (function (idx) { return function (e) { if (e.detail === 0) cellActivate(idx); }; })(i));
      el.cells.appendChild(b); cellEls.push(b);
    }
  }
  function buildCars() {
    el.cars.replaceChildren(); carEls = [];
    for (var i = 0; i < P.c.length; i++) {
      var car = P.c[i], d = document.createElement('div');
      d.className = 'tj-car ' + (i === 0 ? 'tj-car--red' : 'tj-car--c' + ((i - 1) % 7)) + (car[3] ? ' tj-car--v' : ' tj-car--h');
      d.textContent = i === 0 ? 'EXIT' : carName(i);
      el.cars.appendChild(d); carEls.push(d);
    }
  }
  function carXY(i, r, c) {
    var car = P.c[i], len = car[2];
    return car[3]
      ? 'translate(' + (c * 100) + '%, ' + (r / len * 100) + '%)'
      : 'translate(' + (c / len * 100) + '%, ' + (r * 100) + '%)';
  }
  function placeCar(i, r, c) {
    var car = P.c[i], d = carEls[i];
    d.style.width = ((car[3] ? 1 : car[2]) / N * 100) + '%';
    d.style.height = ((car[3] ? car[2] : 1) / N * 100) + '%';
    d.style.transform = carXY(i, r, c);
  }
  function paint() {
    if (!S || !P) return;
    var i;
    el.moves.textContent = String(S.moves);
    el.solved.textContent = solvedCount() + '/' + data.levels.length;
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, false);
    for (i = 0; i < P.c.length; i++) {
      placeCar(i, S.pos[i][0], S.pos[i][1]);
      carEls[i].classList.toggle('is-sel', i === selCar);
      carEls[i].classList.remove('is-drag');
    }
    for (i = 0; i < N * N; i++) {
      cellEls[i].tabIndex = i === cur ? 0 : -1;
      cellEls[i].className = 'tj-cell' + (i === cur ? ' is-cur' : '');
      var r = Math.floor(i / N), c = i % N, car = carAt(r, c);
      cellEls[i].setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + (car < 0 ? 'empty' : (car === 0 ? 'red car, the one to free' : 'car ' + carName(car))));
    }
    var opts = el.level.options;
    for (i = 0; i < opts.length; i++) opts[i].textContent = 'Level ' + (i + 1) + (solved[i] ? ' ✓' : '');
    el.level.value = String(S.lvl);
  }
  function focusCell(i) { if (cellEls[i]) { try { cellEls[i].focus({ preventScroll: true }); } catch (e) { cellEls[i].focus(); } } }

  /* ---------- game flow ---------- */
  function newLevel(lvl) {
    clearResult();
    lvl = Math.max(0, Math.min(data.levels.length - 1, lvl));
    P = data.levels[lvl];
    S = { v: 1, lvl: lvl, pos: P.c.map(function (c) { return [c[0], c[1]]; }), moves: 0, hist: [], undos: UNDO_MAX, done: false, dismissed: false };
    selCar = -1; cur = 0; drag = null;
    buildCars(); save(); paint();
    setStatus('Level ' + (lvl + 1) + '. Drag a car along its lane, or select one and use the arrow keys.');
  }

  function finish(loaded) {
    var lvl = S.lvl, par = P.d, isBest = false;
    if (!loaded) {
      solved[lvl] = 1; store.set('solved', Object.keys(solved).map(Number));
      if (best[lvl] === undefined || S.moves < best[lvl]) { best[lvl] = S.moves; isBest = true; store.set('best', best); }
      save(); paint(); UP.sfx('win');
    }
    var b = best[lvl] === undefined ? S.moves : best[lvl], last = lvl >= data.levels.length - 1, beat = S.moves <= par;
    setStatus('Level ' + (lvl + 1) + ' cleared in ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Level ' + (lvl + 1) + ' cleared',
      title: 'Car freed.',
      text: 'Solved in ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '. ' + (beat ? 'Par is ' + par + ', so you matched or beat it.' : 'Par is ' + par + '.') + (isBest ? ' New best for this level.' : ''),
      stats: [['Moves', String(S.moves)], ['Best', String(b)], ['Solved', solvedCount() + ' of ' + data.levels.length]],
      actions: [
        { id: last ? 'first' : 'next', label: last ? 'Back to level 1' : 'Next level', kind: 'primary' },
        { id: 'close', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') newLevel(lvl + 1);
      else if (id === 'first') newLevel(0);
      else { S.dismissed = true; save(); focusCell(cur); }
    });
  }

  function slide(car, nr, nc) {
    if (!S || S.done || overlayOpen()) return false;
    var c = P.c[car], pr = S.pos[car][0], pc = S.pos[car][1];
    if (nr === pr && nc === pc) return false;
    if (c[3] === 0 && nr !== pr) return false;
    if (c[3] === 1 && nc !== pc) return false;
    if (!canPlace(car, nr, nc)) return false;
    var snap = { pos: S.pos.map(function (p) { return p.slice(); }), moves: S.moves };
    S.pos[car] = [nr, nc]; S.moves++;
    S.hist.push(snap); if (S.hist.length > 12) S.hist.shift();
    selCar = car; cur = nr * N + nc;
    UP.sfx('move'); save();
    if (S.pos[0][1] === 4) { S.done = true; paint(); finish(false); return true; }
    paint();
    setStatus('Car ' + carName(car) + ' moved. ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '.');
    return true;
  }

  function cellActivate(idx) {
    if (!S || overlayOpen()) return;
    var r = Math.floor(idx / N), c = idx % N, car = carAt(r, c);
    cur = idx;
    if (car < 0) { selCar = -1; paint(); setStatus('Empty square. Select a car to slide it.'); return; }
    if (selCar === car) { selCar = -1; paint(); UP.sfx('tap'); setStatus('Car ' + carName(car) + ' deselected.'); return; }
    selCar = car; paint(); UP.sfx('tap');
    setStatus('Car ' + carName(car) + ' selected. ' + (P.c[car][3] === 0 ? 'Use left and right' : 'Use up and down') + ' to slide it.');
  }

  function undo() {
    if (!S) return;
    if (S.undos <= 0) { setStatus('No undos left for this level (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length) return;
    clearResult();
    S.undos--;
    var snap = S.hist.pop();
    S.pos = snap.pos.map(function (p) { return p.slice(); }); S.moves = snap.moves; S.done = false; S.dismissed = false; selCar = -1;
    UP.sfx('tap'); save(); paint();
    setStatus('Slide undone. ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left.');
    focusCell(cur);
  }

  function restart() { if (!data) return; UP.sfx('tap'); newLevel(S ? S.lvl : 0); focusCell(cur); }

  /* ---------- load ---------- */
  function load() {
    var sv = store.get('solved', []); solved = {};
    if (Array.isArray(sv)) sv.forEach(function (x) { if (typeof x === 'number' && x >= 0 && x < data.levels.length) solved[x] = 1; });
    var bv = store.get('best', {}); best = {};
    if (bv && typeof bv === 'object') Object.keys(bv).forEach(function (k) { var x = Number(k), m = Number(bv[k]); if (x >= 0 && x < data.levels.length && isFinite(m) && m >= 0) best[x] = Math.floor(m); });
    el.level.replaceChildren();
    data.levels.forEach(function (p, i) { var o = document.createElement('option'); o.value = String(i); o.textContent = 'Level ' + (i + 1); el.level.appendChild(o); });
    var s = store.get('state', null);
    if (validState(s)) {
      S = { v: 1, lvl: s.lvl, pos: s.pos.map(function (p) { return [p[0], p[1]]; }), moves: Math.floor(s.moves), hist: [], undos: Math.floor(s.undos), done: false, dismissed: !!s.dismissed };
      for (var k = 0; k < s.hist.length; k++) {
        var h = s.hist[k];
        if (h && validPositions(h.pos, s.lvl) && typeof h.moves === 'number' && h.moves >= 0) S.hist.push({ pos: h.pos.map(function (p) { return [p[0], p[1]]; }), moves: Math.floor(h.moves) });
      }
      if (S.hist.length > 12) S.hist = S.hist.slice(-12);
      P = data.levels[S.lvl]; selCar = -1; cur = 0;
      buildCars();
      if (S.pos[0][1] === 4) {
        S.done = true; paint();
        if (!S.dismissed) finish(true);
        else setStatus('Level ' + (S.lvl + 1) + ' cleared in ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '.');
        return;
      }
      paint();
      setStatus('Level ' + (S.lvl + 1) + ' restored. ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + ' so far.');
      return;
    }
    newLevel(0);
  }

  /* ---------- pointer: select and drag cars ---------- */
  function cellFromEvent(e) {
    var rect = el.board.getBoundingClientRect();
    var col = Math.floor((e.clientX - rect.left) / (rect.width / N)), row = Math.floor((e.clientY - rect.top) / (rect.height / N));
    return [Math.max(0, Math.min(N - 1, row)), Math.max(0, Math.min(N - 1, col))];
  }
  el.board.addEventListener('pointerdown', function (e) {
    if (!S || S.done || overlayOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var rc = cellFromEvent(e), car = carAt(rc[0], rc[1]);
    if (car < 0) { if (selCar >= 0) { selCar = -1; paint(); setStatus('Selection cleared.'); } return; }
    selCar = car; cur = rc[0] * N + rc[1]; paint();
    var rng = freeRange(car), rect = el.board.getBoundingClientRect();
    drag = { car: car, id: e.pointerId, x0: e.clientX, y0: e.clientY, off: 0, neg: rng.neg, pos: rng.pos, cell: rect.width / N, start: S.pos[car].slice(), axis: P.c[car][3] };
    try { el.board.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  el.board.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var delta = drag.axis === 0 ? e.clientX - drag.x0 : e.clientY - drag.y0;
    var off = Math.max(-drag.neg, Math.min(drag.pos, Math.round(delta / drag.cell)));
    if (off === drag.off) return;
    drag.off = off;
    var ce = carEls[drag.car];
    if (drag.axis === 0) ce.style.transform = carXY(drag.car, drag.start[0], drag.start[1] + off);
    else ce.style.transform = carXY(drag.car, drag.start[0] + off, drag.start[1]);
    ce.classList.add('is-drag');
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    try { el.board.releasePointerCapture(e.pointerId); } catch (err) {}
    if (carEls[d.car]) carEls[d.car].classList.remove('is-drag');
    if (e.type === 'pointerup' && d.off !== 0) {
      var nr = d.axis === 1 ? d.start[0] + d.off : d.start[0], nc = d.axis === 0 ? d.start[1] + d.off : d.start[1];
      if (slide(d.car, nr, nc)) return;
    }
    paint();
    if (e.type === 'pointerup' && d.off === 0) setStatus('Car ' + carName(d.car) + ' selected. ' + (d.axis === 0 ? 'Use left and right' : 'Use up and down') + ' to slide it, or drag it along its lane.');
  }
  el.board.addEventListener('pointerup', endDrag);
  el.board.addEventListener('pointercancel', endDrag);

  /* ---------- buttons + keyboard ---------- */
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', restart);
  el.level.addEventListener('change', function () { var v = Number(el.level.value); if (isFinite(v) && data && (!S || v !== S.lvl)) { UP.sfx('tap'); newLevel(v); focusCell(cur); } });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dr = 0, dc = 0;
    if (k === 'ArrowLeft') dc = -1; else if (k === 'ArrowRight') dc = 1; else if (k === 'ArrowUp') dr = -1; else if (k === 'ArrowDown') dr = 1;
    if (dr || dc) {
      e.preventDefault();
      if (overlayOpen()) return;
      if (selCar >= 0) {
        var car = P.c[selCar], pr = S.pos[selCar][0], pc = S.pos[selCar][1];
        if ((car[3] === 0 && dc !== 0) || (car[3] === 1 && dr !== 0)) {
          if (slide(selCar, pr + dr, pc + dc)) return;
          UP.sfx('bad'); setStatus('Blocked. Car ' + carName(selCar) + ' cannot move that way.');
          return;
        }
        selCar = -1;
      }
      var r = Math.max(0, Math.min(N - 1, Math.floor(cur / N) + dr)), c = Math.max(0, Math.min(N - 1, cur % N + dc));
      cur = r * N + c; paint(); focusCell(cur);
      return;
    }
    if (k === 'Enter' || k === ' ') {
      if (t && t.classList && t.classList.contains('tj-cell')) return; // native activation
      if (!overlayOpen()) { e.preventDefault(); cellActivate(cur); }
      return;
    }
    if (k === 'Escape') { if (selCar >= 0) { selCar = -1; paint(); setStatus('Selection cleared.'); } return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); restart(); }
  });

  window.__tj = {
    get state() { return S; }, get puzzle() { return P; }, get data() { return data; }, get sel() { return selCar; },
    slide: slide, undo: undo, newLevel: newLevel, restart: restart, cellActivate: cellActivate, canPlace: canPlace, freeRange: freeRange
  };

  buildCells();
  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); }).then(function (d) {
    if (!d || !Array.isArray(d.levels) || !d.levels.length) throw new Error('bad data');
    data = d; load();
  }).catch(function () {
    setStatus('The level file could not be loaded. Check your connection and reload the page.');
  });
})();
