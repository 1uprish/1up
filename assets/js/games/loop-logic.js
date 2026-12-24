/* Loop Logic · 1UP. Slitherlink-style loop puzzle on a dot grid.
   Rules: draw lines along grid edges so that (1) each numbered square has exactly that many of
   its four edges drawn, (2) every dot has either 0 or 2 drawn edges (one single closed loop, no
   branches, crossings or touching), and (3) unnumbered squares are unrestricted. The puzzle is
   solved when the drawn lines form exactly one loop and every clue is met.
   Edge ids: horizontal h(r,c) = r*n + c (r 0..n, c 0..n-1); vertical v(r,c) = (n+1)*n + r*(n+1) + c.
   All 20 puzzles were generated and verified by an independent solver to have a unique solution.
   Reference: https://en.wikipedia.org/wiki/Slitherlink
   Undo is capped at 3 per puzzle via UP.undoUi. Edges, timer, undos and solved list persist. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="loop-logic"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('loop-logic');
  var UNDO_MAX = UP.UNDO_MAX || 3, DATA_URL = '/assets/data/loop-logic.json';
  var el = {
    level: root.querySelector('[data-level]'), time: root.querySelector('[data-ll-time]'), solved: root.querySelector('[data-ll-solved]'),
    undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-new]'), board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]')
  };
  var data = null, P = null, G = null, S = null, cur = 0, solved = {}, best = {}, edgeEls = [], dotEls = [], clueEls = {}, runSince = 0, resultToken = 0;

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function fmt(sec) { return UP.fmt.time(Math.max(0, Math.floor(sec || 0))); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function solvedCount() { return Object.keys(solved).length; }

  /* ---------- geometry ---------- */
  function geom(n) {
    var H = (n + 1) * n, E = 2 * n * (n + 1), V = (n + 1) * (n + 1), side = n + 1, ends = [], vEdges = [], r, c, v;
    for (v = 0; v < V; v++) vEdges.push([]);
    for (r = 0; r <= n; r++) for (c = 0; c < n; c++) { var e = r * n + c, a = r * side + c, b = a + 1; ends[e] = [a, b]; vEdges[a].push(e); vEdges[b].push(e); }
    for (r = 0; r < n; r++) for (c = 0; c <= n; c++) { var e2 = H + r * side + c, a2 = r * side + c, b2 = a2 + side; ends[e2] = [a2, b2]; vEdges[a2].push(e2); vEdges[b2].push(e2); }
    return { n: n, H: H, E: E, V: V, side: side, ends: ends, vEdges: vEdges };
  }
  function cellEdges(g, r, c) { var n = g.n, H = g.H, side = g.side; return [r * n + c, (r + 1) * n + c, H + r * side + c, H + r * side + c + 1]; }

  /* ---------- timing (capped at 8 hours per sitting) ---------- */
  function elapsed() { return S.elapsed + (runSince ? Math.min(28800, (now() - runSince) / 1000) : 0); }
  function startTimer() { if (!runSince) runSince = now(); S.started = true; }
  function pauseTimer() { if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } }

  /* ---------- rules ---------- */
  function analyze() {
    var g = G, n = P.n, edges = S.edges, i, e, k, j;
    var deg = [], onCount = 0;
    for (i = 0; i < g.V; i++) deg.push(0);
    for (e = 0; e < g.E; e++) if (edges[e] === 1) { deg[g.ends[e][0]]++; deg[g.ends[e][1]]++; onCount++; }
    var dotBad = [], badDots = 0;
    for (i = 0; i < g.V; i++) { dotBad.push(deg[i] > 2); if (deg[i] > 2) badDots++; }
    var clueBad = {}, clueCount = {}, badClues = 0, cluesMet = true;
    for (i = 0; i < n * n; i++) {
      if (P.c[i] === '.') continue;
      var target = Number(P.c[i]), es = cellEdges(g, Math.floor(i / n), i % n), on = 0, decided = true;
      for (k = 0; k < 4; k++) { if (edges[es[k]] === 1) on++; else if (edges[es[k]] === 0) decided = false; }
      clueCount[i] = on;
      var bad = on > target || (decided && on !== target);
      clueBad[i] = bad; if (bad) badClues++;
      if (on !== target) cluesMet = false;
    }
    var seen = [], loops = [], early = {};
    for (i = 0; i < g.V; i++) seen.push(false);
    for (var s = 0; s < g.V; s++) {
      if (seen[s] || deg[s] === 0) continue;
      var stack = [s], comp = [], closed = true; seen[s] = true;
      while (stack.length) {
        var v = stack.pop(); comp.push(v); if (deg[v] !== 2) closed = false;
        for (k = 0; k < g.vEdges[v].length; k++) { var ee = g.vEdges[v][k]; if (edges[ee] !== 1) continue; var w = g.ends[ee][0] === v ? g.ends[ee][1] : g.ends[ee][0]; if (!seen[w]) { seen[w] = true; stack.push(w); } }
      }
      if (closed) {
        var eset = {};
        for (k = 0; k < comp.length; k++) { var vv = comp[k]; for (j = 0; j < g.vEdges[vv].length; j++) { var e3 = g.vEdges[vv][j]; if (edges[e3] === 1) eset[e3] = 1; } }
        loops.push(eset);
      }
    }
    var win = loops.length === 1 && onCount === Object.keys(loops[0]).length && cluesMet && badClues === 0;
    if (!win) for (i = 0; i < loops.length; i++) for (var key in loops[i]) early[key] = 1;
    return { deg: deg, dotBad: dotBad, badDots: badDots, clueBad: clueBad, clueCount: clueCount, badClues: badClues, loops: loops, early: early, onCount: onCount, win: win };
  }
  function violationText(an) {
    var parts = [];
    if (an.badDots) parts.push(an.badDots + ' dot' + (an.badDots === 1 ? ' has' : 's have') + ' more than two lines');
    if (an.badClues) parts.push(an.badClues + ' clue' + (an.badClues === 1 ? ' does' : 's do') + ' not match');
    if (Object.keys(an.early).length) parts.push('a loop is closed before every clue is met');
    return parts.join('; ');
  }

  /* ---------- persistence ---------- */
  function save() { if (S) store.set('state', S); }
  function validEdges(arr, E) {
    if (!Array.isArray(arr) || arr.length !== E) return false;
    for (var i = 0; i < E; i++) if (arr[i] !== 0 && arr[i] !== 1 && arr[i] !== 2) return false;
    return true;
  }
  function validState(s) {
    if (!s || typeof s.lvl !== 'number' || s.lvl < 0 || s.lvl >= data.p.length || s.lvl !== Math.floor(s.lvl)) return false;
    var E = 2 * data.p[s.lvl].n * (data.p[s.lvl].n + 1);
    if (!validEdges(s.edges, E) || !Array.isArray(s.hist)) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX || s.undos !== Math.floor(s.undos)) return false;
    if (typeof s.elapsed !== 'number' || !isFinite(s.elapsed) || s.elapsed < 0) return false;
    return true;
  }

  /* ---------- rendering ---------- */
  function buildBoard() {
    var n = P.n, g = G, i, r, c, k;
    el.board.style.gridTemplateColumns = 'repeat(' + (2 * n + 1) + ', minmax(0, 1fr))';
    el.board.style.gridTemplateRows = 'repeat(' + (2 * n + 1) + ', minmax(0, 1fr))';
    el.board.setAttribute('aria-label', 'Loop Logic board, ' + n + ' by ' + n + ' squares. Arrow keys move between edges, Enter draws or clears.');
    el.board.replaceChildren(); edgeEls = []; dotEls = []; clueEls = {};
    for (r = 0; r <= n; r++) for (c = 0; c <= n; c++) {
      var d = document.createElement('span'); d.className = 'll-dot'; d.setAttribute('aria-hidden', 'true');
      d.style.gridRow = String(2 * r + 1); d.style.gridColumn = String(2 * c + 1);
      el.board.appendChild(d); dotEls.push(d);
    }
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
      var ch = P.c[r * n + c]; if (ch === '.') continue;
      var s = document.createElement('span'); s.className = 'll-clue'; s.textContent = ch;
      s.style.gridRow = String(2 * r + 2); s.style.gridColumn = String(2 * c + 2);
      el.board.appendChild(s); clueEls[r * n + c] = s;
    }
    for (i = 0; i < g.E; i++) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'll-edge ' + (i < g.H ? 'll-h' : 'll-v'); b.setAttribute('data-ll-e', String(i));
      if (i < g.H) { r = Math.floor(i / n); c = i % n; b.style.gridRow = String(2 * r + 1); b.style.gridColumn = (2 * c + 1) + ' / span 2'; b.setAttribute('data-ll-label', 'Horizontal edge, row ' + (r + 1) + ', column ' + (c + 1)); }
      else { k = i - g.H; r = Math.floor(k / g.side); c = k % g.side; b.style.gridRow = (2 * r + 1) + ' / span 2'; b.style.gridColumn = String(2 * c + 1); b.setAttribute('data-ll-label', 'Vertical edge, row ' + (r + 1) + ', column ' + (c + 1)); }
      b.addEventListener('click', (function (idx) { return function () { cur = idx; toggleEdge(idx); }; })(i));
      el.board.appendChild(b); edgeEls.push(b);
    }
  }
  function paint() {
    if (!S || !P) return;
    var an = analyze(), i, e;
    el.time.textContent = fmt(elapsed());
    el.solved.textContent = solvedCount() + '/' + data.p.length;
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, false);
    for (e = 0; e < G.E; e++) {
      var b = edgeEls[e], st = S.edges[e];
      b.className = 'll-edge ' + (e < G.H ? 'll-h' : 'll-v') + (st === 1 ? ' is-line' : st === 2 ? ' is-cross' : '') + (an.early[e] ? ' is-early' : '') + (e === cur ? ' is-cur' : '');
      b.tabIndex = e === cur ? 0 : -1;
      b.setAttribute('aria-label', b.getAttribute('data-ll-label') + ', ' + (st === 1 ? 'line' : st === 2 ? 'cross, empty' : 'empty'));
    }
    for (i = 0; i < G.V; i++) dotEls[i].className = 'll-dot' + (an.dotBad[i] ? ' is-bad' : '');
    for (var idx in clueEls) clueEls[idx].className = 'll-clue' + (an.clueBad[idx] ? ' is-bad' : '');
  }
  function focusEdge(e) { if (edgeEls[e]) { try { edgeEls[e].focus({ preventScroll: true }); } catch (err) { edgeEls[e].focus(); } } }
  function syncLevelSelect() {
    var opts = el.level.options;
    for (var i = 0; i < opts.length; i++) { var p = data.p[i]; opts[i].textContent = p.n + '×' + p.n + ' · ' + (i % 10 + 1) + (solved[i] ? ' ✓' : ''); }
    el.level.value = String(S.lvl);
  }

  /* ---------- game flow ---------- */
  function newPuzzle(lvl) {
    clearResult();
    lvl = Math.max(0, Math.min(data.p.length - 1, lvl));
    P = data.p[lvl]; G = geom(P.n);
    var edges = []; for (var i = 0; i < G.E; i++) edges.push(0);
    S = { v: 1, lvl: lvl, edges: edges, hist: [], undos: UNDO_MAX, elapsed: 0, done: false, started: false, dismissed: false };
    runSince = 0; cur = 0;
    buildBoard(); syncLevelSelect(); save(); paint();
    setStatus('Puzzle ' + (lvl + 1) + ': ' + P.n + ' by ' + P.n + ' grid. Click an edge to draw a line.');
  }

  function finish(loaded) {
    S.done = true;
    if (runSince) { S.elapsed = elapsed(); runSince = 0; }
    var lvl = S.lvl, secs = Math.max(1, Math.round(S.elapsed)), isBest = false;
    if (!loaded) {
      solved[lvl] = 1; store.set('solved', Object.keys(solved).map(Number));
      if (best[lvl] === undefined || secs < best[lvl]) { best[lvl] = secs; isBest = true; store.set('best', best); }
      S.dismissed = false; save(); paint(); UP.sfx('win');
    }
    var b = best[lvl] === undefined ? secs : best[lvl], last = lvl >= data.p.length - 1;
    setStatus('Loop complete in ' + fmt(secs) + '.');
    if (loaded && S.dismissed) return;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Loop complete',
      title: 'One loop, every clue met.',
      text: 'Solved in ' + fmt(secs) + '. ' + (isBest ? 'New best time for this puzzle.' : 'Best for this puzzle: ' + fmt(b) + '.'),
      stats: [['Time', fmt(secs)], ['Best', fmt(b)], ['Solved', solvedCount() + ' of ' + data.p.length]],
      actions: [
        { id: last ? 'first' : 'next', label: last ? 'Back to puzzle 1' : 'Next puzzle', kind: 'primary' },
        { id: 'close', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') newPuzzle(lvl + 1);
      else if (id === 'first') newPuzzle(0);
      else { S.dismissed = true; save(); focusEdge(cur); }
    });
  }

  function commit(snap, sfx) {
    S.hist.push(snap); if (S.hist.length > 12) S.hist.shift();
    UP.sfx(sfx); save(); paint();
    var an = analyze();
    if (an.win) { finish(false); return; }
    var v = violationText(an);
    if (v) setStatus('Clash: ' + v + '.');
    else setStatus('No clashes so far. ' + an.onCount + ' line' + (an.onCount === 1 ? '' : 's') + ' drawn.');
  }

  function toggleEdge(e) {
    if (!S || S.done || overlayOpen() || e < 0 || e >= G.E) return;
    startTimer();
    var snap = S.edges.slice(), next = (S.edges[e] + 1) % 3;
    S.edges[e] = next;
    commit(snap, next === 1 ? 'ok' : next === 2 ? 'tap' : 'move');
  }
  function clearEdge(e) {
    if (!S || S.done || overlayOpen() || S.edges[e] === 0) return;
    startTimer();
    var snap = S.edges.slice();
    S.edges[e] = 0;
    commit(snap, 'tap');
  }

  function undo() {
    if (!S) return;
    if (S.undos <= 0) { setStatus('No undos left for this puzzle (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length) return;
    clearResult();
    S.undos--;
    S.edges = S.hist.pop().slice(); S.done = false; S.dismissed = false;
    if (!runSince) runSince = now();
    UP.sfx('tap'); save(); paint();
    setStatus('Change undone. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left for this puzzle.');
    focusEdge(cur);
  }
  function restart() { if (!data) return; UP.sfx('tap'); newPuzzle(S ? S.lvl : 0); focusEdge(cur); }

  /* ---------- keyboard cursor ---------- */
  function edgeMid(e) {
    var n = G.n;
    if (e < G.H) return [2 * (e % n) + 1, 2 * Math.floor(e / n)];
    var k = e - G.H; return [2 * (k % G.side), 2 * Math.floor(k / G.side) + 1];
  }
  function moveCursor(dx, dy) {
    var m = edgeMid(cur), best = -1, bs = 1e9;
    for (var e = 0; e < G.E; e++) {
      if (e === cur) continue;
      var q = edgeMid(e), ax = q[0] - m[0], ay = q[1] - m[1], pri = ax * dx + ay * dy;
      if (pri <= 0) continue;
      var sec = Math.abs(ax * dy) + Math.abs(ay * dx), sc = pri + sec * 2.2;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (best >= 0) { cur = best; paint(); focusEdge(cur); }
  }

  /* ---------- load ---------- */
  function load() {
    var sv = store.get('solved', []); solved = {};
    if (Array.isArray(sv)) sv.forEach(function (x) { if (typeof x === 'number' && x >= 0 && x < data.p.length) solved[x] = 1; });
    var bv = store.get('best', {}); best = {};
    if (bv && typeof bv === 'object') Object.keys(bv).forEach(function (k) { var x = Number(k), t = Number(bv[k]); if (x >= 0 && x < data.p.length && isFinite(t) && t > 0) best[x] = Math.round(t); });
    el.level.replaceChildren();
    var groups = {};
    data.p.forEach(function (p, i) {
      var g = groups[p.n]; if (!g) { g = groups[p.n] = document.createElement('optgroup'); g.label = p.n + '×' + p.n + ' grids'; el.level.appendChild(g); }
      var o = document.createElement('option'); o.value = String(i); o.textContent = p.n + '×' + p.n + ' · ' + (i % 10 + 1); g.appendChild(o);
    });
    var s = store.get('state', null);
    if (validState(s)) {
      P = data.p[s.lvl]; G = geom(P.n);
      S = { v: 1, lvl: s.lvl, edges: s.edges.slice(), hist: [], undos: Math.floor(s.undos), elapsed: Math.min(28800 * 4, s.elapsed), done: !!s.done, started: !!s.started, dismissed: !!s.dismissed };
      for (var k = 0; k < s.hist.length; k++) if (validEdges(s.hist[k], G.E)) S.hist.push(s.hist[k].slice());
      if (S.hist.length > 12) S.hist = S.hist.slice(-12);
      cur = 0; buildBoard(); syncLevelSelect();
      if (S.done && !analyze().win) S.done = false;
      if (S.done) {
        runSince = 0; paint();
        if (!S.dismissed) finish(true);
        else setStatus('Loop complete. View board or pick another puzzle.');
        return;
      }
      if (S.started) runSince = now();
      paint();
      setStatus('Puzzle ' + (S.lvl + 1) + ' restored. ' + (S.started ? 'Timer running.' : 'Click an edge to draw a line.'));
      return;
    }
    newPuzzle(0);
  }

  /* ---------- events ---------- */
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', restart);
  el.level.addEventListener('change', function () { var v = Number(el.level.value); if (isFinite(v) && data && (!S || v !== S.lvl)) { UP.sfx('tap'); newPuzzle(v); focusEdge(cur); } });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S || !G) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dx = 0, dy = 0;
    if (k === 'ArrowLeft') dx = -1; else if (k === 'ArrowRight') dx = 1; else if (k === 'ArrowUp') dy = -1; else if (k === 'ArrowDown') dy = 1;
    if (dx || dy) { e.preventDefault(); if (!overlayOpen()) moveCursor(dx, dy); return; }
    if (k === 'Enter' || k === ' ') { if (t && t.classList && t.classList.contains('ll-edge')) return; if (!overlayOpen()) { e.preventDefault(); toggleEdge(cur); } return; }
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); clearEdge(cur); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); restart(); }
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseTimer(); else if (S && S.started && !S.done && !runSince) runSince = now(); });
  window.addEventListener('pagehide', pauseTimer);
  setInterval(function () { if (S && runSince && !S.done) el.time.textContent = fmt(elapsed()); }, 500);

  window.__ll = {
    get state() { return S; }, get puzzle() { return P; }, get data() { return data; }, get cur() { return cur; },
    toggle: toggleEdge, clear: clearEdge, undo: undo, newPuzzle: newPuzzle, analyze: analyze, cellEdges: function (r, c) { return cellEdges(G, r, c); }
  };

  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); }).then(function (d) {
    if (!d || !Array.isArray(d.p) || !d.p.length) throw new Error('bad data');
    data = d; load();
  }).catch(function () {
    setStatus('The puzzle file could not be loaded. Check your connection and reload the page.');
  });
})();
