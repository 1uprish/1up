(function () {
  'use strict';
  var root = document.querySelector('[data-game="match-3"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('match-3');
  var N = 8, KINDS = 6, GLYPHS = ['◆', '●', '▲', '■', '★', '✦'];
  var el = { score: root.querySelector('[data-m3-score]'), best: root.querySelector('[data-m3-best]'), moves: root.querySelector('[data-m3-moves]'), board: root.querySelector('[data-m3-board]'), overlay: root.querySelector('[data-m3-overlay]'), status: root.querySelector('[data-m3-status]') };
  var best = Number(store.get('best', 0)) || 0, S = null, sel = -1, cursor = 0, busy = false, btns = [];
  function idx(r, c) { return r * N + c; }
  function makeBoard() {
    var b, guard = 0;
    do {
      b = [];
      for (var i = 0; i < N * N; i++) {
        var opts = [];
        for (var k = 0; k < KINDS; k++) {
          var r = Math.floor(i / N), c = i % N;
          if (c >= 2 && b[i - 1] === k && b[i - 2] === k) continue;
          if (r >= 2 && b[i - N] === k && b[i - 2 * N] === k) continue;
          opts.push(k);
        }
        b.push(opts[Math.floor(Math.random() * opts.length)]);
      }
    } while (!hasMove(b) && ++guard < 80);
    return b;
  }
  function findMatches(b) {
    var hit = {};
    for (var r = 0; r < N; r++) for (var c = 0; c < N - 2; c++) { var v = b[idx(r, c)]; if (v === b[idx(r, c + 1)] && v === b[idx(r, c + 2)]) { var e = c + 2; while (e + 1 < N && b[idx(r, e + 1)] === v) e++; for (var x = c; x <= e; x++) hit[idx(r, x)] = 1; c = e - 1; } }
    for (var c2 = 0; c2 < N; c2++) for (var r2 = 0; r2 < N - 2; r2++) { var w = b[idx(r2, c2)]; if (w === b[idx(r2 + 1, c2)] && w === b[idx(r2 + 2, c2)]) { var e2 = r2 + 2; while (e2 + 1 < N && b[idx(e2 + 1, c2)] === w) e2++; for (var y = r2; y <= e2; y++) hit[idx(y, c2)] = 1; r2 = e2 - 1; } }
    return Object.keys(hit).map(Number);
  }
  function hasMove(b) {
    for (var i = 0; i < N * N; i++) {
      var r = Math.floor(i / N), c = i % N;
      if (c < N - 1) { var t = b.slice(); var tmp = t[i]; t[i] = t[i + 1]; t[i + 1] = tmp; if (findMatches(t).length) return true; }
      if (r < N - 1) { var t2 = b.slice(); var tmp2 = t2[i]; t2[i] = t2[i + N]; t2[i + N] = tmp2; if (findMatches(t2).length) return true; }
    }
    return false;
  }
  function fresh() { return { board: makeBoard(), score: 0, moves: 30, over: false }; }
  function save() { if (S) store.set('state', S); }
  function load() {
    var s = store.get('state', null);
    if (s && Array.isArray(s.board) && s.board.length === N * N && s.board.every(function (v) { return v >= 0 && v < KINDS && v === Math.floor(v); }) && typeof s.score === 'number' && typeof s.moves === 'number' && s.moves >= 0 && typeof s.over === 'boolean') S = { board: s.board.slice(), score: s.score, moves: s.moves, over: s.over };
    else S = fresh();
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function paintHud() { el.score.textContent = String(S.score); el.best.textContent = String(best); el.moves.textContent = String(S.moves); }
  function build() {
    el.board.replaceChildren(); btns = [];
    for (var i = 0; i < N * N; i++) {
      (function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'm3-cell'; b.setAttribute('role', 'gridcell'); b.setAttribute('data-m3-i', String(k));
        b.addEventListener('click', function () { click(k); });
        el.board.appendChild(b); btns.push(b);
      })(i);
    }
  }
  function paint(pops) {
    for (var i = 0; i < N * N; i++) {
      var b = btns[i], v = S.board[i];
      b.className = 'm3-cell m3-c' + v + (i === sel ? ' is-sel' : '') + (i === cursor ? ' is-cur' : '') + (pops && pops[i] ? ' is-pop' : '');
      b.textContent = GLYPHS[v];
      b.setAttribute('aria-label', 'Row ' + (Math.floor(i / N) + 1) + ', column ' + (i % N + 1) + ', ' + ['diamond', 'circle', 'triangle', 'square', 'star', 'spark'][v] + (i === sel ? ', selected' : ''));
    }
  }
  function saveBest() { if (S.score > best) { best = S.score; store.set('best', best); } }
  function pop(ids) { ids.forEach(function (i) { btns[i].classList.add('is-pop'); }); }
  function resolve(swapIds) {
    var cascade = 0, total = 0, guard = 0, lastCleared = [], popIds = {}, reshuffled = false;
    while (guard++ < 40) {
      var m = findMatches(S.board); if (!m.length) break;
      cascade++; total += m.length * 10 * cascade; lastCleared = m;
      m.forEach(function (i) { popIds[i] = 1; });
      var set = {}; m.forEach(function (i) { set[i] = 1; S.board[i] = -1; });
      for (var c = 0; c < N; c++) {
        var col = [];
        for (var r = N - 1; r >= 0; r--) if (S.board[idx(r, c)] !== -1) col.push(S.board[idx(r, c)]);
        for (var r2 = N - 1; r2 >= 0; r2--) S.board[idx(r2, c)] = col[N - 1 - r2] !== undefined ? col[N - 1 - r2] : Math.floor(Math.random() * KINDS);
      }
    }
    if (!hasMove(S.board)) { S.board = makeBoard(); reshuffled = true; }
    return { total: total, cascade: cascade, cleared: lastCleared.length, popIds: popIds, reshuffled: reshuffled };
  }
  function swap(i, j) {
    var t = S.board[i]; S.board[i] = S.board[j]; S.board[j] = t;
  }
  function trySwap(i, j) {
    if (S.over || busy) return false;
    var r1 = Math.floor(i / N), c1 = i % N, r2 = Math.floor(j / N), c2 = j % N;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    swap(i, j);
    var m = findMatches(S.board);
    if (!m.length) { swap(i, j); UP.sfx('bad'); setStatus('No match that way. Try another swap.'); paint(); return false; }
    S.moves--; sel = -1; cursor = j;
    var res = resolve();
    S.score += res.total;
    saveBest();
    if (S.moves <= 0) { S.over = true; save(); paintHud(); paint(); setStatus('Out of moves. Score ' + S.score + '.'); showEnd(); return true; }
    save(); paintHud(); paint(res.popIds); UP.sfx('ok');
    setStatus((res.reshuffled ? 'No moves left — board reshuffled. ' : '') + (res.cascade > 1 ? 'Cascade ×' + res.cascade + '! ' : 'Match! ') + '+' + res.total + ' points. ' + S.moves + ' moves left.');
    return true;
  }
  function click(i) {
    if (S.over || busy) return;
    if (sel < 0) { sel = i; cursor = i; UP.sfx('tap'); paint(); setStatus('Selected. Pick a neighbour to swap.'); return; }
    if (sel === i) { sel = -1; paint(); setStatus('Selection cleared.'); return; }
    var r1 = Math.floor(sel / N), c1 = sel % N, r2 = Math.floor(i / N), c2 = i % N;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) { trySwap(sel, i); return; }
    sel = i; cursor = i; UP.sfx('tap'); paint(); setStatus('Selected. Pick a neighbour to swap.');
  }
  function showEnd() {
    UP.result({ mount: el.overlay, kicker: 'Out of moves', title: 'Score ' + S.score, text: 'Best ' + best + '.', stats: [['Score', String(S.score)], ['Best', String(best)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else el.overlay.replaceChildren(); });
  }
  function newGame() { S = fresh(); sel = -1; cursor = 0; el.overlay.replaceChildren(); save(); paintHud(); paint(); setStatus('Swap two neighbouring gems to make a line of three.'); }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var r = Math.floor(cursor / N), c = cursor % N;
    if (e.key === 'ArrowLeft' && c > 0) { e.preventDefault(); cursor--; paint(); }
    else if (e.key === 'ArrowRight' && c < N - 1) { e.preventDefault(); cursor++; paint(); }
    else if (e.key === 'ArrowUp' && r > 0) { e.preventDefault(); cursor -= N; paint(); }
    else if (e.key === 'ArrowDown' && r < N - 1) { e.preventDefault(); cursor += N; paint(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); click(cursor); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });
  root.querySelector('[data-m3-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  window.__m3 = { get state() { return S; }, set: function (s) { Object.assign(S, s); paintHud(); paint(); }, trySwap: trySwap, resolve: resolve, findMatches: findMatches };
  load(); build(); paintHud(); paint(); if (S.over) showEnd(); else setStatus('Swap two neighbouring gems to make a line of three.');
})();
