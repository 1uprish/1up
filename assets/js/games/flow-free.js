(function () {
  'use strict';
  var root = document.querySelector('[data-game="flow-free"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('flow-free');
  var COLORS = ['#e3b64a', '#8fae5f', '#7f9dca', '#a988c0', '#e0855a', '#6fb8ae', '#e9a3b0', '#c9c4b6'];
  var GLYPHS = ['◆', '●', '▲', '■', '★', '✦', '✚', '✿'];
  var el = { filled: root.querySelector('[data-ff-filled]'), pairs: root.querySelector('[data-ff-pairs]'), time: root.querySelector('[data-ff-time]'), best: root.querySelector('[data-ff-best]'), board: root.querySelector('[data-ff-board]'), overlay: root.querySelector('[data-ff-overlay]'), status: root.querySelector('[data-ff-status]'), segs: Array.prototype.slice.call(root.querySelectorAll('[data-ff-size]')), restart: root.querySelector('[data-ff-restart]'), newBtn: root.querySelector('[data-ff-new]'), sel: root.querySelector('[data-ff-level]') };
  var S = null, selColor = -1, drawing = false, runSince = 0, tick = 0;
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function adj(a, b, n) { var r1 = Math.floor(a / n), c1 = a % n, r2 = Math.floor(b / n), c2 = b % n; return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1; }
  function makePuzzle(n, seed) {
    var rnd = rng(seed), total = n * n, path = [], r, c, i;
    for (r = 0; r < n; r++) { if (r % 2 === 0) for (c = 0; c < n; c++) path.push(r * n + c); else for (c = n - 1; c >= 0; c--) path.push(r * n + c); }
    // 2-opt randomisation: reverse segment i+1..j when edges (i,i+1) and (j,j+1) can be swapped
    for (var it = 0; it < n * n * 12; it++) {
      var i1 = Math.floor(rnd() * (total - 3)), j1 = i1 + 2 + Math.floor(rnd() * (total - 2 - i1));
      if (j1 >= total - 1) continue;
      if (adj(path[i1], path[j1], n) && adj(path[i1 + 1], path[j1 + 1], n)) {
        var seg = path.slice(i1 + 1, j1 + 1).reverse(); for (var k = 0; k < seg.length; k++) path[i1 + 1 + k] = seg[k];
      }
    }
    var colors = n, segs = [], minLen = 3, remaining = total;
    var cuts = [0];
    for (i = 1; i < colors; i++) { var maxCut = total - (colors - i) * minLen, minCut = cuts[i - 1] + minLen; var cut = minCut + Math.floor(rnd() * Math.max(1, maxCut - minCut + 1)); cuts.push(cut); }
    cuts.push(total);
    for (i = 0; i < colors; i++) segs.push(path.slice(cuts[i], cuts[i + 1]));
    var sol = new Array(total).fill(-1);
    segs.forEach(function (s, ci) { s.forEach(function (cell) { sol[cell] = ci; }); });
    var ends = segs.map(function (s) { return [s[0], s[s.length - 1]]; });
    return { n: n, seed: seed, sol: sol, segs: segs, ends: ends, paths: segs.map(function () { return []; }), moves: 0, elapsed: 0, started: false, done: false };
  }
  function fresh(n) { return makePuzzle(n, Math.floor(Math.random() * 1e9) + 1); }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || [5, 6, 7].indexOf(s.n) < 0 || !Array.isArray(s.sol) || s.sol.length !== s.n * s.n || !Array.isArray(s.ends) || !s.ends.length || !Array.isArray(s.paths)) return false;
    if (s.paths.length !== s.ends.length) return false;
    for (var i = 0; i < s.sol.length; i++) if (typeof s.sol[i] !== 'number' || s.sol[i] < 0 || s.sol[i] >= s.ends.length) return false;
    return true;
  }
  function load() {
    var s = store.get('state', null);
    if (valid(s)) S = s; else S = fresh(5);
  }
  function now() { return performance.now ? performance.now() : Date.now(); }
  function elapsed() { return S.elapsed + (runSince ? now() - runSince : 0); }
  function fmt(ms) { return UP.fmt.time(Math.floor(ms / 1000)); }
  function bestKey(n) { return 'best' + n; }
  function getBest(n) { var v = Number(store.get(bestKey(n), 0)); return v > 0 ? v : null; }
  function setStatus(t) { el.status.textContent = t || ''; }
  function colorAt(cell) { for (var i = 0; i < S.paths.length; i++) if (S.paths[i].indexOf(cell) !== -1) return i; return -1; }
  function pathComplete(c) { var p = S.paths[c], e = S.ends[c]; if (p.length < 2) return false; var a = p[0], b = p[p.length - 1]; return (a === e[0] && b === e[1]) || (a === e[1] && b === e[0]); }
  function filledCount() { var seen = {}, c = 0; S.paths.forEach(function (p) { p.forEach(function (x) { if (!seen[x]) { seen[x] = 1; c++; } }); }); return c; }
  function completeCount() { var c = 0; for (var i = 0; i < S.paths.length; i++) if (pathComplete(i)) c++; return c; }
  function paintHud() {
    el.filled.textContent = filledCount() + '/' + (S.n * S.n); el.pairs.textContent = completeCount() + '/' + S.paths.length; el.time.textContent = fmt(elapsed());
    var b = getBest(S.n); el.best.textContent = b === null ? '\u2013' : fmt(b);
    el.restart.disabled = !!S.done;
    el.segs.forEach(function (btn) { var on = Number(btn.getAttribute('data-ff-size')) === S.n; btn.classList.toggle('is-on', on); btn.setAttribute('aria-pressed', String(on)); });
    if (el.sel) el.sel.value = String(S.n);
  }
  function paintBoard() {
    el.board.style.gridTemplateColumns = 'repeat(' + S.n + ', minmax(0, 1fr))';
    el.board.setAttribute('aria-label', 'Flow Free board, ' + S.n + ' by ' + S.n);
    el.board.replaceChildren();
    var owner = new Array(S.n * S.n).fill(-1), head = {};
    S.paths.forEach(function (p, ci) { p.forEach(function (c, k) { owner[c] = ci; if (k === p.length - 1) head[ci] = c; }); });
    for (var i = 0; i < S.n * S.n; i++) {
      (function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ff-cell'; b.setAttribute('data-ff-i', String(k)); b.setAttribute('role', 'gridcell');
        var isEnd = -1; S.ends.forEach(function (e, ci) { if (e[0] === k || e[1] === k) isEnd = ci; });
        var ci = owner[k];
        if (ci !== -1) { b.classList.add('is-path'); b.style.background = COLORS[ci % COLORS.length]; b.textContent = GLYPHS[ci % GLYPHS.length]; if (head[ci] === k) b.classList.add('is-head'); if (pathComplete(ci)) b.classList.add('is-done'); }
        if (isEnd !== -1) { b.classList.add('is-dot'); if (ci === -1) { b.style.background = COLORS[isEnd % COLORS.length]; b.textContent = GLYPHS[isEnd % GLYPHS.length]; } }
        b.setAttribute('aria-label', 'Row ' + (Math.floor(k / S.n) + 1) + ', column ' + (k % S.n + 1) + (isEnd !== -1 ? ', ' + ['gold', 'green', 'blue', 'purple', 'orange', 'teal', 'pink', 'stone'][isEnd % 8] + ' dot' : ci !== -1 ? ', ' + ['gold', 'green', 'blue', 'purple', 'orange', 'teal', 'pink', 'stone'][ci % 8] + ' path' : ', empty'));
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); cellDown(k); });
        b.addEventListener('pointerenter', function () { if (drawing) cellEnter(k); });
        b.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); cellDown(k); drawing = false; });
        el.board.appendChild(b);
      })(i);
    }
  }
  function paint() { paintHud(); paintBoard(); }
  function startTimer() { if (!S.started) { S.started = true; runSince = now(); } }
  function stopTimer() { if (runSince) { S.elapsed = elapsed(); runSince = 0; } }
  function cellDown(k) {
    if (!S || S.done) return;
    var endColor = -1; S.ends.forEach(function (e, ci) { if (e[0] === k || e[1] === k) endColor = ci; });
    if (endColor !== -1 && endColor === selColor) {
      var cp = S.paths[selColor];
      var closing = cp.length >= 2 && k !== cp[0] && k !== cp[cp.length - 1];
      if (closing) { extendTo(k); return; }
      if (cp.length) { startTimer(); S.paths[selColor] = [k]; selColor = endColor; drawing = true; UP.sfx('tap'); save(); paint(); setStatus('Drawing colour ' + (endColor + 1) + '. Old path cleared.'); return; }
    }
    if (endColor !== -1) {
      startTimer(); S.paths[endColor] = [k]; selColor = endColor; drawing = true; S.moves++; UP.sfx('tap'); save(); paint(); setStatus('Drawing colour ' + (endColor + 1) + '.');
      return;
    }
    if (selColor >= 0 && S.paths[selColor].length) {
      var hp = S.paths[selColor], hd = hp[hp.length - 1];
      if (k !== hd) { extendTo(k); if (selColor >= 0) drawing = true; return; }
      drawing = true; return;
    }
    drawing = false;
  }
  function cellEnter(k) {
    if (!S || S.done || selColor < 0 || !drawing) return;
    extendTo(k);
  }
  function extendTo(k) {
    var c = selColor, p = S.paths[c], head = p[p.length - 1];
    if (k === head) return;
    if (p.length >= 2 && k === p[p.length - 2]) { startTimer(); p.pop(); UP.sfx('tap'); save(); paint(); return; }
    if (!adj(head, k, S.n)) return;
    if (p.indexOf(k) !== -1) return;
    var own = colorAt(k);
    if (own !== -1) return;
    var otherEnd = false;
    S.ends.forEach(function (en, ci) { if (ci !== c && (en[0] === k || en[1] === k)) otherEnd = true; });
    if (otherEnd) return;
    var e = S.ends[c];
    if (k === e[0] || k === e[1]) {
      if (p[0] === e[0] || p[0] === e[1]) { /* closing back onto start dot: only allow if it is the other dot */ }
      if (p.length < 2) return;
      // must be the opposite endpoint to the start
      if (p[0] === k) return;
    }
    startTimer(); p.push(k); UP.sfx('ok'); save();
    if (k === e[0] || k === e[1]) { selColor = -1; drawing = false; }
    paint();
    if (filledCount() === S.n * S.n && completeCount() === S.paths.length) return win();
    setStatus(filledCount() + ' of ' + (S.n * S.n) + ' squares filled · ' + completeCount() + ' of ' + S.paths.length + ' pairs connected.');
  }
  function win() {
    stopTimer(); S.done = true; S.closed = false; save(); paintHud();
    var prev = getBest(S.n), isBest = prev === null || S.elapsed < prev; if (isBest) store.set(bestKey(S.n), Math.max(1, Math.round(S.elapsed)));
    UP.sfx('win'); setStatus('Solved! All pairs connected and every square filled.');
    var secs = fmt(S.elapsed);
    UP.result({ mount: el.overlay, kicker: S.n + '×' + S.n + ' puzzle', title: 'Flow complete.', text: (isBest ? 'New best time! ' : 'Best: ' + fmt(prev) + '. ') + 'Every pair connected and all ' + (S.n * S.n) + ' squares filled.', stats: [['Time', secs], ['Best time', isBest ? secs : fmt(prev)], ['Pairs', String(S.paths.length)], ['Grid', S.n + '×' + S.n]], actions: [{ id: 'again', label: 'New puzzle', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newPuzzle(S.n); else { S.closed = true; save(); el.overlay.replaceChildren(); paintHud(); } });
  }
  function newPuzzle(n) { S = fresh(n); selColor = -1; drawing = false; runSince = 0; el.overlay.replaceChildren(); save(); paint(); setStatus('Tap a dot and trace a path to its twin.'); }
  function restart() { if (!S || S.done) return; S.paths = S.ends.map(function () { return []; }); S.moves = 0; selColor = -1; drawing = false; save(); paint(); setStatus('Board cleared. Tap a dot to start.'); }
  el.segs.forEach(function (b) { b.addEventListener('click', function () { var n = Number(b.getAttribute('data-ff-size')); if (n !== S.n) { UP.sfx('tap'); newPuzzle(n); } }); });
  if (el.sel) el.sel.addEventListener('change', function () { var n = Number(el.sel.value); if (n && n !== S.n) { UP.sfx('tap'); newPuzzle(n); } });
  el.restart.addEventListener('click', function () { UP.sfx('tap'); restart(); });
  el.newBtn.addEventListener('click', function () { UP.sfx('tap'); newPuzzle(S.n); });
  document.addEventListener('pointerup', function () { drawing = false; });
  window.addEventListener('pagehide', function () { if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } else if (!document.hidden && S && S.started && !S.done && !runSince) runSince = now(); });
  setInterval(function () { if (S && runSince) el.time.textContent = fmt(elapsed()); }, 500);
  window.__ff = { get state() { return S; }, down: cellDown, enter: cellEnter, extend: extendTo, newPuzzle: newPuzzle, restart: restart, solution: function () { return S.segs; } };
  load(); if (S.started && !S.done) runSince = now(); paint(); setStatus('Tap a dot and trace a path to its twin.');
  if (S.done && !S.closed) setTimeout(win, 0);
})();
