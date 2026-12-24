/* Water Sort · 1UP. Six tubes, four colours, capacity four. A pour moves the top
   contiguous colour block into an empty tube or onto the same colour, as far as it fits.
   Every shuffle is checked by a depth-first solver before it is dealt. Undo is capped at 3
   per puzzle. Keyboard: 1-6 select/pour, U undo, N new. State persists in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="water-sort"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('water-sort');
  var CAP = 4, TUBES = 6, COLORS = 4;
  var HEX = ['#e3b64a', '#8fae5f', '#7f9dca', '#a988c0', '#e0855a', '#6fb8ae'];
  var GLYPH = ['◆', '●', '▲', '■', '★', '✦'];
  var NAME = ['gold', 'green', 'blue', 'purple', 'orange', 'teal'];
  var UNDO_MAX = UP.UNDO_MAX || 3;
  var el = { moves: root.querySelector('[data-ws-moves]'), best: root.querySelector('[data-ws-best]'), solved: root.querySelector('[data-ws-solved]'), undo: root.querySelector('[data-undo]'), fresh: root.querySelector('[data-new]'), tubes: root.querySelector('[data-tubes]'), overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]') };
  var S = null, sel = -1, busy = false, resultToken = 0, best = 0, solvedCount = 0;

  function cloneTubes(t) { return t.map(function (a) { return a.slice(); }); }
  function topRun(tube) { if (!tube.length) return 0; var c = tube[tube.length - 1], n = 0; for (var i = tube.length - 1; i >= 0 && tube[i] === c; i--) n++; return n; }
  function isComplete(tube) { return tube.length === CAP && tube.every(function (c) { return c === tube[0]; }); }
  function won(tubes) { return tubes.every(function (t) { return !t.length || isComplete(t); }); }
  function canPour(tubes, a, b) {
    if (a === b) return false;
    var src = tubes[a], dst = tubes[b];
    if (!src.length || dst.length >= CAP) return false;
    var c = src[src.length - 1];
    return !dst.length || dst[dst.length - 1] === c;
  }
  function pourState(tubes, a, b) {
    var n = Math.min(topRun(tubes[a]), CAP - tubes[b].length), c = tubes[a][tubes[a].length - 1];
    for (var i = 0; i < n; i++) { tubes[a].pop(); tubes[b].push(c); }
    return n;
  }
  function solvable(start) {
    var seen = new Set(), stack = [cloneTubes(start)], limit = 40000;
    function key(t) { return t.map(function (a) { return a.join(''); }).sort().join('|'); }
    while (stack.length && limit-- > 0) {
      var cur = stack.pop();
      if (won(cur)) return true;
      var k = key(cur); if (seen.has(k)) continue; seen.add(k);
      for (var a = 0; a < cur.length; a++) for (var b = 0; b < cur.length; b++) if (canPour(cur, a, b)) {
        var nx = cloneTubes(cur); pourState(nx, a, b); stack.push(nx);
      }
    }
    return false;
  }
  function shuffleTubes(seed) {
    var a = seed >>> 0;
    function rnd() { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }
    for (var tries = 0; tries < 60; tries++) {
      var units = [];
      for (var c = 0; c < COLORS; c++) for (var u = 0; u < CAP; u++) units.push(c);
      for (var i = units.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = units[i]; units[i] = units[j]; units[j] = t; }
      var tubes = [];
      for (var k = 0; k < TUBES; k++) tubes.push(k < COLORS ? units.slice(k * CAP, k * CAP + CAP) : []);
      if (tubes.some(function (t) { return t.length && isComplete(t); })) continue;
      if (solvable(tubes)) return { tubes: tubes, seed: (seed + tries * 7919) >>> 0 };
    }
    return { tubes: [[0, 1, 0, 2], [1, 2, 1, 0], [2, 0, 2, 1], [0, 1, 2, 0], [1, 2, 0, 1], [2, 0, 1, 2]], seed: seed >>> 0 };
  }
  function fresh(seed) {
    var g = shuffleTubes(seed || ((Math.random() * 0xffffffff) >>> 0));
    return { v: 1, start: cloneTubes(g.tubes), tubes: cloneTubes(g.tubes), moves: 0, hist: [], undos: UNDO_MAX, done: false, seed: g.seed, dismissed: false };
  }
  function valid(s) {
    if (!s || !Array.isArray(s.tubes) || s.tubes.length !== TUBES || !Array.isArray(s.start) || s.start.length !== TUBES) return false;
    var count = [0, 0, 0, 0, 0, 0];
    for (var i = 0; i < TUBES; i++) {
      var t = s.tubes[i]; if (!Array.isArray(t) || t.length > CAP) return false;
      for (var j = 0; j < t.length; j++) { var c = t[j]; if (c !== Math.floor(c) || c < 0 || c >= COLORS) return false; count[c]++; }
    }
    return count[0] === CAP && count[1] === CAP && count[2] === CAP && count[3] === CAP;
  }
  function save() { if (S) store.set('state', S); }
  function load() {
    best = Math.max(0, Number(store.get('best', 0)) || 0);
    solvedCount = Math.max(0, Number(store.get('solved', 0)) || 0);
    var s = store.get('state', null);
    if (valid(s)) {
      S = { v: 1, start: cloneTubes(s.start), tubes: cloneTubes(s.tubes), moves: Math.max(0, Math.floor(Number(s.moves) || 0)), hist: Array.isArray(s.hist) ? s.hist.filter(valid).slice(-12) : [], undos: typeof s.undos === 'number' && s.undos >= 0 && s.undos <= UNDO_MAX ? Math.floor(s.undos) : UNDO_MAX, done: !!s.done, seed: Number(s.seed) || 1, dismissed: !!s.dismissed };
      if (S.done && !won(S.tubes)) S.done = false;
    } else S = fresh();
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function tubeLabel(t, i) {
    if (!t.length) return 'Tube ' + (i + 1) + ', empty';
    return 'Tube ' + (i + 1) + ', bottom to top: ' + t.map(function (c) { return NAME[c]; }).join(', ');
  }
  function paint() {
    el.moves.textContent = String(S.moves);
    el.best.textContent = best ? String(best) : '–';
    el.solved.textContent = String(solvedCount);
    UP.undoUi(el.undo, S.undos, S.hist.length > 0, S.done);
    el.tubes.replaceChildren();
    for (var i = 0; i < TUBES; i++) {
      (function (k) {
        var t = S.tubes[k], b = document.createElement('button');
        b.type = 'button'; b.className = 'ws-tube' + (k === sel ? ' is-sel' : '') + (isComplete(t) ? ' is-done' : '');
        b.setAttribute('data-tube', String(k)); b.setAttribute('aria-label', tubeLabel(t, k) + (k === sel ? ', selected' : '')); b.setAttribute('aria-pressed', String(k === sel));
        var inner = document.createElement('span'); inner.className = 'ws-stack';
        for (var slot = CAP - 1; slot >= 0; slot--) {
          var u = document.createElement('span'); u.className = 'ws-unit' + (slot < t.length ? ' is-on' : '');
          if (slot < t.length) { var c = t[slot]; u.style.background = HEX[c]; u.textContent = GLYPH[c]; }
          inner.appendChild(u);
        }
        b.appendChild(inner);
        b.addEventListener('click', function () { pick(k); });
        el.tubes.appendChild(b);
      })(i);
    }
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function finish(loaded) {
    S.done = true;
    if (!loaded) {
      solvedCount++; store.set('solved', solvedCount);
      var isBest = !best || S.moves < best; if (isBest) { best = S.moves; store.set('best', best); }
      save(); paint(); UP.sfx('win');
    } else { save(); paint(); }
    var isBest2 = best === S.moves;
    if (loaded && S.dismissed) return;
    var tok = ++resultToken;
    UP.result({ mount: el.overlay, kicker: 'Puzzle cleared', title: 'All sorted.', text: 'Solved in ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '. ' + (isBest2 ? 'New best.' : 'Best ' + best + '.'), stats: [['Moves', String(S.moves)], ['Best', String(best)], ['Solved', String(solvedCount)]], actions: [{ id: 'new', label: 'New puzzle', kind: 'primary' }, { id: 'close', label: 'View tubes', kind: 'ghost' }] }).then(function (id) { if (tok !== resultToken) return; el.overlay.replaceChildren(); if (id === 'new') newPuzzle(); else { S.dismissed = true; save(); } });
  }
  function pick(i) {
    if (!S || S.done || busy) return;
    if (sel < 0) {
      if (!S.tubes[i].length) { setStatus('Tube ' + (i + 1) + ' is empty. Pick a tube with liquid.'); UP.sfx('bad'); return; }
      sel = i; UP.sfx('tap'); paint(); setStatus('Tube ' + (i + 1) + ' selected. Pick a matching colour or an empty tube.'); return;
    }
    if (sel === i) { sel = -1; UP.sfx('tap'); paint(); setStatus('Selection cleared.'); return; }
    if (!canPour(S.tubes, sel, i)) {
      if (S.tubes[i].length >= CAP) setStatus('That tube is full.');
      else setStatus('You can only pour onto the same colour or into an empty tube.');
      UP.sfx('bad'); sel = i; paint(); return;
    }
    var a = sel, snap = cloneTubes(S.tubes);
    var n = pourState(S.tubes, a, i);
    S.hist.push({ tubes: snap, moves: S.moves }); if (S.hist.length > 12) S.hist.shift();
    S.moves++; sel = -1; UP.sfx('ok'); save(); paint();
    if (won(S.tubes)) { finish(); return; }
    setStatus('Poured ' + n + ' unit' + (n === 1 ? '' : 's') + ' into tube ' + (i + 1) + '. ' + S.moves + ' moves.');
  }
  function undo() {
    if (!S || S.done) return;
    if (S.undos <= 0) { setStatus('No undos left for this puzzle (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length) return;
    S.undos--;
    var h = S.hist.pop(); S.tubes = cloneTubes(h.tubes); S.moves = h.moves; sel = -1;
    UP.sfx('tap'); save(); paint(); setStatus('Move undone. ' + S.moves + ' moves. ' + S.undos + ' undo' + (S.undos === 1 ? '' : 's') + ' left.');
  }
  function newPuzzle() {
    clearResult(); S = fresh(); sel = -1; busy = false; save(); paint(); UP.sfx('tap'); setStatus('New shuffle. Tap a tube to pick up its top colour.');
  }
  el.undo.addEventListener('click', undo);
  el.fresh.addEventListener('click', newPuzzle);
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key >= '1' && e.key <= '6') { e.preventDefault(); pick(Number(e.key) - 1); }
    else if (e.key === 'u' || e.key === 'U') { e.preventDefault(); undo(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newPuzzle(); }
  });
  window.__ws = { get state() { return S; }, pick: pick, undo: undo, newPuzzle: newPuzzle, solvable: solvable };
  load(); paint();
  setStatus(S.done ? 'Solved.' : 'Tap a tube to pick up its top colour.');
  if (S.done) finish(true);
})();
