/* Chinese Checkers · 1UP. Classic star board of 121 holes (central hexagon of side 5 plus six
   triangular points of 10 holes). Seats: 2 (right and left points), 3 (upper-right, lower-right
   and left points, aiming at the opposite, empty point) or 6 (all points). Each seat has 10 pegs.
   A move is either one step to an adjacent empty hole or a chain of one or more jumps over any
   peg into the empty hole straight beyond; no captures, and each landing hole may be used once
   per turn. Tapping any reachable hole chains the jumps to it and ends the turn. First seat to
   fill all 10 holes of its opposite point wins. Bots mode: seat 1 is you, seats 2+ are greedy
   bots (they take the move that brings a peg closest to their goal, using empty-board lattice
   distance). Pass & play mode: every seat is human. State and Player 1 wins are saved in
   UP.store after each move; a pending bot move resumes on reload. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="chinese-checkers"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('chinese-checkers');
  var NS = 'http://www.w3.org/2000/svg', N = 121, H3 = Math.sqrt(3) / 2;
  var ROW = [1, 2, 3, 4, 13, 12, 11, 10, 9, 10, 11, 12, 13, 4, 3, 2, 1];
  var ORDER = ['R', 'LR', 'LL', 'L', 'UL', 'UR'];
  var OPP = { R: 'L', L: 'R', UR: 'LL', LL: 'UR', LR: 'UL', UL: 'LR' };
  var MODES = { 2: ['R', 'L'], 3: ['UR', 'LR', 'L'], 6: ORDER };
  var X = [], Y = [], ARM = [], ARM_HOLES = {}, NEI = [], JUMPS = [], DIST = {};

  /* ---------- geometry: lattice -> rotated star coordinates ---------- */
  (function () {
    var r, k, idx = 0;
    for (r = 0; r < 17; r++) {
      var cnt = ROW[r], cx = 8 - (cnt - 1) / 2;
      for (k = 0; k < cnt; k++) {
        var x = cx + k, X0 = x - 8, Y0 = (r - 8) * H3;
        X.push(X0 * H3 - Y0 * 0.5); Y.push(X0 * 0.5 + Y0 * H3);
        var arm = 'C';
        if (r <= 3) arm = 'UR'; else if (r >= 13) arm = 'LL';
        else if (r >= 4 && r <= 7) {
          var lo = 6 - 0.5 * (r - 4), hi = 10 + 0.5 * (r - 4);
          arm = x < lo ? 'UL' : x > hi ? 'R' : 'C';
        } else if (r >= 9 && r <= 12) {
          var lo2 = 4 + 0.5 * (r - 8), hi2 = 12 - 0.5 * (r - 8);
          arm = x < lo2 ? 'L' : x > hi2 ? 'LR' : 'C';
        }
        ARM.push(arm);
        (ARM_HOLES[arm] = ARM_HOLES[arm] || []).push(idx);
        idx++;
      }
    }
    var key = {};
    function kOf(px, py) { return Math.round(px * 100) + ',' + Math.round(py * 100); }
    for (idx = 0; idx < N; idx++) key[kOf(X[idx], Y[idx])] = idx;
    for (idx = 0; idx < N; idx++) {
      NEI[idx] = []; JUMPS[idx] = [];
      for (k = 0; k < N; k++) {
        if (k === idx) continue;
        var dx = X[k] - X[idx], dy = Y[k] - Y[idx];
        if (Math.abs(dx * dx + dy * dy - 1) < 0.02) {
          NEI[idx].push(k);
          var to = key[kOf(2 * X[k] - X[idx], 2 * Y[k] - Y[idx])];
          if (to !== undefined) JUMPS[idx].push({ over: k, to: to });
        }
      }
    }
    ORDER.forEach(function (arm) {
      var d = new Array(N).fill(99), q = ARM_HOLES[arm].slice(), qi = 0;
      ARM_HOLES[arm].forEach(function (h) { d[h] = 0; });
      while (qi < q.length) {
        var cur = q[qi++];
        for (var n = 0; n < NEI[cur].length; n++) if (d[NEI[cur][n]] > d[cur] + 1) { d[NEI[cur][n]] = d[cur] + 1; q.push(NEI[cur][n]); }
      }
      DIST[arm] = d;
    });
  })();

  /* ---------- static SVG ---------- */
  var svg = root.querySelector('[data-cc-board]');
  function mk(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  var destsG = mk('g', { class: 'cc-dests' });
  var ringsG = mk('g', { class: 'cc-rings' });
  var selRing = mk('circle', { class: 'cc-sel', r: 0.46, cx: 0, cy: 0 });
  var curRing = mk('circle', { class: 'cc-cursor', r: 0.49, cx: 0, cy: 0 });
  var pegsG = mk('g', { class: 'cc-pegs' });
  (function () {
    var pts = [], Ro = 7.62, Ri = 7.62 / Math.sqrt(3), k;
    for (k = 0; k < 12; k++) { var a = k * Math.PI / 6, rad = k % 2 === 0 ? Ro : Ri; pts.push((rad * Math.cos(a)).toFixed(2) + ',' + (-rad * Math.sin(a)).toFixed(2)); }
    svg.appendChild(mk('polygon', { class: 'cc-star', points: pts.join(' ') }));
    var hg = mk('g', { class: 'cc-holes' });
    for (k = 0; k < N; k++) hg.appendChild(mk('circle', { class: 'cc-hole', cx: X[k].toFixed(3), cy: Y[k].toFixed(3), r: 0.15 }));
    svg.appendChild(hg);
    ringsG.appendChild(selRing); ringsG.appendChild(curRing);
    svg.appendChild(destsG); svg.appendChild(ringsG); svg.appendChild(pegsG);
    var hits = mk('g', { class: 'cc-hits' });
    for (k = 0; k < N; k++) hits.appendChild(mk('circle', { class: 'cc-hit', 'data-cc-hit': k, cx: X[k].toFixed(3), cy: Y[k].toFixed(3), r: 0.5 }));
    svg.appendChild(hits);
  })();

  var el = {
    turn: root.querySelector('[data-cc-turn]'), home: root.querySelector('[data-cc-home]'), wins: root.querySelector('[data-cc-wins]'),
    fresh: root.querySelector('[data-cc-new]'), msg: root.querySelector('[data-cc-msg]'), overlay: root.querySelector('[data-cc-overlay]')
  };
  var modeBtns = Array.prototype.slice.call(root.querySelectorAll('[data-cc-mode]'));
  var botBtns = Array.prototype.slice.call(root.querySelectorAll('[data-cc-bots]'));

  var S = null, pegs = [], cellPeg = [], wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var cursor = -1, showCursor = false, busy = false, gen = 0, aiTimer = 0, animTimer = 0, resultToken = 0;

  function pname(i) { return S.bots ? (i === 0 ? 'You' : 'Bot ' + (i + 1)) : 'Player ' + (i + 1); }
  function startArm(p) { return MODES[S.mode][p]; }
  function goalArm(p) { return OPP[startArm(p)]; }
  function homeCount(p) { var c = 0, g = ARM_HOLES[goalArm(p)]; for (var k = 0; k < g.length; k++) if (S.cells[g[k]] === p) c++; return c; }
  function say(t) { S.msg = t; if (el.msg) el.msg.textContent = t; }
  function save() { if (S) store.set('state', S); }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }

  function fresh(mode, bots) {
    var ST = MODES[mode], cells = new Array(N).fill(-1);
    ST.forEach(function (arm, p) { ARM_HOLES[arm].forEach(function (h) { cells[h] = p; }); });
    return { v: 1, mode: mode, bots: bots, cells: cells, cur: 0, sel: -1, winner: -1, over: false, turns: 0, msg: '' };
  }
  function valid(s) {
    if (!s || s.v !== 1 || !MODES[s.mode] || typeof s.bots !== 'boolean' || !Array.isArray(s.cells) || s.cells.length !== N) return false;
    var count = [], i;
    for (i = 0; i < s.mode; i++) count.push(0);
    for (i = 0; i < N; i++) {
      var v = s.cells[i];
      if (v !== -1 && (typeof v !== 'number' || v < 0 || v >= s.mode || v !== Math.floor(v))) return false;
      if (v >= 0) count[v]++;
    }
    for (i = 0; i < s.mode; i++) if (count[i] !== 10) return false;
    if (typeof s.cur !== 'number' || s.cur < 0 || s.cur >= s.mode) return false;
    if (typeof s.sel !== 'number' || s.sel < -1 || s.sel >= N) return false;
    if (s.sel >= 0 && s.cells[s.sel] !== s.cur) return false;
    if (typeof s.turns !== 'number' || s.turns < 0 || typeof s.over !== 'boolean') return false;
    if (typeof s.winner !== 'number' || s.winner < -1 || s.winner >= s.mode) return false;
    if (s.over && s.winner < 0) return false;
    return true;
  }

  /* ---------- pegs ---------- */
  function buildPegs() {
    pegsG.replaceChildren(); pegs = []; cellPeg = new Array(N).fill(null);
    var nextK = [], p;
    for (p = 0; p < S.mode; p++) nextK.push(0);
    for (var h = 0; h < N; h++) {
      p = S.cells[h];
      if (p < 0) continue;
      var kk = nextK[p]++, g = mk('g', { class: 'cc-peg cc-peg--p' + p });
      g.appendChild(mk('circle', { r: 0.36 }));
      var t = mk('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': '0.46' });
      t.textContent = String(kk + 1);
      g.appendChild(t);
      pegsG.appendChild(g);
      var pg = { p: p, k: kk, hole: h, el: g };
      pegs.push(pg); cellPeg[h] = pg;
    }
    layoutPegs();
  }
  function placePeg(pg) { pg.el.style.transform = 'translate(' + X[pg.hole].toFixed(3) + 'px,' + Y[pg.hole].toFixed(3) + 'px)'; }
  function layoutPegs() { for (var k = 0; k < pegs.length; k++) placePeg(pegs[k]); }

  /* ---------- move generation ---------- */
  function destinations(sel) {
    var out = [], seen = {}, q = [sel], qi = 0, k;
    seen[sel] = 1;
    for (k = 0; k < NEI[sel].length; k++) { var nb = NEI[sel][k]; if (S.cells[nb] < 0) out.push({ to: nb, jump: false }); }
    while (qi < q.length) {
      var x = q[qi++], js = JUMPS[x];
      for (k = 0; k < js.length; k++) {
        var jp = js[k];
        if (S.cells[jp.over] < 0 || S.cells[jp.to] >= 0 || seen[jp.to]) continue;
        seen[jp.to] = 1; out.push({ to: jp.to, jump: true }); q.push(jp.to);
      }
    }
    return out;
  }
  function findPath(from, to) {
    var prev = {}, q = [from], qi = 0;
    prev[from] = -1;
    while (qi < q.length) {
      var x = q[qi++], js = JUMPS[x];
      for (var k = 0; k < js.length; k++) {
        var jp = js[k];
        if (S.cells[jp.over] < 0 || S.cells[jp.to] >= 0 || prev[jp.to] !== undefined) continue;
        prev[jp.to] = x;
        if (jp.to === to) {
          var path = [to], c = x;
          while (c !== -1) { path.unshift(c); c = prev[c]; }
          return path;
        }
        q.push(jp.to);
      }
    }
    return null;
  }

  /* ---------- painting ---------- */
  function paint() {
    if (!S) return;
    el.turn.textContent = S.over ? 'Done' : pname(S.cur);
    el.home.textContent = (S.over ? homeCount(S.winner) : homeCount(S.cur)) + '/10';
    el.wins.textContent = String(wins);
    modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-cc-mode')) === S.mode)); });
    botBtns.forEach(function (b) { b.setAttribute('aria-pressed', String((b.getAttribute('data-cc-bots') === '1') === S.bots)); });
    svg.classList.toggle('is-over', S.over);
    var showCur = showCursor && cursor >= 0;
    curRing.style.display = showCur ? '' : 'none';
    if (showCur) { curRing.setAttribute('cx', X[cursor].toFixed(3)); curRing.setAttribute('cy', Y[cursor].toFixed(3)); }
    var sel = S.sel;
    selRing.style.display = sel >= 0 ? '' : 'none';
    if (sel >= 0) { selRing.setAttribute('cx', X[sel].toFixed(3)); selRing.setAttribute('cy', Y[sel].toFixed(3)); }
    destsG.replaceChildren();
    if (sel >= 0 && !S.over) {
      var ds = destinations(sel);
      for (var k = 0; k < ds.length; k++) destsG.appendChild(mk('circle', { class: 'cc-dest', cx: X[ds[k].to].toFixed(3), cy: Y[ds[k].to].toFixed(3), r: 0.19 }));
    }
    for (k = 0; k < pegs.length; k++) {
      var pg = pegs[k];
      pg.el.classList.toggle('is-sel', pg.hole === S.sel);
      pg.el.classList.toggle('is-dim', sel >= 0 && S.cells[pg.hole] === S.cur && pg.hole !== S.sel);
    }
    el.msg.textContent = S.msg;
    var st = svg.getAttribute('aria-label');
    if (!st || st.indexOf(' Current:') > 0) st = st.split(' Current:')[0];
    svg.setAttribute('aria-label', st + ' Current: ' + (S.over ? 'game over' : S.turns + ' moves played, ' + pname(S.cur) + ' to move.'));
  }

  /* ---------- result ---------- */
  function showResult(who, silent) {
    var tok = ++resultToken;
    var title = who === 0 && S.bots ? 'You win.' : pname(who) + ' wins.';
    if (!silent) UP.sfx(S.bots && who !== 0 ? 'lose' : 'win');
    UP.result({
      mount: el.overlay,
      kicker: 'Far point filled',
      title: title,
      text: 'All 10 pegs reached the opposite point in ' + S.turns + (S.turns === 1 ? ' move' : ' moves') + '.',
      stats: [['Moves', String(S.turns)], ['Seats', String(S.mode)], ['Player 1 wins', String(wins)]],
      actions: [{ id: 'new', label: 'Play again', kind: 'primary' }, { id: 'view', label: 'View board', kind: 'ghost' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame();
      else say('Game over. Press New game to play again.');
    });
  }

  /* ---------- moving ---------- */
  function animatePeg(pg, path, done) {
    clearTimeout(animTimer);
    var g = gen, reduced = UP.reducedMotion(), last = path[path.length - 1];
    function finish() { if (g !== gen) return; busy = false; done(); }
    if (reduced || path.length <= 2) {
      pg.hole = last; placePeg(pg);
      animTimer = setTimeout(finish, reduced ? 50 : 80);
      return;
    }
    var k = 1;
    (function hop() {
      if (g !== gen) return;
      pg.hole = path[k]; placePeg(pg); k++;
      if (k < path.length) animTimer = setTimeout(hop, 150);
      else animTimer = setTimeout(finish, 220);
    })();
  }
  function makeMove(who, path) {
    var from = path[0], to = path[path.length - 1], pg = cellPeg[from];
    if (!pg) return;
    S.cells[from] = -1; S.cells[to] = who; cellPeg[from] = null; cellPeg[to] = pg;
    S.sel = -1; S.turns++;
    var won = homeCount(who) === 10, jumps = path.length - 1;
    busy = true;
    if (won) {
      S.over = true; S.winner = who;
      if (who === 0) { wins++; store.set('wins', wins); }
    } else S.cur = (who + 1) % S.mode;
    var msg = pname(who) + (jumps > 0 ? ' jumped ' + jumps + (jumps === 1 ? ' time' : ' times') + ' to hole ' : ' stepped to hole ') + (to + 1) + '.';
    if (won) msg += who === 0 && S.bots ? ' You win.' : ' ' + pname(who) + ' wins.';
    else if (S.bots) msg += S.cur === 0 ? ' Your move.' : ' ' + pname(S.cur) + ' is moving.';
    else msg += ' ' + pname(S.cur) + ' to move.';
    say(msg);
    save();
    // visual chain: start the peg at its old hole, then let animatePeg hop it to the destination
    pg.hole = UP.reducedMotion() || path.length <= 2 ? to : from;
    placePeg(pg);
    paint();
    UP.sfx(jumps > 0 ? 'ok' : 'move');
    animatePeg(pg, path, function () {
      paint();
      if (won) showResult(who, false);
      else if (S.bots && S.cur !== 0) scheduleAi();
    });
  }
  function endWithNoMove() {
    S.sel = -1;
    if (homeCount(S.cur) === 10) { /* unreachable */ }
    S.cur = (S.cur + 1) % S.mode;
    say(pname((S.cur + S.mode - 1) % S.mode) + ' has no move and passes. ' + (S.bots ? (S.cur === 0 ? 'Your move.' : pname(S.cur) + ' is moving.') : pname(S.cur) + ' to move.'));
    save(); paint();
    if (S.bots && S.cur !== 0) scheduleAi();
  }
  function tapHole(h) {
    if (!S || busy) return;
    cursor = h;
    if (S.over) { say('The game is over. Press New game to play again.'); paint(); return; }
    if (S.bots && S.cur !== 0) { say('Wait for ' + pname(S.cur) + ' to move.'); paint(); return; }
    var who = S.cur;
    if (S.sel >= 0) {
      if (h === S.sel) { S.sel = -1; say('Selection cleared.'); UP.sfx('tap'); paint(); return; }
      if (S.cells[h] === who) { S.sel = h; UP.sfx('tap'); say('Peg ' + (cellPeg[h].k + 1) + ' selected. Tap a highlighted hole, or tap the peg again to cancel.'); paint(); return; }
      if (S.cells[h] >= 0) { say('That hole is occupied. Land only on a highlighted empty hole.'); UP.sfx('bad'); paint(); return; }
      var ok = destinations(S.sel).some(function (d) { return d.to === h; });
      if (!ok) { say('That hole is not reachable from the selected peg. A peg steps to a neighbouring hole or jumps over another peg.'); UP.sfx('bad'); paint(); return; }
      var path = S.cells[S.sel] === who && NEI[S.sel].indexOf(h) >= 0 ? [S.sel, h] : findPath(S.sel, h);
      if (!path) { say('No jump path to that hole.'); UP.sfx('bad'); paint(); return; }
      makeMove(who, path); return;
    }
    if (S.cells[h] === who) {
      S.sel = h; UP.sfx('tap');
      var n = destinations(h).length;
      say('Peg ' + (cellPeg[h].k + 1) + ' selected. ' + n + (n === 1 ? ' hole is' : ' holes are') + ' highlighted. Tap one to move there.');
      paint(); return;
    }
    if (S.cells[h] >= 0) { say('That peg belongs to ' + pname(S.cells[h]) + '.'); UP.sfx('bad'); }
    else { say('Tap one of your pegs first.'); UP.sfx('tap'); }
    paint();
  }

  /* ---------- computer seats ---------- */
  function scheduleAi() {
    clearTimeout(aiTimer);
    if (!S || S.over || !S.bots || S.cur === 0) return;
    var g = gen;
    aiTimer = setTimeout(function () { if (g === gen) aiMove(); }, UP.reducedMotion() ? 160 : 600);
  }
  function aiBest(who) {
    var goal = goalArm(who), dist = DIST[goal], best = null, bestSc = -1e9, bestZero = null, bestZeroSc = -1e9;
    for (var i = 0; i < N; i++) {
      if (S.cells[i] !== who) continue;
      var ds = destinations(i);
      for (var k = 0; k < ds.length; k++) {
        var d = ds[k], gain = dist[i] - dist[d.to];
        var path = d.jump ? findPath(i, d.to) : [i, d.to];
        if (!path) continue;
        if (gain > 0) {
          var sc = gain * 10 + path.length * 1.2 + dist[i] * 0.25 + Math.random() * 0.8;
          if (sc > bestSc) { bestSc = sc; best = path; }
        } else if (gain === 0 && path.length > 2) {
          /* lateral jump chain: only used when nothing moves forward, to unblock the goal point */
          var zs = path.length * 1.5 + Math.random() * 1.6;
          if (zs > bestZeroSc) { bestZeroSc = zs; bestZero = path; }
        }
      }
    }
    return best || (bestSc < -1e8 ? bestZero : best);
  }
  function aiMove() {
    if (!S || S.over || busy || S.cur === 0) return;
    var path = aiBest(S.cur);
    if (!path) { endWithNoMove(); return; }
    makeMove(S.cur, path);
  }

  /* ---------- new game / load ---------- */
  function newGame(mode, bots, silent) {
    gen++; clearTimeout(aiTimer); clearTimeout(animTimer); busy = false; clearResult();
    var m = mode === undefined ? S.mode : mode, b = bots === undefined ? S.bots : bots;
    S = fresh(m, b);
    cursor = 42; showCursor = false;
    buildPegs();
    say(S.bots ? 'Your move. Tap one of your pegs, then a highlighted hole.' : 'Player 1 starts. Tap one of your pegs, then a highlighted hole.');
    save(); paint();
    if (!silent) UP.sfx('tap');
    if (S.bots && S.cur !== 0) scheduleAi();
  }

  /* ---------- input ---------- */
  svg.addEventListener('click', function (e) {
    var r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var vx = (e.clientX - r.left) / r.width * 15.5 - 7.75, vy = (e.clientY - r.top) / r.height * 13.3 - 6.65;
    var best = -1, bestD = 0.55;
    for (var i = 0; i < N; i++) {
      var d = Math.hypot(X[i] - vx, Y[i] - vy);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return;
    showCursor = true; cursor = best;
    try { svg.focus({ preventScroll: true }); } catch (err) { svg.focus(); }
    tapHole(best);
  });
  svg.addEventListener('focus', function () { showCursor = true; if (cursor < 0) cursor = 42; paint(); });
  svg.addEventListener('blur', function () { showCursor = false; paint(); });
  function moveCursor(dx, dy) {
    if (cursor < 0) cursor = 42;
    var cx = X[cursor], cy = Y[cursor], best = -1, bestSc = 1e9;
    for (var i = 0; i < N; i++) {
      if (i === cursor) continue;
      var ux = X[i] - cx, uy = Y[i] - cy, along = ux * dx + uy * dy, perp = Math.abs(ux * dy - uy * dx);
      if (along < 0.3) continue;
      var sc = along + perp * 2.2;
      if (sc < bestSc) { bestSc = sc; best = i; }
    }
    if (best >= 0) {
      cursor = best; showCursor = true;
      if (S) say(cursorText(best));
      paint();
    }
  }
  function cursorText(i) {
    var v = S.cells[i], own = v === S.cur && !S.over && !(S.bots && S.cur !== 0);
    return 'Cursor: ' + (own ? 'your peg ' + (cellPeg[i].k + 1) : v >= 0 ? pname(v).toLowerCase() + ' peg' : 'empty hole') + '.';
  }
  svg.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !S) return;
    var k = e.key;
    if (k === 'ArrowLeft') { e.preventDefault(); moveCursor(-1, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); moveCursor(1, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); moveCursor(0, -1); }
    else if (k === 'ArrowDown') { e.preventDefault(); moveCursor(0, 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); tapHole(cursor >= 0 ? cursor : 42); }
    else if (k === 'Escape' && S.sel >= 0) { e.preventDefault(); S.sel = -1; say('Selection cleared.'); paint(); }
  });
  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { var m = Number(b.getAttribute('data-cc-mode')); if (!S || S.mode !== m) newGame(m); });
  });
  botBtns.forEach(function (b) {
    b.addEventListener('click', function () { var f = b.getAttribute('data-cc-bots') === '1'; if (!S || S.bots !== f) newGame(undefined, f); });
  });
  el.fresh.addEventListener('click', function () { newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
  });

  window.__cc = {
    get state() { return S; },
    get busy() { return busy; },
    get cursor() { return cursor; },
    X: X, Y: Y, ARM: ARM, NEI: NEI, JUMPS: JUMPS, MODES: MODES, OPP: OPP, ARM_HOLES: ARM_HOLES, DIST: DIST,
    dests: function () { return S && S.sel >= 0 ? destinations(S.sel).map(function (d) { return d.to; }) : []; },
    goalArm: function (p) { return goalArm(p); }
  };

  var saved = store.get('state', null);
  if (valid(saved)) {
    S = saved;
    cursor = 42;
    buildPegs();
    if (S.over) {
      say(S.winner === 0 && S.bots ? 'You won this game.' : pname(S.winner) + ' won this game.');
      paint(); showResult(S.winner, true);
    } else {
      if (!S.msg) say(S.bots ? (S.cur === 0 ? 'Your move. Tap one of your pegs, then a highlighted hole.' : pname(S.cur) + ' is moving.') : pname(S.cur) + ' to move. Tap one of your pegs.');
      paint();
      if (S.bots && S.cur !== 0) scheduleAi();
    }
  } else {
    S = fresh(2, true);
    cursor = 42;
    buildPegs(); paint();
    say('Your move. Tap one of your pegs, then a highlighted hole.');
  }
})();
