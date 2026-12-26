(function () {
  'use strict';
  var root = document.querySelector('[data-game="gomoku"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('gomoku');
  var N = 15, CELLS = N * N, cv = root.querySelector('[data-gk-canvas]'), ctx = cv.getContext('2d');
  var el = { turn: root.querySelector('[data-gk-turn]'), wins: root.querySelector('[data-gk-wins]'), losses: root.querySelector('[data-gk-losses]'), draws: root.querySelector('[data-gk-draws]'), modes: Array.prototype.slice.call(root.querySelectorAll('[data-gk-mode]')), levels: Array.prototype.slice.call(root.querySelectorAll('[data-gk-level]')), overlay: root.querySelector('[data-gk-overlay]'), status: root.querySelector('[data-gk-status]'), undo: root.querySelector('[data-gk-undo]') };
  var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  var S = null, timer = 0, stats = { w: 0, l: 0, d: 0 }, cur = 112;
  function levelLabel() { var l = S && S.level ? S.level : 'medium'; return l.charAt(0).toUpperCase() + l.slice(1); }
  function ensureLb() {
    var c = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: stats.w, d: stats.d, l: stats.l };
    if (!c || typeof c !== 'object' || Array.isArray(c) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      c = {};
      var bucket = S && S.mode === 'cpu' ? S.level : 'medium';
      c[bucket] = { w: s.w, d: s.d, l: s.l };
      store.set('lb', c);
      store.set('lbSrc', { w: s.w, d: s.d, l: s.l });
    }
    return c;
  }
  function syncLbSrc() { store.set('lbSrc', { w: stats.w, d: stats.d, l: stats.l }); }
  function hudRecord() {
    if (!S || S.mode !== 'cpu') return { w: stats.w, d: stats.d, l: stats.l };
    ensureLb();
    return UP.lbLocal.get(store, 'lb', S.level) || { w: 0, d: 0, l: 0 };
  }
  function lbResult(outcome) {
    if (!S || S.mode !== 'cpu') return { excluded: true, outcome: 'neutral' };
    ensureLb();
    var rec = UP.lbLocal.get(store, 'lb', S.level) || { w: 0, d: 0, l: 0 };
    return {
      metric: { label: 'Wins', value: rec.w, display: String(rec.w), hi: true },
      variant: 'vs Computer \u00B7 ' + levelLabel(),
      details: [['Record', rec.w + 'W \u00B7 ' + rec.d + 'D \u00B7 ' + rec.l + 'L'], ['Moves', String(S.history.length)]],
      outcome: outcome,
      excluded: false,
    };
  }
  function fresh(mode, level) { return { board: new Array(CELLS).fill(0), turn: 1, mode: mode || 'cpu', level: level || 'medium', winner: 0, over: false, last: -1, history: [], undos: UP.UNDO_MAX || 3, recorded: false }; }
  function save() { if (S) store.set('state', S); }
  function valid(s) {
    if (!s || !Array.isArray(s.board) || s.board.length !== CELLS || !s.board.every(function (v) { return v === 0 || v === 1 || v === 2; })) return false;
    return ['cpu', 'pvp'].indexOf(s.mode) >= 0 && ['easy', 'medium', 'hard'].indexOf(s.level) >= 0 && Array.isArray(s.history);
  }
  function load() {
    var s = store.get('state', null); S = valid(s) ? s : fresh();
    if (typeof S.undos !== 'number' || S.undos < 0 || S.undos > 3) S.undos = UP.UNDO_MAX || 3;
    if (typeof S.recorded !== 'boolean') S.recorded = !!S.over;
    var st = store.get('stats', null); if (st && typeof st === 'object') { stats.w = Math.max(0, Math.floor(Number(st.w) || 0)); stats.l = Math.max(0, Math.floor(Number(st.l) || 0)); stats.d = Math.max(0, Math.floor(Number(st.d) || 0)); }
  }
  function setStatus(t) { el.status.textContent = t || ''; }
  function lineLen(b, r, c, dr, dc, p) { var n = 0, rr = r + dr, cc = c + dc; while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === p) { n++; rr += dr; cc += dc; } return n; }
  function winnerAt(b, idx, p) { var r = Math.floor(idx / N), c = idx % N; for (var d = 0; d < 4; d++) { if (1 + lineLen(b, r, c, DIRS[d][0], DIRS[d][1], p) + lineLen(b, r, c, -DIRS[d][0], -DIRS[d][1], p) >= 5) return true; } return false; }
  function drawBoard() {
    var cs = getComputedStyle(root), line = cs.getPropertyValue('--ui-line-strong').trim() || '#999', accent = cs.getPropertyValue('--ui-accent').trim() || '#f40';
    var dark = document.documentElement.classList.contains('dark');
    var dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 360;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, w);
    var pad = w * 0.045, step = (w - pad * 2) / (N - 1);
    ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, w / 420);
    for (var i = 0; i < N; i++) { var q = pad + i * step; ctx.beginPath(); ctx.moveTo(q, pad); ctx.lineTo(q, w - pad); ctx.stroke(); ctx.beginPath(); ctx.moveTo(pad, q); ctx.lineTo(w - pad, q); ctx.stroke(); }
    ctx.fillStyle = line; [[3, 3], [3, 11], [7, 7], [11, 3], [11, 11]].forEach(function (p) { ctx.beginPath(); ctx.arc(pad + p[1] * step, pad + p[0] * step, Math.max(2, step * 0.11), 0, Math.PI * 2); ctx.fill(); });
    for (var k = 0; k < CELLS; k++) {
      var v = S.board[k]; if (!v) continue;
      var r = Math.floor(k / N), c = k % N, x = pad + c * step, y = pad + r * step, rad = step * 0.43;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
      if (v === 1) {
        ctx.fillStyle = dark ? '#0b0b0a' : '#1c1b19'; ctx.fill();
        if (dark) { ctx.strokeStyle = 'rgba(244, 240, 230, 0.55)'; ctx.lineWidth = Math.max(1.2, w / 360); ctx.stroke(); }
        ctx.strokeStyle = dark ? 'rgba(244, 240, 230, 0.78)' : '#fdfcf7'; ctx.lineWidth = Math.max(1, w / 420); ctx.beginPath(); ctx.arc(x, y, rad * 0.62, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = '#fbf9f2'; ctx.fill(); ctx.strokeStyle = dark ? '#d8d3c4' : '#2a2823'; ctx.lineWidth = Math.max(1.6, w / 240); ctx.stroke();
        ctx.fillStyle = '#2a2823'; ctx.beginPath(); ctx.arc(x, y, rad * 0.18, 0, Math.PI * 2); ctx.fill();
      }
      if (k === S.last) { ctx.strokeStyle = accent; ctx.lineWidth = Math.max(2, w / 200); ctx.beginPath(); ctx.arc(x, y, rad + Math.max(1.5, step * 0.08), 0, Math.PI * 2); ctx.stroke(); }
    }
    if (!S.over && !(S.mode === 'cpu' && S.turn === 2) && cur >= 0) {
      var cr = Math.floor(cur / N), cc = cur % N, cx = pad + cc * step, cy = pad + cr * step, half = step * 0.5;
      ctx.strokeStyle = accent; ctx.lineWidth = Math.max(1.8, w / 260); ctx.lineJoin = 'round';
      ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
    }
  }
  function turnStatus() {
    if (S.over) return S.winner === 0 ? 'Board full. It is a draw.' : S.winner === 1 ? (S.mode === 'cpu' ? 'You win.' : 'Black wins.') : (S.mode === 'cpu' ? 'Computer wins.' : 'White wins.');
    if (S.mode === 'cpu') return S.turn === 2 ? 'Computer is thinking…' : S.history.length ? 'Your move.' : 'You are Black. Tap an intersection or use the arrow keys and Enter to start.';
    return (S.turn === 1 ? 'Black' : 'White') + ' to move.';
  }
  function paint() {
    el.turn.textContent = S.over ? (S.winner === 1 ? 'Black wins' : S.winner === 2 ? 'White wins' : 'Draw') : (S.turn === 1 ? 'Black' : 'White');
    var hr = hudRecord(); el.wins.textContent = String(hr.w); el.losses.textContent = String(hr.l); el.draws.textContent = String(hr.d);
    el.modes.forEach(function (b) { var on = b.getAttribute('data-gk-mode') === S.mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    el.levels.forEach(function (b) { var on = b.getAttribute('data-gk-level') === S.level; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = S.mode !== 'cpu'; });
    UP.undoUi(el.undo, S.undos, S.history.length > 0, false);
    drawBoard();
  }
  function record(winner) {
    if (S.mode === 'cpu') {
      ensureLb();
      if (winner === 1) stats.w++; else if (winner === 2) stats.l++; else stats.d++;
      store.set('stats', stats);
      UP.lbLocal.add(store, 'lb', S.level, winner === 1 ? 'win' : winner === 2 ? 'loss' : 'draw');
      syncLbSrc();
    }
  }
  function unrecord(winner) {
    if (S.mode !== 'cpu') return;
    if (winner === 1) stats.w = Math.max(0, stats.w - 1); else if (winner === 2) stats.l = Math.max(0, stats.l - 1); else stats.d = Math.max(0, stats.d - 1);
    store.set('stats', stats);
    var cur = store.get('lb', null), b = cur && typeof cur === 'object' ? cur[S.level] : null;
    if (b && typeof b === 'object') {
      var k = winner === 1 ? 'w' : winner === 2 ? 'l' : 'd';
      b[k] = Math.max(0, (Number(b[k]) || 0) - 1);
      store.set('lb', cur);
    }
    syncLbSrc();
  }
  function endGame(winner) {
    S.over = true; S.winner = winner;
    if (!S.recorded) { record(winner); S.recorded = true; }
    if (winner === 0) setStatus('Board full. It is a draw.');
    else setStatus((winner === 1 ? 'Black' : 'White') + ' wins with five in a row.');
    save(); paint();
    var title = S.mode === 'cpu' ? (winner === 1 ? 'You win.' : winner === 2 ? 'Computer wins.' : 'Draw.') : (winner === 1 ? 'Black wins.' : winner === 2 ? 'White wins.' : 'Draw.');
    UP.sfx(winner === 2 && S.mode === 'cpu' ? 'lose' : winner === 0 ? 'tap' : 'win');
    UP.result({ mount: el.overlay, result: lbResult(winner === 1 ? 'win' : winner === 2 ? 'loss' : 'draw'), kicker: S.mode === 'cpu' ? 'Vs Computer · ' + S.level : '2 Players', title: title, text: winner === 0 ? 'All 225 intersections are filled.' : (winner === 1 ? 'Black' : 'White') + ' lined up five in a row after ' + S.history.length + ' moves.', stats: [['Moves', String(S.history.length)], ['Wins', String(hudRecord().w)], ['Losses', String(hudRecord().l)], ['Draws', String(hudRecord().d)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(S.mode, S.level); else el.overlay.replaceChildren(); });
  }
  function place(idx, who) {
    if (S.over || S.board[idx] !== 0) return false;
    var p = who || S.turn;
    cur = idx;
    S.board[idx] = p; S.last = idx; S.history.push({ i: idx, p: p }); UP.sfx('tap');
    if (winnerAt(S.board, idx, p)) { endGame(p); return true; }
    if (S.history.length >= CELLS) { endGame(0); return true; }
    S.turn = p === 1 ? 2 : 1; save(); paint();
    if (S.mode === 'cpu' && S.turn === 2 && !S.over) { setStatus('Computer is thinking…'); clearTimeout(timer); timer = setTimeout(aiMove, UP.reducedMotion() ? 20 : 260); }
    else setStatus(turnStatus());
    return true;
  }
  function candidates() {
    var seen = {}, out = [], i, r, c, dr, dc;
    if (!S.history.length) return [Math.floor(CELLS / 2)];
    for (var h = 0; h < S.history.length; h++) { var base = S.history[h].i, br = Math.floor(base / N), bc = base % N; for (dr = -2; dr <= 2; dr++) for (dc = -2; dc <= 2; dc++) { r = br + dr; c = bc + dc; if (r < 0 || c < 0 || r >= N || c >= N) continue; i = r * N + c; if (S.board[i] === 0 && !seen[i]) { seen[i] = 1; out.push(i); } } }
    return out;
  }
  function pointScore(idx, p) {
    var r = Math.floor(idx / N), c = idx % N, total = 0, b = S.board;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], cnt = 1, open = 0, rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === p) { cnt++; rr += dr; cc += dc; }
      if (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === 0) open++;
      rr = r - dr; cc = c - dc;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === p) { cnt++; rr -= dr; cc -= dc; }
      if (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === 0) open++;
      if (cnt >= 5) total += 1000000;
      else if (cnt === 4) total += open === 2 ? 120000 : open === 1 ? 30000 : 0;
      else if (cnt === 3) total += open === 2 ? 12000 : open === 1 ? 1200 : 0;
      else if (cnt === 2) total += open === 2 ? 500 : open === 1 ? 80 : 0;
      else if (cnt === 1) total += open === 2 ? 12 : 2;
    }
    return total;
  }
  function aiMove() {
    if (!S || S.over || S.mode !== 'cpu' || S.turn !== 2) return;
    var cand = candidates(), pick = -1;
    if (S.level === 'easy') { pick = cand[Math.floor(Math.random() * cand.length)]; }
    else {
      var best = -1, defW = S.level === 'hard' ? 1.15 : 0.95;
      cand.forEach(function (idx) {
        var sc = pointScore(idx, 2) * 1.1 + pointScore(idx, 1) * defW + (Math.abs(Math.floor(idx / N) - 7) + Math.abs(idx % N - 7)) * -0.4 + Math.random() * 0.5;
        if (sc > best) { best = sc; pick = idx; }
      });
    }
    if (pick >= 0) place(pick, 2);
  }
  function posFromEvent(e) { var r = cv.getBoundingClientRect(), w = r.width, pad = w * 0.045, step = (w - pad * 2) / (N - 1); var x = e.clientX - r.left, y = e.clientY - r.top; var c = Math.round((x - pad) / step), rr = Math.round((y - pad) / step); if (c < 0 || rr < 0 || c >= N || rr >= N) return -1; var dx = x - (pad + c * step), dy = y - (pad + rr * step); if (Math.hypot(dx, dy) > step * 0.55) return -1; return rr * N + c; }
  cv.addEventListener('click', function (e) {
    if (!S || S.over) return;
    if (S.mode === 'cpu' && S.turn === 2) return;
    var idx = posFromEvent(e); if (idx < 0) return;
    place(idx, S.turn);
  });
  cv.addEventListener('pointerdown', function () { try { cv.focus({ preventScroll: true }); } catch (e) {} });
  function undo() {
    if (!S || !S.history.length) return;
    if (S.undos <= 0) { setStatus('No undos left this game (max 3).'); return; }
    S.undos--;
    clearTimeout(timer); el.overlay.replaceChildren();
    var n = S.mode === 'cpu' ? 2 : 1;
    if (S.over) { if (S.recorded) { unrecord(S.winner); S.recorded = false; } S.over = false; S.winner = 0; n = S.mode === 'cpu' ? 2 : 1; }
    for (var k = 0; k < n && S.history.length; k++) { var h = S.history.pop(); S.board[h.i] = 0; }
    S.last = S.history.length ? S.history[S.history.length - 1].i : -1;
    if (S.mode === 'cpu' && S.history.length && S.history[S.history.length - 1].p === 2) { var h2 = S.history.pop(); S.board[h2.i] = 0; S.last = S.history.length ? S.history[S.history.length - 1].i : -1; }
    S.turn = S.mode === 'cpu' ? 1 : (S.history.length ? (S.history[S.history.length - 1].p === 1 ? 2 : 1) : 1);
    UP.sfx('tap'); save(); paint();
    setStatus(S.mode === 'cpu' ? (S.history.length ? 'Move taken back. Your move.' : 'Move taken back. You are Black to start.') : 'Move taken back. ' + (S.turn === 1 ? 'Black' : 'White') + ' to move.');
  }
  function newGame(mode, level) {
    clearTimeout(timer); el.overlay.replaceChildren(); cur = 112; S = fresh(mode || S.mode, level || S.level); save(); paint(); setStatus(S.mode === 'cpu' ? 'You are Black. Tap an intersection or use the arrow keys and Enter to start.' : 'Black to move.');
  }
  el.undo.addEventListener('click', undo);
  root.querySelector('[data-gk-new]').addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  el.modes.forEach(function (b) { b.addEventListener('click', function () { var m = b.getAttribute('data-gk-mode'); if (m !== S.mode) { UP.sfx('tap'); newGame(m, S.level); } }); });
  el.levels.forEach(function (b) { b.addEventListener('click', function () { var l = b.getAttribute('data-gk-level'); if (l !== S.level) { UP.sfx('tap'); newGame(S.mode, l); } }); });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return; var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var key = e.key, k = key.toLowerCase();
    if (t === cv && !S.over && !(S.mode === 'cpu' && S.turn === 2)) {
      var r0 = Math.floor(cur / N), c0 = cur % N, moved = false;
      if (key === 'ArrowUp') { r0 = Math.max(0, r0 - 1); moved = true; }
      else if (key === 'ArrowDown') { r0 = Math.min(N - 1, r0 + 1); moved = true; }
      else if (key === 'ArrowLeft') { c0 = Math.max(0, c0 - 1); moved = true; }
      else if (key === 'ArrowRight') { c0 = Math.min(N - 1, c0 + 1); moved = true; }
      if (moved) { e.preventDefault(); cur = r0 * N + c0; drawBoard(); setStatus('Cursor row ' + (r0 + 1) + ', column ' + (c0 + 1) + '.'); return; }
      if (key === 'Enter' || key === ' ') { e.preventDefault(); if (S.board[cur] === 0) place(cur, S.turn); return; }
    }
    if (k === 'u') { e.preventDefault(); undo(); } else if (k === 'n') { e.preventDefault(); newGame(); }
  });
  window.addEventListener('resize', drawBoard);
  if (window.MutationObserver) new MutationObserver(function () { drawBoard(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').addEventListener) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawBoard);
  window.__gk = { get state() { return S; }, place: place, undo: undo, newGame: newGame, aiMove: aiMove, winnerAt: winnerAt, pointScore: pointScore, xy: function (r, c) { var b = cv.getBoundingClientRect(), w = b.width, pad = w * 0.045, step = (w - pad * 2) / (N - 1); return { x: b.left + pad + c * step, y: b.top + pad + r * step }; } };
  load(); paint(); setStatus(turnStatus());
  if (S.over) setTimeout(function () { el.overlay.replaceChildren(); UP.result({ mount: el.overlay, result: lbResult(S.winner === 1 ? 'win' : S.winner === 2 ? 'loss' : 'draw'), kicker: 'Game over', title: S.winner === 1 ? (S.mode === 'cpu' ? 'You win.' : 'Black wins.') : S.winner === 2 ? (S.mode === 'cpu' ? 'Computer wins.' : 'White wins.') : 'Draw.', text: 'Finished in ' + S.history.length + ' moves.', stats: [['Moves', String(S.history.length)], ['Wins', String(hudRecord().w)], ['Losses', String(hudRecord().l)], ['Draws', String(hudRecord().d)]], actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'close', label: 'View board', kind: 'ghost' }] }).then(function (id) { if (id === 'again') newGame(); else el.overlay.replaceChildren(); }); }, 0);
  else if (S.mode === 'cpu' && S.turn === 2) setTimeout(aiMove, UP.reducedMotion() ? 20 : 260);
})();
