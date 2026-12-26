/* Calcudoku · 1UP. KenKen-style Latin-square arithmetic cages.
   Rules: fill an n x n grid with 1..n so no digit repeats in any row or column. Each cage
   (connected group of squares) must combine its digits, in any order, to the target:
   + sum, - absolute difference (two squares), x product, / larger divided by smaller (two squares,
   exact). A single-square cage with no operator holds that digit. Every puzzle in the data file
   was generated and verified to have exactly one solution.
   Reference: https://en.wikipedia.org/wiki/KenKen
   Undo is capped at 3 per puzzle via UP.undoUi. Grid, notes, timer, undos and solved list persist. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="calcudoku"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('calcudoku');
  var UNDO_MAX = UP.UNDO_MAX || 3, DATA_URL = '/assets/data/calcudoku.json';
  var el = {
    level: root.querySelector('[data-level]'), time: root.querySelector('[data-cd-time]'), solved: root.querySelector('[data-cd-solved]'),
    undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-new]'), board: root.querySelector('[data-board]'),
    pad: root.querySelector('[data-pad]'), overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]')
  };
  var data = null, P = null, S = null, sel = 0, cur = 0, notesMode = false;
  var solved = {}, best = {}, cells = [], baseClass = [], peerList = [], runSince = 0, resultToken = 0;

  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function fmt(sec) { return UP.fmt.time(Math.max(0, Math.floor(sec || 0))); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function solvedCount() { return Object.keys(solved).length; }

  /* ---------- timing (capped at 8 hours per sitting) ---------- */
  function elapsed() { return S.elapsed + (runSince ? Math.min(28800, (now() - runSince) / 1000) : 0); }
  function startTimer() { if (!runSince) runSince = now(); S.started = true; }
  function pauseTimer() { if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } }

  /* ---------- rules ---------- */
  function clueLabel(cage) { var op = cage[1]; return op === '' ? String(cage[0]) : cage[0] + (op === '*' ? '×' : op === '/' ? '÷' : op); }
  function cageValue(cage, vals) {
    var op = cage[1], cs = cage[2], i, sum = 0, prod = 1;
    if (op === '') return vals[cs[0]];
    if (op === '+') { for (i = 0; i < cs.length; i++) sum += vals[cs[i]]; return sum; }
    if (op === '*') { for (i = 0; i < cs.length; i++) prod *= vals[cs[i]]; return prod; }
    var a = vals[cs[0]], b = vals[cs[1]], hi = Math.max(a, b), lo = Math.min(a, b);
    if (op === '-') return hi - lo;
    return lo && hi % lo === 0 ? hi / lo : -1;
  }
  function analyze() {
    var n = P.n, N = n * n, vals = S.vals, dup = [], dupCount = 0, full = true, i, r, c, d, k;
    for (i = 0; i < N; i++) { dup.push(false); if (!vals[i]) full = false; }
    for (r = 0; r < n; r++) for (d = 1; d <= n; d++) { var list = []; for (c = 0; c < n; c++) if (vals[r * n + c] === d) list.push(r * n + c); if (list.length > 1) for (i = 0; i < list.length; i++) dup[list[i]] = true; }
    for (c = 0; c < n; c++) for (d = 1; d <= n; d++) { var l2 = []; for (r = 0; r < n; r++) if (vals[r * n + c] === d) l2.push(r * n + c); if (l2.length > 1) for (i = 0; i < l2.length; i++) dup[l2[i]] = true; }
    for (i = 0; i < N; i++) if (dup[i]) dupCount++;
    var cageFull = [], cageOk = [], cageBad = [], allOk = true;
    for (i = 0; i < P.g.length; i++) {
      var cage = P.g[i], f = true;
      for (k = 0; k < cage[2].length; k++) if (!vals[cage[2][k]]) f = false;
      cageFull.push(f);
      var ok = f && cageValue(cage, vals) === cage[0];
      cageOk.push(ok); cageBad.push(f && !ok); if (!ok) allOk = false;
    }
    return { dup: dup, dupCount: dupCount, cageFull: cageFull, cageOk: cageOk, cageBad: cageBad, full: full, win: full && dupCount === 0 && allOk };
  }
  function noteList(mask, n) { var out = []; for (var d = 1; d <= n; d++) if (mask & (1 << d)) out.push(d); return out.join(' '); }

  /* ---------- persistence ---------- */
  function save() { if (S) store.set('state', S); }
  function snap() { return { vals: S.vals.slice(), notes: S.notes.slice() }; }
  function pushHistory(sn) { S.hist.push(sn); if (S.hist.length > 12) S.hist.shift(); }
  function validSnap(sn, n) {
    if (!sn || !Array.isArray(sn.vals) || !Array.isArray(sn.notes) || sn.vals.length !== n * n || sn.notes.length !== n * n) return false;
    for (var i = 0; i < n * n; i++) {
      if (typeof sn.vals[i] !== 'number' || sn.vals[i] < 0 || sn.vals[i] > n || sn.vals[i] !== Math.floor(sn.vals[i])) return false;
      if (typeof sn.notes[i] !== 'number' || sn.notes[i] < 0 || sn.notes[i] >= (1 << (n + 1))) return false;
    }
    return true;
  }
  function validState(s) {
    if (!s || typeof s.lvl !== 'number' || s.lvl < 0 || s.lvl >= data.p.length || s.lvl !== Math.floor(s.lvl)) return false;
    var n = data.p[s.lvl].n;
    if (!validSnap(s, n) || !Array.isArray(s.hist)) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX || s.undos !== Math.floor(s.undos)) return false;
    if (typeof s.elapsed !== 'number' || !isFinite(s.elapsed) || s.elapsed < 0) return false;
    return true;
  }

  /* ---------- rendering ---------- */
  function buildBoard() {
    var n = P.n, N = n * n, i, d;
    P.cageOf = []; peerList = [];
    for (i = 0; i < P.g.length; i++) for (var k = 0; k < P.g[i][2].length; k++) P.cageOf[P.g[i][2][k]] = i;
    for (i = 0; i < N; i++) {
      var r = Math.floor(i / n), c = i % n, set = {};
      for (var cc = 0; cc < n; cc++) { set[r * n + cc] = 1; set[cc * n + c] = 1; }
      var cage = P.g[P.cageOf[i]]; for (k = 0; k < cage[2].length; k++) set[cage[2][k]] = 1;
      delete set[i]; var pl = []; for (var key in set) pl.push(Number(key)); peerList.push(pl);
    }
    el.board.style.gridTemplateColumns = 'repeat(' + n + ', minmax(0, 1fr))';
    el.board.style.gridTemplateRows = 'repeat(' + n + ', minmax(0, 1fr))';
    el.board.style.setProperty('--cd-nc', n <= 4 ? '2' : '3');
    el.board.setAttribute('aria-label', 'Calcudoku grid, ' + n + ' by ' + n + ' squares');
    el.board.replaceChildren(); cells = []; baseClass = [];
    for (i = 0; i < N; i++) {
      var rr = Math.floor(i / n), col = i % n, ci = P.cageOf[i], cg = P.g[ci], b = document.createElement('button');
      var cls = 'cd-cell' + (rr === 0 || P.cageOf[i - n] !== ci ? ' cd-ct' : '') + (col === 0 || P.cageOf[i - 1] !== ci ? ' cd-cl' : '') + (rr === n - 1 ? ' cd-cb' : '') + (col === n - 1 ? ' cd-cr' : '');
      baseClass.push(cls); b.type = 'button'; b.className = cls; b.setAttribute('data-cd-i', String(i)); b.setAttribute('role', 'gridcell');
      var clue = null;
      if (cg[2][0] === i) { clue = document.createElement('span'); clue.className = 'cd-clue'; clue.setAttribute('aria-hidden', 'true'); clue.textContent = clueLabel(cg); b.appendChild(clue); }
      var val = document.createElement('span'); val.className = 'cd-val'; b.appendChild(val);
      var nt = document.createElement('span'); nt.className = 'cd-notes'; nt.setAttribute('aria-hidden', 'true'); var ns = [];
      for (d = 1; d <= n; d++) { var s = document.createElement('i'); s.textContent = String(d); nt.appendChild(s); ns.push(s); }
      b.appendChild(nt);
      b.addEventListener('click', (function (idx) { return function () { selectCell(idx, false); }; })(i));
      el.board.appendChild(b);
      cells.push({ btn: b, val: val, notes: ns, clue: clue });
    }
    buildPad();
  }
  function buildPad() {
    var n = P.n, d;
    el.pad.replaceChildren();
    function key(label, act, aria, pressed) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cd-key' + (act === 'notes' ? ' cd-key--notes' : act === 'del' ? ' cd-key--del' : '');
      b.textContent = label; b.setAttribute('aria-label', aria); if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
      b.setAttribute('data-cd-key', act);
      b.addEventListener('click', function () { if (act === 'del') erase(); else if (act === 'notes') toggleNotes(); else inputDigit(Number(act)); });
      el.pad.appendChild(b);
    }
    for (d = 1; d <= n; d++) key(String(d), String(d), 'Enter ' + d);
    key('Del', 'del', 'Erase square');
    key('Notes', 'notes', 'Notes mode', notesMode);
  }
  function paint() {
    if (!S || !P) return;
    var n = P.n, N = n * n, an = analyze(), pr = peerList[sel] || [], i, d;
    el.time.textContent = fmt(elapsed());
    el.solved.textContent = solvedCount() + '/' + data.p.length;
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, false);
    var nb = el.pad.querySelector('[data-cd-key="notes"]');
    if (nb) { nb.setAttribute('aria-pressed', String(notesMode)); nb.classList.toggle('is-on', notesMode); }
    for (i = 0; i < N; i++) {
      var c = cells[i], v = S.vals[i], nt = S.notes[i], b = c.btn, r = Math.floor(i / n), col = i % n, ci = P.cageOf[i];
      b.className = baseClass[i] + (i === sel ? ' is-sel' : '') + (i !== sel && pr.indexOf(i) !== -1 ? ' is-peer' : '') + (an.dup[i] ? ' is-dup' : '') + (an.cageBad && an.cageBad[ci] ? ' is-cagebad' : '');
      b.tabIndex = i === cur ? 0 : -1;
      b.setAttribute('aria-selected', String(i === sel));
      c.val.textContent = v ? String(v) : '';
      for (d = 1; d <= n; d++) c.notes[d - 1].textContent = (!v && (nt & (1 << d))) ? String(d) : '';
      b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (col + 1) + ', ' + (v ? 'digit ' + v : nt ? 'notes ' + noteList(nt, n) : 'empty') + (an.dup[i] ? ', clash' : ''));
      if (c.clue) {
        var full = an.cageFull[ci], ok = an.cageOk[ci];
        c.clue.textContent = clueLabel(P.g[ci]) + (full ? (ok ? ' ✓' : ' ✗') : '');
        c.clue.className = 'cd-clue' + (full ? (ok ? ' is-ok' : ' is-bad') : '');
      }
    }
  }
  function focusCell(i) { if (cells[i]) { try { cells[i].btn.focus({ preventScroll: true }); } catch (e) { cells[i].btn.focus(); } } }
  function selectCell(i, focus) {
    if (!S || !P || i < 0 || i >= P.n * P.n) return;
    sel = i; cur = i; paint(); if (focus) focusCell(i);
  }
  function syncLevelSelect() {
    var opts = el.level.options;
    for (var i = 0; i < opts.length; i++) {
      var p = data.p[i], base = p.n + '×' + p.n + ' · ' + (i % 10 + 1);
      opts[i].textContent = base + (solved[i] ? ' ✓' : '');
    }
    el.level.value = String(S.lvl);
  }

  /* ---------- game flow ---------- */
  function newPuzzle(lvl) {
    clearResult();
    lvl = Math.max(0, Math.min(data.p.length - 1, lvl));
    P = data.p[lvl];
    var N = P.n * P.n;
    S = { v: 1, lvl: lvl, vals: zeros(N), notes: zeros(N), hist: [], undos: UNDO_MAX, elapsed: 0, done: false, started: false, dismissed: false };
    runSince = 0; sel = 0; cur = 0;
    buildBoard(); syncLevelSelect(); save(); paint();
    setStatus('Puzzle ' + (lvl + 1) + ': ' + P.n + ' by ' + P.n + ' grid. Select a square and enter a digit.');
  }

  function finish(loaded) {
    S.done = true;
    if (runSince) { S.elapsed = elapsed(); runSince = 0; }
    var lvl = S.lvl, secs = Math.max(1, Math.round(S.elapsed)), isBest = false;
    if (!loaded) {
      solved[lvl] = 1; store.set('solved', Object.keys(solved).map(Number));
      if (best[lvl] === undefined || secs < best[lvl]) { best[lvl] = secs; isBest = true; store.set('best', best); }
      save(); paint(); UP.sfx('win');
    }
    var b = best[lvl] === undefined ? secs : best[lvl], last = lvl >= data.p.length - 1;
    setStatus('Solved in ' + fmt(secs) + '.');
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      result: { variant: data.p[S.lvl].n + '\u00D7' + data.p[S.lvl].n + ' \u00B7 Puzzle ' + (S.lvl + 1) },
      kicker: 'Puzzle solved',
      title: 'Cage targets met.',
      text: 'Solved in ' + fmt(secs) + '. ' + (isBest ? 'New best time for this puzzle.' : 'Best for this puzzle: ' + fmt(b) + '.'),
      stats: [['Time', fmt(secs)], ['Best', fmt(b)], ['Solved', solvedCount() + ' of ' + data.p.length]],
      actions: [
        { id: last ? 'first' : 'next', label: last ? 'Back to puzzle 1' : 'Next puzzle', kind: 'primary' },
        { id: 'close', label: 'View grid', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') newPuzzle(lvl + 1);
      else if (id === 'first') newPuzzle(0);
      else { S.dismissed = true; save(); focusCell(cur); }
    });
  }

  function inputDigit(d) {
    if (!S || S.done || !P || d < 1 || d > P.n) return;
    if (notesMode) {
      if (S.vals[sel] !== 0) { setStatus('This square already has a digit. Clear it before adding notes.'); UP.sfx('bad'); return; }
      startTimer();
      var sn0 = snap();
      S.notes[sel] ^= (1 << d);
      pushHistory(sn0); UP.sfx('tap'); save(); paint();
      setStatus('Note ' + d + (S.notes[sel] & (1 << d) ? ' added.' : ' removed.'));
      return;
    }
    startTimer();
    var sn = snap(), v = S.vals[sel];
    if (v === d) S.vals[sel] = 0;
    else {
      S.vals[sel] = d; S.notes[sel] = 0;
      var pr = peerList[sel];
      for (var k = 0; k < pr.length; k++) S.notes[pr[k]] &= ~(1 << d);
    }
    pushHistory(sn); UP.sfx('ok'); save(); paint();
    var an = analyze();
    if (an.win) { finish(false); return; }
    if (an.dupCount) setStatus('Digit ' + d + ' entered. ' + an.dupCount + ' square' + (an.dupCount === 1 ? '' : 's') + ' clash in a row or column.');
    else setStatus('Digit ' + d + ' entered in row ' + (Math.floor(sel / P.n) + 1) + ', column ' + (sel % P.n + 1) + '.');
  }

  function erase() {
    if (!S || S.done) return;
    if (!S.vals[sel] && !S.notes[sel]) return;
    startTimer();
    var sn = snap();
    S.vals[sel] = 0; S.notes[sel] = 0;
    pushHistory(sn); UP.sfx('tap'); save(); paint();
    setStatus('Square cleared.');
  }

  function toggleNotes() {
    if (!S) return;
    notesMode = !notesMode; paint(); UP.sfx('tap');
    setStatus(notesMode ? 'Notes mode on. Digits toggle pencil marks in the selected square.' : 'Notes mode off. Digits fill the selected square.');
  }

  function undo() {
    if (!S) return;
    if (S.undos <= 0) { setStatus('No undos left for this puzzle (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length) return;
    clearResult();
    S.undos--;
    var sn = S.hist.pop();
    S.vals = sn.vals.slice(); S.notes = sn.notes.slice(); S.done = false; S.dismissed = false;
    if (!runSince) runSince = now();
    UP.sfx('tap'); save(); paint();
    setStatus('Change undone. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left for this puzzle.');
    focusCell(cur);
  }

  function restart() { if (!data) return; UP.sfx('tap'); newPuzzle(S ? S.lvl : 0); focusCell(cur); }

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
      var n = data.p[s.lvl].n;
      S = { v: 1, lvl: s.lvl, vals: s.vals.slice(), notes: s.notes.slice(), hist: [], undos: Math.floor(s.undos), elapsed: Math.min(28800 * 4, s.elapsed), done: !!s.done, started: !!s.started, dismissed: !!s.dismissed };
      for (var k = 0; k < s.hist.length; k++) if (validSnap(s.hist[k], n)) S.hist.push({ vals: s.hist[k].vals.slice(), notes: s.hist[k].notes.slice() });
      if (S.hist.length > 12) S.hist = S.hist.slice(-12);
      P = data.p[S.lvl]; sel = 0; cur = 0;
      buildBoard(); syncLevelSelect();
      if (S.done && !analyze().win) S.done = false;
      if (S.done) {
        runSince = 0; paint();
        if (!S.dismissed) finish(true);
        else setStatus('Puzzle solved. View grid or pick another puzzle.');
        return;
      }
      if (S.started) runSince = now();
      paint();
      setStatus('Puzzle ' + (S.lvl + 1) + ' restored. ' + (S.started ? 'Timer running.' : 'Select a square and enter a digit.'));
      return;
    }
    newPuzzle(0);
  }

  /* ---------- events ---------- */
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', restart);
  el.level.addEventListener('change', function () { var v = Number(el.level.value); if (isFinite(v) && data && (!S || v !== S.lvl)) { UP.sfx('tap'); newPuzzle(v); focusCell(cur); } });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S || !P) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, n = P.n, dir = null;
    if (k === 'ArrowLeft') dir = [0, -1]; else if (k === 'ArrowRight') dir = [0, 1]; else if (k === 'ArrowUp') dir = [-1, 0]; else if (k === 'ArrowDown') dir = [1, 0];
    if (dir) {
      e.preventDefault();
      if (overlayOpen()) return;
      var r = Math.max(0, Math.min(n - 1, Math.floor(sel / n) + dir[0])), c = Math.max(0, Math.min(n - 1, sel % n + dir[1]));
      selectCell(r * n + c, true);
      return;
    }
    if (k === ' ' || k === 'Enter') { if (t && t.tagName === 'BUTTON') return; if (k === ' ') e.preventDefault(); return; }
    if (k >= '1' && k <= '9') { e.preventDefault(); if (!overlayOpen()) inputDigit(Number(k)); return; }
    if (k === '0' || k === 'Backspace' || k === 'Delete') { e.preventDefault(); if (!overlayOpen()) erase(); return; }
    if (k === 'n' || k === 'N') { e.preventDefault(); toggleNotes(); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); }
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseTimer(); else if (S && S.started && !S.done && !runSince) runSince = now(); });
  window.addEventListener('pagehide', pauseTimer);
  setInterval(function () { if (S && runSince && !S.done) el.time.textContent = fmt(elapsed()); }, 500);

  window.__cd = {
    get state() { return S; }, get puzzle() { return P; }, get data() { return data; }, get sel() { return sel; },
    select: selectCell, input: inputDigit, erase: erase, undo: undo, toggleNotes: toggleNotes, newPuzzle: newPuzzle, analyze: analyze
  };

  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); }).then(function (d) {
    if (!d || !Array.isArray(d.p) || !d.p.length) throw new Error('bad data');
    data = d; load();
  }).catch(function () {
    setStatus('The puzzle file could not be loaded. Check your connection and reload the page.');
  });
})();
