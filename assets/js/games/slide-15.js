/* 15-Puzzle · 1UP. No dependencies; talks only to window.UP + its own root.
   Rules: n×n tray (3×3 or 4×4) holding tiles 1..n²-1 and one gap. A move slides a tile adjacent to
   the gap into it. Goal: tiles 1..n²-1 in reading order, gap bottom-right.
   Arrow keys slide a tile in the pressed direction into the gap (so the gap moves the opposite way).
   Shuffles are random legal walks from solved and are verified with the inversion + blank-row rule:
   odd width -> inversions even; even width -> inversions + blank row (counted from bottom) odd.
   Best = fewest moves, saved per board size.
   Sources: https://en.wikipedia.org/wiki/15_puzzle · https://www.geeksforgeeks.org/check-instance-15-puzzle-solvable/ */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="slide-15"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('slide-15');
  var SIZES = [3, 4];
  var NAME = { 3: 'Eight-puzzle', 4: '15-Puzzle' };

  var el = {
    board: root.querySelector('[data-board]'),
    slots: root.querySelector('[data-slots]'),
    tiles: root.querySelector('[data-tiles]'),
    overlay: root.querySelector('[data-overlay]'),
    modes: root.querySelector('[data-modes]'),
    moves: root.querySelector('[data-moves]'),
    time: root.querySelector('[data-time]'),
    best: root.querySelector('[data-best]'),
    status: root.querySelector('[data-status]'),
    shuffle: root.querySelector('[data-shuffle]')
  };

  var size = 4, tiles = [], blank = 15, moves = 0, secs = 0, started = false, solved = false, lastNewBest = false;
  var tileEls = {}, cell = 0, gap = 8, resultToken = 0;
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
  function solvedTiles(n) {
    var a = [];
    for (var i = 1; i < n * n; i++) a.push(i);
    a.push(0);
    return a;
  }
  function isSolvedArr(a) {
    var last = a.length - 1;
    for (var i = 0; i < last; i++) if (a[i] !== i + 1) return false;
    return a[last] === 0;
  }
  function solvable(a, n) {
    var seq = [], blankPos = 0, i, j;
    for (i = 0; i < a.length; i++) {
      if (a[i] === 0) blankPos = i;
      else seq.push(a[i]);
    }
    var inv = 0;
    for (i = 0; i < seq.length; i++) for (j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) inv++;
    if (n % 2 === 1) return inv % 2 === 0;
    return (inv + (n - Math.floor(blankPos / n))) % 2 === 1;
  }
  function manhattan(a, n) {
    var sum = 0;
    for (var i = 0; i < a.length; i++) {
      var v = a[i];
      if (!v) continue;
      var g = v - 1;
      sum += Math.abs(Math.floor(i / n) - Math.floor(g / n)) + Math.abs((i % n) - (g % n));
    }
    return sum;
  }
  /* Random legal walk from solved, never undoing the previous step; reject solved, unsolvable
     (cannot happen from legal moves, checked anyway) and barely-scrambled results. */
  function makeShuffle(n) {
    var total = n * n, last = null;
    for (var tries = 0; tries < 60; tries++) {
      var a = solvedTiles(n), b = total - 1, prev = -1, steps = n === 4 ? 160 : 80, s;
      for (s = 0; s < steps; s++) {
        var r = Math.floor(b / n), c = b % n, opts = [], q, cand = [];
        if (r > 0) opts.push(b - n);
        if (r < n - 1) opts.push(b + n);
        if (c > 0) opts.push(b - 1);
        if (c < n - 1) opts.push(b + 1);
        for (q = 0; q < opts.length; q++) if (opts[q] !== prev) cand.push(opts[q]);
        if (!cand.length) cand = opts;
        var pick = cand[Math.floor(Math.random() * cand.length)];
        a[b] = a[pick]; a[pick] = 0; prev = b; b = pick;
      }
      last = a;
      if (isSolvedArr(a) || !solvable(a, n)) continue;
      if (manhattan(a, n) < (n === 4 ? 18 : 8)) continue;
      return a;
    }
    return last;
  }

  /* ---------- rendering ---------- */
  function measure() {
    gap = parseFloat(getComputedStyle(el.tiles).getPropertyValue('--s15-gap')) || 8;
    cell = Math.max(0, (el.tiles.clientWidth - gap * (size - 1)) / size);
  }
  function place(v, animate) {
    var t = tileEls[v], pos = tiles.indexOf(v), r = Math.floor(pos / size), c = pos % size;
    t.dataset.pos = String(pos);
    if (!animate) t.classList.add('no-anim');
    t.style.width = cell + 'px';
    t.style.height = cell + 'px';
    t.style.fontSize = Math.max(12, Math.round(cell * (v > 9 ? 0.4 : 0.46))) + 'px';
    t.style.translate = (c * (cell + gap)) + 'px ' + (r * (cell + gap)) + 'px';
    if (!animate) { void t.offsetWidth; t.classList.remove('no-anim'); }
  }
  function relayout() {
    measure();
    for (var v = 1; v < size * size; v++) if (tileEls[v]) place(v, false);
  }
  function build() {
    var total = size * size, i, v;
    el.board.style.setProperty('--n', String(size));
    el.slots.replaceChildren();
    el.tiles.replaceChildren();
    tileEls = {};
    var frag = document.createDocumentFragment();
    for (i = 0; i < total; i++) frag.appendChild(document.createElement('i'));
    el.slots.appendChild(frag);
    frag = document.createDocumentFragment();
    for (v = 1; v < total; v++) {
      var t = document.createElement('div');
      t.className = 's15-tile';
      t.dataset.v = String(v);
      t.textContent = String(v);
      tileEls[v] = t;
      frag.appendChild(t);
    }
    el.tiles.appendChild(frag);
    el.board.setAttribute('aria-label', NAME[size] + ' board, ' + size + ' by ' + size + '. Use the arrow keys to move the gap, or click a tile beside the gap.');
    measure();
    for (v = 1; v < total; v++) place(v, false);
  }
  function paintTime() { el.time.textContent = UP.fmt.time(secs); }
  function paintHud(bump) {
    var b = bestFor(size);
    el.moves.textContent = UP.fmt.num(moves);
    paintTime();
    el.best.textContent = b ? UP.fmt.num(b) : '–';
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
    store.set('state', { size: size, tiles: tiles.slice(), moves: moves, secs: secs, nb: lastNewBest });
  }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }

  /* ---------- game flow ---------- */
  function showWin(silent, newBest) {
    var tok = ++resultToken;
    var d = size + '×' + size, best = bestFor(size), t = UP.fmt.time(secs);
    var text = 'Solved in ' + plural(moves, 'move') + ' and ' + t + '. ' + (newBest ? 'New best for ' + d + '.' : 'Best for ' + d + ' is ' + best + '.');
    if (!silent) UP.sfx('win');
    UP.result({
      mount: el.overlay,
      kicker: d + ' solved',
      title: 'Tiles in order.',
      text: text,
      stats: [['Moves', String(moves)], ['Time', t], ['Best', String(best)]],
      actions: [
        { id: 'again', label: 'Shuffle again', kind: 'primary' },
        { id: 'look', label: 'View board', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') shuffle(size, true);
      else focusBoard();
    });
  }

  function shuffle(n, fromUser) {
    clearResult();
    size = n;
    tiles = makeShuffle(n);
    blank = tiles.indexOf(0);
    moves = 0;
    secs = 0;
    started = false;
    solved = false;
    build();
    paintHud(false);
    save();
    el.status.textContent = 'New ' + n + '×' + n + ' puzzle shuffled. ' + (n * n - 1) + ' tiles.';
    if (fromUser) {
      UP.sfx('tap');
      focusBoard();
    }
  }

  function moveGap(dr, dc) {
    if (solved || overlayOpen()) return false;
    var gr = Math.floor(blank / size), gc = blank % size, tr = gr + dr, tc = gc + dc;
    if (tr < 0 || tr >= size || tc < 0 || tc >= size) return false;
    var ti = tr * size + tc, v = tiles[ti];
    tiles[blank] = v;
    tiles[ti] = 0;
    blank = ti;
    moves++;
    started = true;
    place(v, true);
    UP.sfx('move');
    if (isSolvedArr(tiles)) {
      solved = true;
      started = false;
      var prev = bestFor(size), nb = !prev || moves < prev;
      lastNewBest = nb;
      if (nb) bests[size] = moves;
      paintHud(false);
      save();
      el.status.textContent = 'Solved in ' + plural(moves, 'move') + ' and ' + UP.fmt.time(secs) + '.';
      showWin(false, nb);
      return true;
    }
    paintHud(true);
    save();
    el.status.textContent = 'Tile ' + v + ' moved. ' + plural(moves, 'move') + ', ' + UP.fmt.time(secs) + '.';
    return true;
  }

  function moveTile(v) {
    if (solved || overlayOpen() || !v) return;
    var pos = tiles.indexOf(v);
    if (pos < 0) return;
    var dr = Math.floor(pos / size) - Math.floor(blank / size), dc = (pos % size) - (blank % size);
    if (Math.abs(dr) + Math.abs(dc) !== 1) return;
    moveGap(dr, dc);
  }

  function validState(s) {
    if (!s || typeof s !== 'object') return false;
    var n = s.size, i;
    if (SIZES.indexOf(n) < 0) return false;
    if (!Array.isArray(s.tiles) || s.tiles.length !== n * n) return false;
    var seen = new Array(n * n).fill(false), hasBlank = false;
    for (i = 0; i < s.tiles.length; i++) {
      var v = s.tiles[i];
      if (typeof v !== 'number' || v !== Math.floor(v) || v < 0 || v >= n * n || seen[v]) return false;
      seen[v] = true;
      if (v === 0) hasBlank = true;
    }
    if (!hasBlank || !solvable(s.tiles, n)) return false;
    if (typeof s.moves !== 'number' || !isFinite(s.moves) || s.moves < 0 || s.moves !== Math.floor(s.moves)) return false;
    if (typeof s.secs !== 'number' || !isFinite(s.secs) || s.secs < 0) return false;
    return true;
  }

  function load() {
    var saved = store.get('state', null);
    if (validState(saved)) {
      size = saved.size;
      tiles = saved.tiles.slice();
      blank = tiles.indexOf(0);
      moves = saved.moves;
      secs = Math.floor(saved.secs);
      solved = isSolvedArr(tiles);
      lastNewBest = solved && !!saved.nb;
      started = moves > 0 && !solved;
      build();
      paintHud(false);
      el.status.textContent = size + '×' + size + ' puzzle. ' + plural(moves, 'move') + ', ' + UP.fmt.time(secs) + '.';
      if (solved) {
        if (!bestFor(size) || moves < bestFor(size)) { bests[size] = moves; store.set('best', bests); }
        showWin(true, lastNewBest);
      }
      return;
    }
    var n = saved && SIZES.indexOf(saved.size) >= 0 ? saved.size : store.get('size', 4);
    shuffle(SIZES.indexOf(n) >= 0 ? n : 4, false);
  }

  /* ---------- events ---------- */
  el.tiles.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.s15-tile') : null;
    if (!t || !el.tiles.contains(t)) return;
    moveTile(Number(t.dataset.v));
  });

  el.modes.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-size]') : null;
    if (!b) return;
    var n = Number(b.dataset.size);
    if (n === size) return;
    shuffle(n, true);
  });
  el.shuffle.addEventListener('click', function () { shuffle(size, true); });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dr = 0, dc = 0;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') dc = 1;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') dc = -1;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') dr = 1;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') dr = -1;
    if (dr || dc) { e.preventDefault(); moveGap(dr, dc); return; }
    if ((k === 'r' || k === 'R') && !e.repeat) { e.preventDefault(); shuffle(size, true); }
  });

  /* one clock for the page: runs only while a game is live and the tab is visible */
  setInterval(function () {
    if (!started || solved || document.hidden) return;
    secs++;
    paintTime();
    save();
  }, 1000);

  if (window.ResizeObserver) new ResizeObserver(relayout).observe(el.tiles);
  else window.addEventListener('resize', relayout);

  load();
})();
