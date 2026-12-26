(function () {
  'use strict';
  var root = document.querySelector('[data-game="memory-match"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('memory-match');
  var GLYPHS = ['★', '◆', '●', '▲', '■', '✦', '☾', '☀', '♠', '♣', '♥', '♦', '⚑', '✿', '⬟', '⬢', '❄', '♪', '⚓', '✈', '⚙', '☂', '✚', '☘'];
  var el = { moves: root.querySelector('[data-mm-moves]'), pairs: root.querySelector('[data-mm-pairs]'), time: root.querySelector('[data-mm-time]'), best: root.querySelector('[data-mm-best]'), board: root.querySelector('[data-mm-board]'), overlay: root.querySelector('[data-mm-overlay]'), status: root.querySelector('[data-mm-status]'), segs: Array.prototype.slice.call(root.querySelectorAll('[data-mm-size]')) };
  var S = null, busy = false, timer = 0, runSince = 0, endTimer = 0, uiTimer = 0, btns = [], faces = [], gen = 0, pending = null;
  function bestKey(size) { return 'best' + size; }
  function getBest(size) { var v = Number(store.get(bestKey(size), 0)); return v > 0 ? v : null; }
  function pairsFor(size) { return size === 4 ? 8 : 18; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fresh(size) {
    var pairs = pairsFor(size), cards = [];
    for (var i = 0; i < pairs; i++) { cards.push(i, i); }
    return { size: size, cards: shuffle(cards), open: [], matched: [], moves: 0, elapsed: 0, started: false, done: false };
  }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || (s.size !== 4 && s.size !== 6) || !Array.isArray(s.cards) || s.cards.length !== s.size * s.size) return false;
    var count = {};
    for (var i = 0; i < s.cards.length; i++) { var v = s.cards[i]; if (typeof v !== 'number' || v < 0 || v >= pairsFor(s.size) || v !== Math.floor(v)) return false; count[v] = (count[v] || 0) + 1; }
    for (var k in count) if (count[k] !== 2) return false;
    if (!Array.isArray(s.matched) || !Array.isArray(s.open)) return false;
    return true;
  }
  function load() {
    var s = store.get('state', null);
    if (valid(s)) {
      S = { size: s.size, cards: s.cards.slice(), open: Array.isArray(s.open) ? s.open.filter(function (i) { return i >= 0 && i < s.cards.length; }).slice(0, 2) : [], matched: s.matched.filter(function (i) { return i >= 0 && i < s.cards.length; }), moves: Math.max(0, Number(s.moves) || 0), elapsed: Math.max(0, Number(s.elapsed) || 0), started: !!s.started, done: !!s.done };
      if (S.open.length === 2) S.open = [];
      if (S.matched.length === S.cards.length) S.done = true;
    } else S = fresh(4);
  }
  function nowMs() { return performance.now ? performance.now() : Date.now(); }
  function elapsed() { return S.elapsed + (runSince ? nowMs() - runSince : 0); }
  function fmt(ms) { return UP.fmt.time(Math.floor(ms / 1000)); }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paintTime() { el.time.textContent = fmt(elapsed()); }
  function paintHud() {
    var best = getBest(S.size);
    el.moves.textContent = String(S.moves); el.pairs.textContent = (S.matched.length / 2) + '/' + pairsFor(S.size); el.time.textContent = fmt(elapsed()); el.best.textContent = best === null ? '\u2013' : best + ' moves';
    el.segs.forEach(function (b) { var on = Number(b.getAttribute('data-mm-size')) === S.size; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  function build() {
    el.board.replaceChildren(); btns = []; faces = [];
    el.board.setAttribute('data-size', String(S.size));
    el.board.setAttribute('aria-label', 'Memory board, ' + S.size + ' by ' + S.size);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < S.cards.length; i++) {
      (function (k, glyph) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'mm-card'; b.setAttribute('data-mm-i', String(k)); b.setAttribute('aria-label', 'Card ' + (k + 1) + ', face down');
        var sp = document.createElement('span'); sp.className = 'mm-face'; sp.setAttribute('aria-hidden', 'true'); sp.textContent = glyph;
        b.appendChild(sp);
        b.addEventListener('click', function () { flip(k); });
        frag.appendChild(b); btns.push(b); faces.push(glyph);
      })(i, GLYPHS[S.cards[i] % GLYPHS.length]);
    }
    el.board.appendChild(frag);
  }
  function paintCard(i) {
    var b = btns[i], done = S.matched.indexOf(i) !== -1, open = S.open.indexOf(i) !== -1, g = faces[i];
    var cls = 'mm-card' + (done ? ' is-done' : open ? ' is-open' : '');
    if (b.className !== cls) b.className = cls;
    var lab = 'Card ' + (i + 1) + (done ? ', matched ' + g : open ? ', ' + g : ', face down');
    if (b.getAttribute('aria-label') !== lab) b.setAttribute('aria-label', lab);
    if (b.disabled !== done) b.disabled = done;
  }
  function paint() {
    for (var i = 0; i < btns.length; i++) paintCard(i);
  }
  function startTimer() { if (!S.started) { S.started = true; runSince = nowMs(); startTick(); } }
  function stopTimer() { if (runSince) { S.elapsed = elapsed(); runSince = 0; } stopTick(); }
  function startTick() { if (!uiTimer) uiTimer = setInterval(paintTime, 250); }
  function stopTick() { if (uiTimer) { clearInterval(uiTimer); uiTimer = 0; } }
  function clearPending() {
    if (endTimer) { clearTimeout(endTimer); endTimer = 0; }
    pending = null;
  }
  function resolveMiss() {
    if (!pending) { busy = false; return; }
    var p = pending;
    clearPending();
    busy = false;
    if (p.gen !== gen || !S || S.done) return;
    S.open = [];
    save();
    paintCard(p.a); paintCard(p.b);
    paintHud();
    setStatus('Pick a card.');
  }
  function flip(i) {
    if (!S || S.done || S.matched.indexOf(i) !== -1) return;
    if (busy) {
      /* A new tap resolves a shown mismatch instead of making the player wait it out. */
      if (!pending || i === pending.a || i === pending.b) return;
      resolveMiss();
    }
    if (S.open.indexOf(i) !== -1) return;
    if (S.open.length === 0) startTimer();
    S.open.push(i); UP.sfx('tap');
    if (S.open.length < 2) { paintCard(i); paintHud(); save(); setStatus('Pick a second card.'); return; }
    S.moves++;
    var a = S.open[0], b = S.open[1];
    paintCard(a); paintCard(b);
    if (S.cards[a] === S.cards[b]) {
      S.matched.push(a, b); S.open = []; UP.sfx('ok');
      paintCard(a); paintCard(b); paintHud(); save();
      if (S.matched.length === S.cards.length) { win(); return; }
      setStatus('Match! ' + (S.matched.length / 2) + ' of ' + pairsFor(S.size) + ' pairs.');
      return;
    }
    busy = true; paintHud();
    btns[a].classList.add('is-bad'); btns[b].classList.add('is-bad');
    setStatus('Not a match. Remember those two.');
    pending = { a: a, b: b, gen: gen };
    endTimer = setTimeout(function () { endTimer = 0; resolveMiss(); }, UP.reducedMotion() ? 30 : 500);
  }
  function win() {
    stopTimer(); S.done = true; save();
    var key = bestKey(S.size), prev = getBest(S.size), isBest = prev === null || S.moves < prev;
    if (isBest) store.set(key, S.moves);
    paintHud();
    UP.sfx('win'); setStatus('Board cleared in ' + S.moves + ' moves.');
    var secs = fmt(S.elapsed);
    UP.result({ mount: el.overlay, kicker: 'Board cleared', title: 'All matched.', text: (isBest ? 'New best for ' + S.size + '×' + S.size + '! ' : 'Best for ' + S.size + '×' + S.size + ': ' + prev + ' moves. ') + 'You needed ' + S.moves + ' moves.', stats: [['Moves', String(S.moves)], ['Time', secs], ['Best moves', String(isBest ? S.moves : prev)], ['Board', S.size + '×' + S.size]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(S.size); else el.overlay.replaceChildren(); });
  }
  function newGame(size) {
    gen++; clearPending(); stopTick(); S = fresh(size || S.size); busy = false; runSince = 0; el.overlay.replaceChildren();
    save(); build(); paint(); paintHud(); setStatus('Flip two cards to find a pair.');
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (runSince) { S.elapsed = elapsed(); runSince = 0; save(); }
      stopTick();
    } else if (S && S.started && !S.done) { runSince = nowMs(); startTick(); }
  });
  window.addEventListener('pagehide', function () { stopTick(); if (S && runSince) { S.elapsed = elapsed(); runSince = 0; save(); } else if (S) save(); });
  el.segs.forEach(function (b) { b.addEventListener('click', function () { var sz = Number(b.getAttribute('data-mm-size')); if (sz !== S.size) { UP.sfx('tap'); newGame(sz); } }); });
  root.querySelector('[data-mm-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(S.size); });
  window.__mm = { get state() { return S; }, flip: flip, newGame: newGame };
  load(); build(); paint(); paintHud();
  if (S.started && !S.done) { runSince = nowMs(); startTick(); }
  if (S.done) { runSince = 0; setTimeout(function () { win(); }, 0); } else setStatus('Flip two cards to find a pair.');
})();
