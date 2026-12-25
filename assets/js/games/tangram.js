/* Tangram · 1UP. Seven-piece dissection puzzle with 12 silhouettes.
   Pieces (area in a 4x4 square coordinate system, total 16): two large triangles (4 each),
   one medium triangle (2), two small triangles (1 each), a square (2) and a parallelogram (2).
   Pieces rotate in 45 degree steps and can be flipped. Each silhouette in the data file was
   built by an exact tiling solver, so every target placement is a valid dissection of the
   outline. A piece locks when its shape and centroid match a free target of its own type
   (the two large triangles and the two small triangles are interchangeable). All seven locked
   solves the silhouette. Hint places the next piece, up to 3 per silhouette; there is no undo.
   Reference: https://en.wikipedia.org/wiki/Tangram
   Progress (piece positions, rotations, locks, hints, solved list) persists in UP.store. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="tangram"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('tangram'), HINT_MAX = 3;
  var DATA_URL = '/assets/data/tangram.json', S2 = Math.SQRT1_2, SNAP = 4.6, FIT = 82;
  var CANON = [
    [[0, 0], [4, 0], [2, 2]], [[0, 0], [4, 0], [2, 2]], [[0, 0], [2, 0], [0, 2]],
    [[0, 0], [2, 0], [1, 1]], [[0, 0], [2, 0], [1, 1]], [[0, 0], [1, 1], [0, 2], [-1, 1]], [[0, 0], [2, 0], [3, 1], [1, 1]]
  ];
  var NAMES = ['Large triangle 1', 'Large triangle 2', 'Medium triangle', 'Small triangle 1', 'Small triangle 2', 'Square', 'Parallelogram'];
  var TYPE = ['L', 'L', 'M', 'S', 'S', 'Q', 'P'];
  var ZORDER = [0, 1, 2, 6, 5, 3, 4];
  var SLOTS = [[28, 30], [72, 70], [72, 28], [26, 74], [74, 74], [50, 22], [50, 78]];
  var el = {
    level: root.querySelector('[data-level]'), placed: root.querySelector('[data-tg-placed]'), solved: root.querySelector('[data-tg-solved]'),
    fresh: root.querySelector('[data-new]'), board: root.querySelector('[data-board]'), sil: root.querySelector('[data-sil]'),
    pieces: root.querySelector('[data-pieces]'), rotate: root.querySelector('[data-rotate]'), flip: root.querySelector('[data-flip]'),
    hint: root.querySelector('[data-hint]'), overlay: root.querySelector('[data-overlay]'), status: root.querySelector('[data-status]')
  };
  var data = null, P = null, S = null, targets = [], scale = 1, ox = 0, oy = 0, sel = -1, polyEls = [], drag = null, solved = {}, resultToken = 0, cache = {};

  function setStatus(t) { el.status.textContent = t || ''; }
  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function solvedCount() { return Object.keys(solved).length; }
  function save() { if (S) store.set('state', S); }
  function placedCount() { var n = 0; for (var i = 0; i < 7; i++) if (S.pieces[i][4] >= 0) n++; return n; }

  /* ---------- geometry ---------- */
  function rot45(p) { return [(p[0] - p[1]) * S2, (p[0] + p[1]) * S2]; }
  function orient(pts, k, f) { return pts.map(function (p) { var q = f ? [-p[0], p[1]] : [p[0], p[1]]; for (var i = 0; i < k; i++) q = rot45(q); return q; }); }
  function centroid(pts) { var x = 0, y = 0; for (var i = 0; i < pts.length; i++) { x += pts[i][0]; y += pts[i][1]; } return [x / pts.length, y / pts.length]; }
  function shapeKey(pts) { return pts.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).sort().join(' '); }
  function local(pi, k, f) {
    var key = pi + ':' + k + ':' + f;
    if (!cache[key]) { var pts = orient(CANON[pi], k, f), c = centroid(pts); cache[key] = { pts: pts.map(function (p) { return [p[0] - c[0], p[1] - c[1]]; }), key: '' }; cache[key].key = shapeKey(cache[key].pts); }
    return cache[key];
  }
  function setup(lvl) {
    P = data.p[lvl];
    scale = FIT / Math.max(P.w, P.h);
    ox = (100 - P.w * scale) / 2; oy = (100 - P.h * scale) / 2;
    targets = P.t.map(function (t, idx) {
      var pi = t[0], k = t[3], f = t[4], lp = local(pi, k, f), c = centroid(orient(CANON[pi], k, f));
      return { idx: idx, piece: pi, type: TYPE[pi], k: k, f: f, key: lp.key, cx: ox + (t[1] + c[0]) * scale, cy: oy + (t[2] + c[1]) * scale, pts: lp.pts.map(function (p) { return [p[0] * scale, p[1] * scale]; }) };
    });
  }
  function clampToBoard(i) {
    var p = S.pieces[i], lp = local(i, p[2], p[3]), minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (var k = 0; k < lp.pts.length; k++) { var q = lp.pts[k], x = q[0] * scale, y = q[1] * scale; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    p[0] = maxx - minx >= 98 ? 50 : Math.max(1 - minx, Math.min(99 - maxx, p[0]));
    p[1] = maxy - miny >= 98 ? 50 : Math.max(1 - miny, Math.min(99 - maxy, p[1]));
  }
  function targetTaken(ti, except) { for (var j = 0; j < 7; j++) if (j !== except && S.pieces[j][4] === ti) return true; return false; }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || typeof s.lvl !== 'number' || s.lvl < 0 || s.lvl >= data.p.length || s.lvl !== Math.floor(s.lvl)) return false;
    if (!Array.isArray(s.pieces) || s.pieces.length !== 7) return false;
    var i, used = {};
    for (i = 0; i < 7; i++) {
      var p = s.pieces[i];
      if (!Array.isArray(p) || p.length !== 5) return false;
      if (typeof p[0] !== 'number' || typeof p[1] !== 'number' || !isFinite(p[0]) || !isFinite(p[1]) || p[0] < 0 || p[0] > 100 || p[1] < 0 || p[1] > 100) return false;
      if (typeof p[2] !== 'number' || p[2] < 0 || p[2] > 7 || p[2] !== Math.floor(p[2])) return false;
      if (p[3] !== 0 && p[3] !== 1) return false;
      if (typeof p[4] !== 'number' || p[4] < -1 || p[4] > 6 || p[4] !== Math.floor(p[4])) return false;
      if (p[4] >= 0) { if (used[p[4]] || targets[p[4]].type !== TYPE[i]) return false; used[p[4]] = 1; }
    }
    return true;
  }

  /* ---------- rendering ---------- */
  function buildSilhouette() {
    el.sil.replaceChildren();
    targets.forEach(function (t) {
      var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', t.pts.map(function (q) { return (q[0] + t.cx).toFixed(2) + ',' + (q[1] + t.cy).toFixed(2); }).join(' '));
      el.sil.appendChild(poly);
    });
  }
  function buildPieces() {
    el.pieces.replaceChildren(); polyEls = [];
    ZORDER.forEach(function (i) {
      var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('class', 'tg-piece tg-pc' + i); poly.setAttribute('data-tg-piece', String(i));
      poly.setAttribute('tabindex', '0'); poly.setAttribute('role', 'button');
      poly.addEventListener('pointerdown', function (e) { onDown(e, i); });
      poly.addEventListener('pointermove', onMove);
      poly.addEventListener('pointerup', onUp);
      poly.addEventListener('pointercancel', onUp);
      poly.addEventListener('focus', function () { if (sel !== i && S && !drag) { sel = i; paint(); } });
      el.pieces.appendChild(poly); polyEls[i] = poly;
    });
  }
  function bringToFront(i) { if (polyEls[i] && el.pieces.lastChild !== polyEls[i]) el.pieces.appendChild(polyEls[i]); }
  function restack() {
    if (!S) return;
    var locked = [], loose = [], i;
    for (i = 0; i < 7; i++) { if (!polyEls[i]) continue; (S.pieces[i][4] >= 0 ? locked : loose).push(polyEls[i]); }
    locked.forEach(function (n) { el.pieces.appendChild(n); });
    loose.forEach(function (n) { el.pieces.appendChild(n); });
  }
  function paint() {
    if (!S || !P) return;
    var i, n = placedCount();
    el.placed.textContent = n + '/7';
    el.solved.textContent = solvedCount() + '/' + data.p.length;
    var opts = el.level.options;
    for (i = 0; i < opts.length; i++) opts[i].textContent = data.p[i].name + (solved[i] ? ' ✓' : '');
    el.level.value = String(S.lvl);
    for (i = 0; i < 7; i++) {
      var p = S.pieces[i], lp = local(i, p[2], p[3]), poly = polyEls[i];
      poly.setAttribute('points', lp.pts.map(function (q) { return (q[0] * scale).toFixed(2) + ',' + (q[1] * scale).toFixed(2); }).join(' '));
      poly.setAttribute('transform', 'translate(' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + ')');
      poly.setAttribute('class', 'tg-piece tg-pc' + i + (p[4] >= 0 ? ' is-locked' : '') + (sel === i ? ' is-sel' : ''));
      poly.setAttribute('aria-label', NAMES[i] + (p[4] >= 0 ? ', locked in place' : sel === i ? ', selected' : ''));
      poly.setAttribute('aria-pressed', String(sel === i));
    }
    var locked = sel >= 0 && S.pieces[sel][4] >= 0, noSel = sel < 0 || locked;
    var hintsLeft = Math.max(0, HINT_MAX - (S.hints || 0));
    el.rotate.disabled = noSel; el.flip.disabled = noSel;
    el.hint.disabled = S.done || n >= 7 || hintsLeft <= 0;
    el.hint.textContent = 'Hint (' + hintsLeft + ')';
    el.hint.setAttribute('aria-label', hintsLeft > 0 ? 'Place the next piece as a hint, ' + hintsLeft + ' left' : 'Hint, no hints left for this silhouette');
  }

  /* ---------- game flow ---------- */
  function newPuzzle(lvl) {
    clearResult();
    lvl = Math.max(0, Math.min(data.p.length - 1, lvl));
    setup(lvl);
    var pieces = [];
    S = { v: 1, lvl: lvl, pieces: pieces, hints: 0, done: false, dismissed: false };
    for (var i = 0; i < 7; i++) { pieces.push([SLOTS[i][0], SLOTS[i][1], (i * 3 + lvl * 2 + 1) % 8, 0, -1]); clampToBoard(i); }
    sel = -1; drag = null;
    buildSilhouette(); buildPieces(); save(); paint();
    setStatus('Silhouette ' + (lvl + 1) + ' of ' + data.p.length + ': ' + P.name + '. Drag the pieces to fill it.');
  }

  function finish(loaded) {
    S.done = true;
    if (!loaded) { solved[S.lvl] = 1; store.set('solved', Object.keys(solved).map(Number)); save(); paint(); UP.sfx('win'); }
    var lvl = S.lvl, last = lvl >= data.p.length - 1;
    setStatus('Silhouette complete: ' + P.name + '.');
    if (loaded && S.dismissed) return;
    var tok = ++resultToken;
    UP.result({
      mount: el.overlay,
      kicker: 'Silhouette complete',
      title: P.name + ' filled.',
      text: 'All seven pieces are in place. ' + (S.hints ? 'Hints used: ' + S.hints + '.' : 'Solved without a hint.'),
      stats: [['Pieces', '7 of 7'], ['Hints used', String(S.hints)], ['Solved', solvedCount() + ' of ' + data.p.length]],
      actions: [
        { id: last ? 'first' : 'next', label: last ? 'Back to puzzle 1' : 'Next silhouette', kind: 'primary' },
        { id: 'close', label: 'View board', kind: 'ghost' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'next') newPuzzle(lvl + 1);
      else if (id === 'first') newPuzzle(0);
      else { S.dismissed = true; save(); }
    });
  }

  function trySnap(i) {
    var p = S.pieces[i], lp = local(i, p[2], p[3]), best = null, bestD = SNAP, closeWrong = false;
    for (var k = 0; k < targets.length; k++) {
      var t = targets[k];
      if (t.type !== TYPE[i] || targetTaken(t.idx, i)) continue;
      var d = Math.hypot(t.cx - p[0], t.cy - p[1]);
      if (d >= SNAP) continue;
      if (t.key === lp.key) { if (!best || d < bestD) { best = t; bestD = d; } }
      else closeWrong = true;
    }
    if (best) { p[0] = best.cx; p[1] = best.cy; p[4] = best.idx; return 'snap'; }
    return closeWrong ? 'wrong' : 'none';
  }
  function afterSnap(i) {
    var n = placedCount();
    if (n === 7) { finish(false); return; }
    setStatus(NAMES[i] + ' locked in place. ' + n + ' of 7 pieces placed.');
  }

  function rotate() {
    if (!S || S.done || overlayOpen()) return;
    if (sel < 0) { setStatus('Select a piece first, then rotate it.'); return; }
    var p = S.pieces[sel];
    if (p[4] >= 0) { setStatus(NAMES[sel] + ' is locked in place.'); return; }
    p[2] = (p[2] + 1) % 8; p[0] = Math.max(4, Math.min(96, p[0])); p[1] = Math.max(4, Math.min(96, p[1]));
    if (trySnap(sel) === 'snap') { restack(); UP.sfx('ok'); save(); paint(); afterSnap(sel); return; }
    UP.sfx('tap'); save(); paint();
    setStatus('Rotated the ' + NAMES[sel].toLowerCase() + ' by 45 degrees.');
  }
  function flip() {
    if (!S || S.done || overlayOpen()) return;
    if (sel < 0) { setStatus('Select a piece first, then flip it.'); return; }
    var p = S.pieces[sel];
    if (p[4] >= 0) { setStatus(NAMES[sel] + ' is locked in place.'); return; }
    p[3] = p[3] ? 0 : 1; p[0] = Math.max(4, Math.min(96, p[0])); p[1] = Math.max(4, Math.min(96, p[1]));
    if (trySnap(sel) === 'snap') { restack(); UP.sfx('ok'); save(); paint(); afterSnap(sel); return; }
    UP.sfx('tap'); save(); paint();
    setStatus('Flipped the ' + NAMES[sel].toLowerCase() + '.');
  }
  function moveSel(dx, dy) {
    if (!S || S.done || overlayOpen()) return;
    if (sel < 0) { setStatus('Select a piece first, then move it with the arrow keys.'); return; }
    var p = S.pieces[sel];
    if (p[4] >= 0) { setStatus(NAMES[sel] + ' is locked in place.'); return; }
    p[0] = Math.max(0, Math.min(100, p[0] + dx)); p[1] = Math.max(0, Math.min(100, p[1] + dy));
    var res = trySnap(sel);
    if (res === 'snap') { restack(); UP.sfx('ok'); save(); paint(); afterSnap(sel); return; }
    save(); paint();
    if (res === 'wrong') setStatus('Close, but the shape does not match. Rotate or flip the piece and try again.');
    else setStatus('Moved the ' + NAMES[sel].toLowerCase() + '. Press R to rotate, F to flip, or drag it onto the outline.');
  }
  function hint() {
    if (!S || S.done || overlayOpen()) return;
    if ((S.hints || 0) >= HINT_MAX) { setStatus('No hints left for this silhouette (max ' + HINT_MAX + ').'); UP.sfx('bad'); return; }
    var i = -1, k;
    for (k = 0; k < 7; k++) if (S.pieces[k][4] < 0) { i = k; break; }
    if (i < 0) return;
    var t = null;
    for (k = 0; k < targets.length; k++) {
      var q = targets[k];
      if (q.type !== TYPE[i] || targetTaken(q.idx, i)) continue;
      if (q.piece === i) { t = q; break; }
      if (!t) t = q;
    }
    if (!t) return;
    var p = S.pieces[i];
    p[0] = t.cx; p[1] = t.cy; p[2] = t.k; p[3] = t.f; p[4] = t.idx; S.hints++; sel = i;
    restack(); UP.sfx('ok'); save(); paint();
    if (placedCount() === 7) { finish(false); return; }
    setStatus('Hint: placed the ' + NAMES[i].toLowerCase() + '. ' + placedCount() + ' of 7 pieces placed.');
  }
  function restart() { if (!data) return; UP.sfx('tap'); newPuzzle(S ? S.lvl : 0); }

  /* ---------- pointer: select and drag pieces ---------- */
  function onDown(e, i) {
    if (!S || S.done || overlayOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var p = S.pieces[i];
    sel = i; if (p[4] < 0) bringToFront(i); paint();
    if (p[4] >= 0) { setStatus(NAMES[i] + ' is locked in place.'); return; }
    var rect = el.board.getBoundingClientRect();
    drag = { i: i, id: e.pointerId, x0: e.clientX, y0: e.clientY, px: p[0], py: p[1], unit: 100 / rect.width, moved: false };
    try { polyEls[i].setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = (e.clientX - drag.x0) * drag.unit, dy = (e.clientY - drag.y0) * drag.unit;
    if (Math.abs(dx) + Math.abs(dy) > 0.6) drag.moved = true;
    var p = S.pieces[drag.i];
    p[0] = Math.max(0, Math.min(100, drag.px + dx)); p[1] = Math.max(0, Math.min(100, drag.py + dy));
    polyEls[drag.i].setAttribute('transform', 'translate(' + p[0].toFixed(2) + ' ' + p[1].toFixed(2) + ')');
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    try { polyEls[d.i].releasePointerCapture(e.pointerId); } catch (err) {}
    var p = S.pieces[d.i];
    if (e.type === 'pointercancel') { p[0] = d.px; p[1] = d.py; paint(); return; }
    if (!d.moved) { paint(); setStatus(NAMES[d.i] + ' selected. Drag it, use the arrow keys, or press R to rotate.'); return; }
    var res = trySnap(d.i);
    if (res === 'snap') { restack(); UP.sfx('ok'); save(); paint(); afterSnap(d.i); }
    else if (res === 'wrong') { UP.sfx('bad'); save(); paint(); setStatus('Close, but the shape does not match. Rotate or flip the piece and try again.'); }
    else { UP.sfx('move'); save(); paint(); setStatus(NAMES[d.i] + ' moved. Bring it onto the outline to snap it in.'); }
  }

  /* ---------- load ---------- */
  function load() {
    var sv = store.get('solved', []); solved = {};
    if (Array.isArray(sv)) sv.forEach(function (x) { if (typeof x === 'number' && x >= 0 && x < data.p.length) solved[x] = 1; });
    el.level.replaceChildren();
    data.p.forEach(function (p, i) { var o = document.createElement('option'); o.value = String(i); o.textContent = p.name; el.level.appendChild(o); });
    var s = store.get('state', null);
    if (s && typeof s.lvl === 'number' && s.lvl >= 0 && s.lvl < data.p.length && s.lvl === Math.floor(s.lvl)) {
      setup(s.lvl);
      if (validState(s)) {
        S = { v: 1, lvl: s.lvl, pieces: s.pieces.map(function (p) { return [p[0], p[1], p[2], p[3], p[4]]; }), hints: Math.min(HINT_MAX, Math.max(0, Math.floor(Number(s.hints) || 0))), done: false, dismissed: !!s.dismissed };
        sel = -1; drag = null; buildSilhouette(); buildPieces(); restack();
        if (placedCount() === 7) { S.done = true; paint(); finish(true); return; }
        paint();
        setStatus('Silhouette ' + (S.lvl + 1) + ': ' + P.name + ' restored. ' + placedCount() + ' of 7 pieces placed.');
        return;
      }
    }
    newPuzzle(0);
  }

  /* ---------- events ---------- */
  el.rotate.addEventListener('click', rotate);
  el.flip.addEventListener('click', flip);
  el.hint.addEventListener('click', hint);
  el.fresh.addEventListener('click', restart);
  el.level.addEventListener('change', function () { var v = Number(el.level.value); if (isFinite(v) && data && (!S || v !== S.lvl)) { UP.sfx('tap'); newPuzzle(v); } });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key, dx = 0, dy = 0;
    if (k === 'ArrowLeft') dx = -1; else if (k === 'ArrowRight') dx = 1; else if (k === 'ArrowUp') dy = -1; else if (k === 'ArrowDown') dy = 1;
    if (dx || dy) { e.preventDefault(); var step = e.shiftKey ? 6 : 2; moveSel(dx * step, dy * step); return; }
    if (k === 'Enter' || k === ' ') {
      if (tag === 'BUTTON') return; // native button activation
      e.preventDefault();
      if (overlayOpen()) return;
      if (t && t.getAttribute && t.getAttribute('data-tg-piece') !== null) {
        sel = Number(t.getAttribute('data-tg-piece')); if (S.pieces[sel][4] < 0) bringToFront(sel); paint();
        setStatus(NAMES[sel] + (S.pieces[sel][4] >= 0 ? ' is locked in place.' : ' selected. Use the arrow keys to move it, R to rotate, F to flip.'));
      }
      return;
    }
    if (k === 'r' || k === 'R') { e.preventDefault(); rotate(); return; }
    if (k === 'f' || k === 'F') { e.preventDefault(); flip(); return; }
    if (k === 'h' || k === 'H') { e.preventDefault(); hint(); return; }
    if (k === 'Escape') { if (sel >= 0) { sel = -1; paint(); setStatus('Selection cleared.'); } }
  });

  window.__tg = {
    get state() { return S; }, get puzzle() { return P; }, get data() { return data; }, get sel() { return sel; }, get targets() { return targets; },
    rotate: rotate, flip: flip, hint: hint, newPuzzle: newPuzzle, restart: restart, moveSel: moveSel, trySnap: trySnap,
    select: function (i) { sel = i; bringToFront(i); paint(); }
  };

  fetch(DATA_URL).then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); }).then(function (d) {
    if (!d || !Array.isArray(d.p) || !d.p.length) throw new Error('bad data');
    data = d; load();
  }).catch(function () {
    setStatus('The silhouette file could not be loaded. Check your connection and reload the page.');
  });
})();
