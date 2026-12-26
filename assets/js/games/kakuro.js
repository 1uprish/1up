(function () {
  'use strict';
  var root = document.querySelector('[data-game="kakuro"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('kakuro');
  var N = 7, CELLS = 49;
  var el = { filled: root.querySelector('[data-kk-filled]'), time: root.querySelector('[data-kk-time]'), best: root.querySelector('[data-kk-best]'), board: root.querySelector('[data-kk-board]'), pad: root.querySelector('[data-kk-pad]'), overlay: root.querySelector('[data-kk-overlay]'), status: root.querySelector('[data-kk-status]') };
  var S = null, sel = -1, runSince = 0, cellEls = [];
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function runsFor(blocks) {
    var runs = [], r, c;
    for (r = 0; r < N; r++) { c = 0; while (c < N) { if (blocks[r * N + c]) { c++; continue; } var cs = []; while (c < N && !blocks[r * N + c]) { cs.push(r * N + c); c++; } runs.push({ dir: 'a', cells: cs }); } }
    for (c = 0; c < N; c++) { r = 0; while (r < N) { if (blocks[r * N + c]) { r++; continue; } var ds = []; while (r < N && !blocks[r * N + c]) { ds.push(r * N + c); r++; } runs.push({ dir: 'd', cells: ds }); } }
    return runs;
  }
  function makePuzzle(seed) {
    var rnd = rng(seed), blocks, runs, tries = 0;
    do {
      blocks = new Array(CELLS).fill(false);
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (r === 0 || c === 0 || r === N - 1 || c === N - 1) blocks[r * N + c] = true;
      for (r = 1; r < N - 1; r++) for (c = 1; c < N - 1; c++) blocks[r * N + c] = rnd() < 0.24;
      runs = runsFor(blocks);
      var ok = runs.length > 0 && runs.every(function (ru) { return ru.cells.length >= 2; });
      // every white cell needs both an across and a down run (guaranteed by runs>=2)
      if (!ok) continue;
      var white = blocks.filter(function (b) { return !b; }).length;
      if (white < 14 || white > 22) ok = false;
      if (!ok) continue;
      // fill digits via backtracking with unique-in-run
      var sol = new Array(CELLS).fill(0), order = runs.filter(function (ru) { return ru.dir === 'a'; }).map(function (ru) { return ru.cells; });
      var cellRuns = {}; runs.forEach(function (ru, ri) { ru.cells.forEach(function (cc) { (cellRuns[cc] = cellRuns[cc] || []).push(ru); }); });
      var whiteCells = []; for (var i = 0; i < CELLS; i++) if (!blocks[i]) whiteCells.push(i);
      var okFill = (function fill(k) {
        if (k === whiteCells.length) return true;
        var cell = whiteCells[k], used = {}, sumOk = true;
        cellRuns[cell].forEach(function (ru) { ru.cells.forEach(function (cc) { if (sol[cc]) used[sol[cc]] = 1; }); });
        var digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd);
        for (var d = 0; d < digits.length; d++) { if (used[digits[d]]) continue; sol[cell] = digits[d]; if (fill(k + 1)) return true; sol[cell] = 0; }
        return false;
      })(0);
      if (!okFill) ok = false; else return { blocks: blocks, runs: runs, sol: sol, vals: new Array(CELLS).fill(0), elapsed: 0, started: false, done: false };
    } while (++tries < 200);
    return makePuzzle(seed + 7919);
  }
  function fresh(seed) { var p = makePuzzle(seed); p.seed = seed; return p; }
  function save() { if (S) store.set('seed', S.seed), store.set('state', S); }
  function valid(s) {
    if (!s || !Array.isArray(s.blocks) || s.blocks.length !== CELLS || !Array.isArray(s.sol) || s.sol.length !== CELLS || !Array.isArray(s.vals) || s.vals.length !== CELLS) return false;
    var runs = runsFor(s.blocks); return runs.length > 0 && runs.every(function (ru) { return ru.cells.length >= 2; });
  }
  function load() {
    var s = store.get('state', null), seed = Number(store.get('seed', 0)) || 1;
    if (valid(s)) S = s; else S = fresh(Math.floor(Math.random() * 1e9) + 1);
  }
  function best() { var v = Number(store.get('best', 0)); return v > 0 ? v : null; }
  function now() { return performance.now ? performance.now() : Date.now(); }
  function elapsed() { return S.elapsed + (runSince ? now() - runSince : 0); }
  function fmt(ms) { return UP.fmt.time(Math.floor(ms / 1000)); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function cluesFor() {
    var blocks = S.blocks, across = {}, down = {}, runs = runsFor(blocks);
    runs.forEach(function (ru) {
      var sum = 0; ru.cells.forEach(function (c) { sum += S.sol[c]; });
      var first = ru.cells[0], r = Math.floor(first / N), c = first % N;
      if (ru.dir === 'a') across[r * N + c - 1] = sum; else down[(r - 1) * N + c] = sum;
    });
    return { across: across, down: down };
  }
  function badCells() {
    var bad = {}, runs = runsFor(S.blocks);
    runs.forEach(function (ru) {
      var seen = {}, sum = 0, cur = 0;
      ru.cells.forEach(function (c) { sum += S.sol[c]; cur += S.vals[c]; });
      ru.cells.forEach(function (c) { var v = S.vals[c]; if (!v) return; if (seen[v]) { bad[c] = 1; ru.cells.forEach(function (x) { if (S.vals[x] === v) bad[x] = 1; }); } seen[v] = 1; });
      if (cur > sum) ru.cells.forEach(function (c) { if (S.vals[c]) bad[c] = 1; });
    });
    return bad;
  }
  function paintHud() {
    var filled = 0, white = 0; for (var i = 0; i < CELLS; i++) if (!S.blocks[i]) { white++; if (S.vals[i]) filled++; }
    el.filled.textContent = filled + '/' + white; el.time.textContent = fmt(elapsed());
    var b = best(); el.best.textContent = b === null ? '\u2013' : fmt(b);
  }
  function paintBoard() {
    var cl = cluesFor(), bad = badCells();
    el.board.style.gridTemplateColumns = 'repeat(' + N + ', minmax(0, 1fr))';
    el.board.replaceChildren(); cellEls = [];
    for (var i = 0; i < CELLS; i++) {
      (function (k) {
        if (S.blocks[k]) {
          var b = document.createElement('div'); b.className = 'kk-block'; b.setAttribute('role', 'presentation');
          if (cl.across[k]) { var a = document.createElement('span'); a.className = 'kk-clue kk-clue--a'; a.textContent = cl.across[k]; a.setAttribute('aria-label', 'Across total ' + cl.across[k]); b.appendChild(a); }
          if (cl.down[k]) { var d = document.createElement('span'); d.className = 'kk-clue kk-clue--d'; d.textContent = cl.down[k]; b.appendChild(d); }
          el.board.appendChild(b); cellEls.push(null);
        } else {
          var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'kk-cell' + (k === sel ? ' is-sel' : '') + (bad[k] ? ' is-bad' : ''); btn.setAttribute('data-kk-i', String(k)); btn.setAttribute('role', 'gridcell');
          btn.textContent = S.vals[k] ? String(S.vals[k]) : '';
          btn.setAttribute('aria-label', 'Row ' + (Math.floor(k / N) + 1) + ', column ' + (k % N + 1) + (S.vals[k] ? ', ' + S.vals[k] : ', empty'));
          btn.addEventListener('click', function () { select(k); });
          el.board.appendChild(btn); cellEls.push(btn);
        }
      })(i);
    }
  }
  function paint() { paintHud(); paintBoard(); }
  function startTimer() { if (!S.started) { S.started = true; runSince = now(); } }
  function stopTimer() { if (runSince) { S.elapsed = elapsed(); runSince = 0; } }
  function select(k) { if (S.blocks[k] || S.done) return; sel = k; UP.sfx('tap'); paint(); }
  function put(d) {
    if (sel < 0 || S.done) return;
    if (!S.started) startTimer();
    S.vals[sel] = d; save(); paint();
    var bad = badCells(), anyBad = false, k;
    for (k in bad) if (bad[k]) { anyBad = true; break; }
    if (bad[sel]) { UP.sfx('bad'); setStatus('Conflict: that digit repeats or breaks a run.'); return; }
    if (d === 0) { setStatus(anyBad ? 'Square cleared. Another clash is still highlighted.' : 'Square cleared.'); return; }
    setStatus('Digit ' + d + ' placed in row ' + (Math.floor(sel / N) + 1) + ', column ' + (sel % N + 1) + '.' + (anyBad ? ' Another clash is still highlighted.' : ''));
    checkWin();
  }
  function checkWin() {
    var runs = runsFor(S.blocks), ok = true, filled = true, white = 0;
    for (var i = 0; i < CELLS; i++) if (!S.blocks[i]) { white++; if (!S.vals[i]) filled = false; }
    if (!filled) return false;
    runs.forEach(function (ru) { if (!ok) return; var sum = 0, seen = {}; ru.cells.forEach(function (c) { var v = S.vals[c]; sum += v; if (seen[v]) ok = false; seen[v] = 1; }); var clueSum = 0; ru.cells.forEach(function (c) { clueSum += S.sol[c]; }); if (sum !== clueSum) ok = false; });
    if (!ok) { setStatus('Grid full, but some runs do not add up yet.'); return false; }
    stopTimer(); S.done = true; save(); paintHud(); UP.sfx('win'); setStatus('Solved! Every run adds up.');
    var prev = best(), isBest = prev === null || S.elapsed < prev; if (isBest) store.set('best', Math.max(1, Math.round(S.elapsed)));
    var secs = fmt(S.elapsed);
    UP.result({ mount: el.overlay, kicker: 'Kakuro solved', title: 'Every sum works.', text: (isBest ? 'New best time! ' : 'Best: ' + fmt(prev) + '. ') + 'All ' + white + ' squares filled and every run adds up.', stats: [['Time', secs], ['Best time', isBest ? secs : fmt(prev)], ['Squares', String(white)], ['Grid', '7×7']], actions: [{ id: 'again', label: 'New puzzle', kind: 'primary' }, { id: 'close', label: 'View grid', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newPuzzle(); else el.overlay.replaceChildren(); });
    return true;
  }
  function newPuzzle() { S = fresh(Math.floor(Math.random() * 1e9) + 1); sel = -1; runSince = 0; el.overlay.replaceChildren(); save(); paint(); setStatus('Select an answer square and enter a digit.'); }
  function buildPad() {
    el.pad.replaceChildren();
    for (var d = 1; d <= 9; d++) { (function (v) { var b = document.createElement('button'); b.type = 'button'; b.className = 'kk-key'; b.textContent = String(v); b.setAttribute('data-kk-key', String(v)); b.addEventListener('click', function () { put(v); }); el.pad.appendChild(b); })(d); }
    var c = document.createElement('button'); c.type = 'button'; c.className = 'kk-key'; c.textContent = 'Clear'; c.setAttribute('data-kk-key', '0'); c.addEventListener('click', function () { put(0); }); el.pad.appendChild(c);
  }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S || S.done) return;
    if (e.key >= '1' && e.key <= '9') { e.preventDefault(); put(Number(e.key)); }
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); put(0); }
    else if (e.key.indexOf('Arrow') === 0) {
      e.preventDefault(); if (sel < 0) { for (var z = 0; z < CELLS; z++) if (!S.blocks[z]) { select(z); break; } return; }
      var r = Math.floor(sel / N), c = sel % N, dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      for (var s = 1; s < N; s++) { var nr = r + dr * s, nc = c + dc * s; if (nr < 0 || nc < 0 || nr >= N || nc >= N) break; var k = nr * N + nc; if (!S.blocks[k]) { select(k); break; } }
    }
  });
  root.querySelector('[data-kk-new]').addEventListener('click', function () { UP.sfx('tap'); newPuzzle(); });
  window.addEventListener('pagehide', function () { if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } else if (!document.hidden && S && S.started && !S.done && !runSince) runSince = now(); });
  setInterval(function () { if (S && runSince) el.time.textContent = fmt(elapsed()); }, 500);
  window.__kk = { get state() { return S; }, put: put, select: select, newPuzzle: newPuzzle, runs: function () { return runsFor(S.blocks); } };
  load(); buildPad(); paint(); if (S.started && !S.done) runSince = now(); setStatus(S.done ? 'Solved!' : 'Select an answer square and enter a digit.');
})();
