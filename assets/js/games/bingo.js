(function () {
  'use strict';
  var root = document.querySelector('[data-game="bingo"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('bingo');
  var LETTERS = ['B', 'I', 'N', 'G', 'O'];
  var el = { calls: root.querySelector('[data-bg-calls]'), best: root.querySelector('[data-bg-best]'), left: root.querySelector('[data-bg-left]'), card: root.querySelector('[data-bg-card]'), ball: root.querySelector('[data-bg-ball]'), letter: root.querySelector('[data-bg-letter]'), num: root.querySelector('[data-bg-num]'), call: root.querySelector('[data-bg-call]'), auto: root.querySelector('[data-bg-auto]'), status: root.querySelector('[data-bg-status]'), overlay: root.querySelector('[data-bg-overlay]') };
  var best = Number(store.get('best', 0)) || 0, S = null, autoTimer = 0;
  var LINES = [[0,1,2,3,4],[5,6,7,8,9],[10,11,12,13,14],[15,16,17,18,19],[20,21,22,23,24],[0,5,10,15,20],[1,6,11,16,21],[2,7,12,17,22],[3,8,13,18,23],[4,9,14,19,24],[0,6,12,18,24],[4,8,12,16,20]];
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fresh() {
    var card = [], i, c, r, cols = [];
    for (c = 0; c < 5; c++) { var pool = []; for (i = 1; i <= 15; i++) pool.push(c * 15 + i); shuffle(pool); cols.push(pool); }
    for (r = 0; r < 5; r++) for (c = 0; c < 5; c++) card.push(cols[c][r]);
    card[12] = 0;
    var daubed = []; for (i = 0; i < 25; i++) daubed.push(i === 12);
    return { card: card, called: [], daubed: daubed, calls: 0, done: false, auto: false, dismissed: false };
  }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || !Array.isArray(s.card) || s.card.length !== 25 || !Array.isArray(s.called) || !Array.isArray(s.daubed) || s.daubed.length !== 25) return false;
    var seen = {};
    for (var i = 0; i < 25; i++) {
      var v = s.card[i], col = i % 5;
      if (i === 12) { if (v !== 0) return false; continue; }
      if (typeof v !== 'number' || v < col * 15 + 1 || v > col * 15 + 15 || v !== Math.floor(v) || seen[v]) return false; seen[v] = 1;
    }
    if (!s.called.every(function (n) { return typeof n === 'number' && n >= 1 && n <= 75 && n === Math.floor(n); })) return false;
    if (new Set(s.called).size !== s.called.length) return false;
    return typeof s.calls === 'number';
  }
  function load() {
    var s = store.get('state', null);
    if (valid(s)) S = { card: s.card.slice(), called: s.called.slice(), daubed: s.daubed.map(Boolean), calls: s.calls, done: !!s.done, auto: !!s.auto, dismissed: !!s.dismissed };
    else S = fresh();
    S.daubed[12] = true;
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function current() { return S.called.length ? S.called[S.called.length - 1] : 0; }
  function letterOf(n) { return LETTERS[Math.min(4, Math.floor((n - 1) / 15))]; }
  function paintHud() {
    el.calls.textContent = String(S.calls); el.best.textContent = best ? best + ' calls' : '\u2013'; el.left.textContent = String(75 - S.called.length);
    var cur = current();
    el.letter.textContent = cur ? letterOf(cur) : '\u2013'; el.num.textContent = cur ? String(cur) : '\u2013';
    el.ball.setAttribute('aria-label', cur ? 'Called: ' + letterOf(cur) + ' ' + cur : 'No number called yet');
    el.call.disabled = S.done || S.called.length >= 75;
    el.auto.textContent = 'Auto: ' + (S.auto ? 'on' : 'off'); el.auto.setAttribute('aria-pressed', String(S.auto)); el.auto.disabled = S.done;
  }
  var cardKey = '', cellEls = [];
  function buildCard() {
    var frag = document.createDocumentFragment(), c, k;
    cellEls = [];
    for (c = 0; c < 5; c++) { var h = document.createElement('div'); h.className = 'bg-head'; h.textContent = LETTERS[c]; frag.appendChild(h); }
    for (k = 0; k < 25; k++) {
      (function (i) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-bg-i', String(i)); b.setAttribute('role', 'gridcell');
        b.addEventListener('click', function () { daub(i); });
        cellEls[i] = b; frag.appendChild(b);
      })(k);
    }
    el.card.replaceChildren(frag);
    cardKey = S.card.join(',');
  }
  function paintCard() {
    var key = S.card.join(',');
    if (key !== cardKey || cellEls.length !== 25) buildCard();
    for (var k = 0; k < 25; k++) {
      var v = S.card[k], b = cellEls[k];
      if (v === 0) {
        if (b.className !== 'bg-cell is-free is-daubed') b.className = 'bg-cell is-free is-daubed';
        if (b.textContent !== 'FREE') b.textContent = 'FREE';
        b.disabled = true;
        b.removeAttribute('aria-pressed');
        if (b.getAttribute('aria-label') !== 'Free centre square, marked') b.setAttribute('aria-label', 'Free centre square, marked');
        continue;
      }
      var called = S.called.indexOf(v) !== -1, daubed = S.daubed[k];
      var cls = 'bg-cell' + (called ? ' is-called' : '') + (daubed ? ' is-daubed' : '');
      if (b.className !== cls) b.className = cls;
      var txt = String(v);
      if (b.textContent !== txt) b.textContent = txt;
      b.disabled = false;
      var pr = String(daubed);
      if (b.getAttribute('aria-pressed') !== pr) b.setAttribute('aria-pressed', pr);
      var lab = LETTERS[k % 5] + ' column, number ' + v + (daubed ? ', daubed' : called ? ', called' : ', not called');
      if (b.getAttribute('aria-label') !== lab) b.setAttribute('aria-label', lab);
    }
  }
  function paint() { paintHud(); paintCard(); }
  function checkWin() {
    for (var l = 0; l < LINES.length; l++) { var line = LINES[l], ok = true; for (var k = 0; k < 5; k++) if (!S.daubed[line[k]]) { ok = false; break; } if (ok) return true; }
    return false;
  }
  function daub(i) {
    if (!S || S.done) return;
    var v = S.card[i]; if (v === 0 || S.daubed[i]) return;
    if (S.called.indexOf(v) === -1) { setStatus(v + ' has not been called yet.'); UP.sfx('bad'); var b = el.card.querySelector('[data-bg-i="' + i + '"]'); if (b) { b.classList.add('is-bad'); setTimeout(function () { b.classList.remove('is-bad'); }, 240); } return; }
    S.daubed[i] = true; UP.sfx('ok'); save(); paint();
    if (checkWin()) { S.done = true; stopAuto(); save(); win(); return; }
    var need = 5;
    for (var l = 0; l < LINES.length; l++) { var c = 0; for (var k = 0; k < 5; k++) if (!S.daubed[LINES[l][k]]) c++; if (c < need) need = c; }
    setStatus(v + ' daubed. Closest line needs ' + need + ' more.');
  }
  function callNumber(n) {
    if (!S || S.done) return false;
    if (S.called.indexOf(n) !== -1) return false;
    S.called.push(n); S.calls++; UP.sfx('tap'); save(); paint();
    setStatus(letterOf(n) + ' ' + n + ' called.' + (S.card.indexOf(n) !== -1 ? ' It is on your card.' : ' Not on your card.'));
    return true;
  }
  function callNext() {
    if (!S || S.done) return;
    var pool = []; for (var n = 1; n <= 75; n++) if (S.called.indexOf(n) === -1) pool.push(n);
    if (!pool.length) { setStatus('All 75 numbers have been called.'); return; }
    callNumber(pool[Math.floor(Math.random() * pool.length)]);
  }
  function win() {
    var calls = S.calls, isBest = !best || calls < best; if (isBest) { best = calls; store.set('best', best); }
    UP.sfx('win'); setStatus('Bingo in ' + calls + ' calls!'); paintHud();
    UP.result({ mount: el.overlay, kicker: 'Bingo!', title: calls + ' calls', text: (isBest ? 'New best! ' : 'Best: ' + best + ' calls. ') + 'You completed a line on your card.', stats: [['Calls', String(calls)], ['Best', String(best)], ['Numbers left', String(75 - S.called.length)]], actions: [{ id: 'again', label: 'New card', kind: 'primary' }, { id: 'close', label: 'View card', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else { S.dismissed = true; save(); el.overlay.replaceChildren(); } });
  }
  function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = 0; } S.auto = false; }
  function startAuto() {
    if (autoTimer) clearInterval(autoTimer);
    S.auto = true; save(); paintHud();
    autoTimer = setInterval(function () { if (!S || S.done || document.hidden) return; callNext(); }, 1900);
  }
  function toggleAuto() { if (!S || S.done) return; if (S.auto) { stopAuto(); save(); paintHud(); setStatus('Auto calling paused.'); } else { startAuto(); setStatus('Auto calling on. One number every couple of seconds.'); } }
  function newGame() {
    stopAuto(); S = fresh(); el.overlay.replaceChildren(); save(); paint(); setStatus('Press Call next or switch on Auto.');
  }
  el.call.addEventListener('click', callNext);
  el.auto.addEventListener('click', toggleAuto);
  root.querySelector('[data-bg-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    if (e.key === ' ' && (!t || t.tagName !== 'BUTTON')) { e.preventDefault(); callNext(); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S && S.auto && !S.done && !autoTimer) startAuto(); });
  window.__bg = { get state() { return S; }, callNext: callNext, callNumber: callNumber, daub: daub, newGame: newGame };
  load(); paint(); setStatus(S.done ? 'Bingo in ' + S.calls + ' calls!' : 'Press Call next or switch on Auto.');
  if (S.auto && !S.done) startAuto();
  if (S.done && !S.dismissed) setTimeout(function () { win(); }, 0);
})();
