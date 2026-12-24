(function () {
  'use strict';
  var root = document.querySelector('[data-game="jigsaw"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('jigsaw');
  var el = { moves: root.querySelector('[data-jg-moves]'), time: root.querySelector('[data-jg-time]'), best: root.querySelector('[data-jg-best]'), board: root.querySelector('[data-jg-board]'), preview: root.querySelector('[data-jg-preview]'), full: root.querySelector('[data-jg-full]'), overlay: root.querySelector('[data-jg-overlay]'), status: root.querySelector('[data-jg-status]'), progress: root.querySelector('[data-jg-progress]'), hold: root.querySelector('[data-jg-hold]'), segs: Array.prototype.slice.call(root.querySelectorAll('[data-jg-size]')) };
  var S = null, sel = -1, runSince = 0, off = null, tiles = [], uiTimer = 0;
  var PAL = ['#e3b64a', '#8fae5f', '#7f9dca', '#a988c0', '#e0855a', '#6fb8ae', '#f2f1ec', '#1b1406'];
  function bestKey(size) { return 'best' + size; }
  function getBest(size) { var v = Number(store.get(bestKey(size), 0)); return v > 0 ? v : null; }
  function fresh(size) {
    var n = size * size, order = [], seed = Math.floor(Math.random() * 1e9) + 1, i;
    for (i = 0; i < n; i++) order.push(i);
    do { for (i = n - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; } } while (solved(order));
    return { size: size, seed: seed, order: order, moves: 0, elapsed: 0, started: false, done: false };
  }
  function solved(order) { for (var i = 0; i < order.length; i++) if (order[i] !== i) return false; return true; }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || [3, 4, 5].indexOf(s.size) < 0) return false;
    var n = s.size * s.size; if (!Array.isArray(s.order) || s.order.length !== n) return false;
    var seen = {}; for (var i = 0; i < n; i++) { var v = s.order[i]; if (typeof v !== 'number' || v < 0 || v >= n || v !== Math.floor(v) || seen[v]) return false; seen[v] = 1; }
    return typeof s.seed === 'number';
  }
  function load() {
    var s = store.get('state', null);
    if (valid(s)) S = { size: s.size, seed: s.seed, order: s.order.slice(), moves: Math.max(0, Number(s.moves) || 0), elapsed: Math.max(0, Number(s.elapsed) || 0), started: !!s.started, done: solved(s.order) };
    else S = fresh(4);
  }
  function nowMs() { return performance.now ? performance.now() : Date.now(); }
  function elapsed() { return S.elapsed + (runSince ? nowMs() - runSince : 0); }
  function fmt(ms) { return UP.fmt.time(Math.floor(ms / 1000)); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
  function scene(ctx, w, h, seed) {
    var r = rng(seed), i;
    var bg = PAL[Math.floor(r() * PAL.length)]; ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // big sun / moon
    ctx.fillStyle = PAL[Math.floor(r() * 6)]; ctx.beginPath(); ctx.arc(w * (0.2 + r() * 0.6), h * (0.18 + r() * 0.3), w * (0.14 + r() * 0.12), 0, Math.PI * 2); ctx.fill();
    // hills / triangles
    for (i = 0; i < 4; i++) {
      var base = h * (0.5 + i * 0.12), peak = base - h * (0.14 + r() * 0.22), x = w * (r() * 0.7 - 0.1);
      ctx.fillStyle = PAL[Math.floor(r() * 8)]; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + w * 0.28, peak); ctx.lineTo(x + w * (0.56 + r() * 0.2), h); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // stripes
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(r() * Math.PI);
    for (i = -6; i < 7; i += 2) { ctx.fillStyle = PAL[Math.floor(r() * 8)]; ctx.globalAlpha = 0.55; ctx.fillRect(-w, i * h / 12, w * 2, h / 24); }
    ctx.restore(); ctx.globalAlpha = 1;
    // dots grid
    var cols = 3 + Math.floor(r() * 4);
    for (i = 0; i < 18; i++) {
      ctx.fillStyle = PAL[Math.floor(r() * 8)]; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(w * (Math.floor(r() * cols) + 0.5) / cols, h * (Math.floor(r() * cols) + 0.5) / cols, w * (0.02 + r() * 0.035), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // crisp frame corners
    ctx.strokeStyle = 'rgba(20,14,6,0.55)'; ctx.lineWidth = w * 0.02; ctx.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
  }
  function makeScene() {
    off = document.createElement('canvas'); off.width = 480; off.height = 480;
    scene(off.getContext('2d'), 480, 480, S.seed);
    var fctx = el.full.getContext('2d'); fctx.clearRect(0, 0, 240, 240); fctx.drawImage(off, 0, 0, 240, 240);
  }
  function drawTile(cv, id) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), size = 96;
    cv.width = size * dpr; cv.height = size * dpr;
    var c = cv.getContext('2d'), src = 480 / S.size, col = id % S.size, row = Math.floor(id / S.size);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, size, size);
    c.drawImage(off, col * src, row * src, src, src, 0, 0, size, size);
  }
  function build() {
    el.board.replaceChildren(); tiles = [];
    el.board.style.gridTemplateColumns = 'repeat(' + S.size + ', minmax(0, 1fr))';
    el.board.setAttribute('aria-label', 'Jigsaw board, ' + S.size + ' by ' + S.size);
    for (var pos = 0; pos < S.order.length; pos++) {
      (function (p) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'jg-tile'; b.setAttribute('data-jg-pos', String(p)); b.setAttribute('aria-label', 'Position ' + (p + 1));
        var cv = document.createElement('canvas'); b.appendChild(cv);
        b.addEventListener('click', function () { click(p); });
        el.board.appendChild(b); tiles.push({ b: b, cv: cv });
      })(pos);
    }
  }
  function paint() {
    for (var p = 0; p < tiles.length; p++) {
      var t = tiles[p], id = S.order[p];
      drawTile(t.cv, id);
      t.b.className = 'jg-tile' + (p === sel ? ' is-sel' : '') + (id === p ? ' is-ok' : '');
      t.b.setAttribute('aria-label', 'Position row ' + (Math.floor(p / S.size) + 1) + ', column ' + (p % S.size + 1) + (p === sel ? ', selected' : ''));
      t.b.setAttribute('aria-pressed', String(p === sel));
    }
    var best = getBest(S.size), inPlace = 0;
    for (var i = 0; i < S.order.length; i++) if (S.order[i] === i) inPlace++;
    el.moves.textContent = String(S.moves); el.time.textContent = fmt(elapsed()); el.best.textContent = best === null ? '\u2013' : best + ' moves';
    el.progress.textContent = inPlace + '/' + S.order.length + ' in place';
    el.segs.forEach(function (b) { var on = Number(b.getAttribute('data-jg-size')) === S.size; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function paintTime() { if (S) el.time.textContent = fmt(elapsed()); }
  function startTick() { if (!uiTimer) uiTimer = setInterval(paintTime, 250); }
  function stopTick() { if (uiTimer) { clearInterval(uiTimer); uiTimer = 0; } }
  function startTimer() { if (!S.started) { S.started = true; runSince = nowMs(); startTick(); } }
  function stopTimer() { if (runSince) { S.elapsed = elapsed(); runSince = 0; } stopTick(); }
  function click(p) {
    if (!S || S.done) return;
    if (sel < 0) { sel = p; UP.sfx('tap'); paint(); setStatus('Tile selected. Pick another to swap.'); return; }
    if (sel === p) { sel = -1; paint(); setStatus('Selection cleared.'); return; }
    startTimer();
    var t = S.order[sel]; S.order[sel] = S.order[p]; S.order[p] = t; S.moves++; sel = -1;
    UP.sfx('ok');
    if (solved(S.order)) { save(); paint(); win(); return; }
    save(); paint(); setStatus('Swapped. ' + S.moves + ' move' + (S.moves === 1 ? '' : 's') + '.');
  }
  function win() {
    stopTimer(); S.done = true;
    var key = bestKey(S.size), prev = getBest(S.size), isBest = prev === null || S.moves < prev;
    if (isBest) store.set(key, S.moves);
    save(); paint();
    UP.sfx('win'); setStatus('Picture complete in ' + S.moves + ' moves.');
    var secs = fmt(S.elapsed);
    UP.result({ mount: el.overlay, kicker: S.size + '×' + S.size + ' puzzle', title: 'Picture complete.', text: (isBest ? 'New best for ' + S.size + '×' + S.size + '! ' : 'Best for ' + S.size + '×' + S.size + ': ' + getBest(S.size) + ' moves. ') + 'Solved in ' + S.moves + ' swaps.', stats: [['Moves', String(S.moves)], ['Time', secs], ['Best moves', String(getBest(S.size))], ['Grid', S.size + '×' + S.size]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View picture', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(S.size); else el.overlay.replaceChildren(); });
  }
  function newGame(size) {
    S = fresh(size || S.size); sel = -1; runSince = 0; stopTick(); el.overlay.replaceChildren(); el.preview.hidden = true;
    save(); makeScene(); build(); paint(); setStatus('Tap two tiles to swap them.');
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (runSince) { S.elapsed = elapsed(); runSince = 0; save(); }
      stopTick();
    } else if (S && S.started && !S.done) { runSince = nowMs(); startTick(); }
  });
  window.addEventListener('pagehide', function () { stopTick(); if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } else if (S) save(); });
  el.segs.forEach(function (b) { b.addEventListener('click', function () { var sz = Number(b.getAttribute('data-jg-size')); if (sz !== S.size) { UP.sfx('tap'); newGame(sz); } }); });
  root.querySelector('[data-jg-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(S.size); });
  function showPreview(on) { if (S.done) return; el.preview.hidden = !on; }
  el.hold.addEventListener('pointerdown', function (e) { e.preventDefault(); showPreview(true); });
  el.hold.addEventListener('pointerup', function () { showPreview(false); });
  el.hold.addEventListener('pointerleave', function () { showPreview(false); });
  el.hold.addEventListener('pointercancel', function () { showPreview(false); });
  el.hold.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); showPreview(true); } });
  el.hold.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') showPreview(false); });
  el.hold.addEventListener('blur', function () { showPreview(false); });
  window.__jg = { get state() { return S; }, click: click, newGame: newGame, set: function (s) { Object.assign(S, s); paint(); } };
  load(); makeScene(); build(); paint(); setStatus(S.done ? 'Picture complete.' : 'Tap two tiles to swap them.');
  if (S.started && !S.done) { runSince = nowMs(); startTick(); }
  if (S.done) setTimeout(win, 0);
})();
