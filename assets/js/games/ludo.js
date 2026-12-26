/* Ludo · 1UP. Talks only to window.UP + its own root.
   Board: 15×15 grid, four 6×6 yards, cross arms of 3×6, 3×3 centre. The outer track has 52 cells:
   Red starts at track[0]=(6,1), Green at track[13]=(1,8), Yellow at track[26]=(8,13), Blue at
   track[39]=(13,6), 13 apart, clockwise. Each colour has a private 5-cell home column that follows
   track[(start − 2) mod 52], then the centre home square (56 steps from the start square: 0..50 on
   the track, 51..55 in the lane, 56 home). Safe cells = the 4 start squares + the 4 stars 8 steps
   after each start (track 0, 8, 13, 21, 26, 34, 39, 47).
   Rules implemented: roll one die; a 6 brings a token out of the yard onto the start square; tokens
   move clockwise by the exact die value, then up their own home column and need the exact roll to
   reach home (overshooting is illegal). A 6, a capture or reaching home each grant another roll;
   three 6s in a row forfeit the turn and the third 6 is not played. Landing on a non-safe cell with
   opponent tokens sends all of them back to their yard; safe cells are shared and never capture.
   Tokens stack freely, no blockades. A player with no legal move passes. First colour with all four
   tokens home wins and the game ends. You are Red; other colours (2 = Red vs Yellow, 3 = + Green,
   4 = + Blue) are computer players using the heuristic capture > finish > leave yard > safe > advance.
   Dice use a seeded RNG stored in state, so reload resumes and tests can rig rolls.
   Sources: https://en.wikipedia.org/wiki/Ludo , https://ludotalk.com/learn/ludo-rules ,
   https://play-ludo.com/rules */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="ludo"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('ludo');
  var RM = UP.reducedMotion();
  var T_THINK = RM ? 80 : 420, T_MOVE = RM ? 150 : 560, T_TURN = RM ? 150 : 520, T_PASS = RM ? 250 : 850;

  /* 52-cell clockwise track as [row, col] on the 15×15 grid. */
  var TRACK = [[6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7],
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14],
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    [14, 7], [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    [7, 0], [6, 0]];
  var STARTS = [0, 13, 26, 39];
  var SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  var LANES = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
  ];
  var YARD = [[0, 0], [9, 0], [9, 9], [0, 9]]; // top-left x,y of each 6×6 yard
  var FIN = [
    [[6.58, 7.5], [7.0, 7.16], [7.0, 7.84], [7.24, 7.5]],
    [[7.5, 6.58], [7.16, 7.0], [7.84, 7.0], [7.5, 7.24]],
    [[8.42, 7.5], [8.0, 7.16], [8.0, 7.84], [7.76, 7.5]],
    [[7.5, 8.42], [7.84, 8.0], [7.16, 8.0], [7.5, 7.76]]
  ];
  var NAMES = ['Red', 'Green', 'Yellow', 'Blue'];
  var MODES = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

  var dom = {
    w: root.querySelector('[data-w]'),
    played: root.querySelector('[data-played]'),
    players: root.querySelector('[data-players]'),
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    roll: root.querySelector('[data-roll]'),
    die: root.querySelector('[data-die]'),
    status: root.querySelector('[data-status]'),
    fresh: root.querySelector('[data-new]'),
    modes: Array.prototype.slice.call(root.querySelectorAll('[data-mode]'))
  };
  var layer = null;
  var state = null, stats = { w: 0, p: 0 };
  var timer = 0, gen = 0, resultTok = 0;

  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function say(m) { dom.status.textContent = m; }
  function arm(fn, ms) { clearTimeout(timer); var g = gen; timer = setTimeout(function () { if (g === gen) fn(); }, ms); }
  function makeRng(seed) {
    return {
      s: (seed >>> 0) || 1,
      next: function () {
        this.s = (this.s + 0x6D2B79F5) >>> 0;
        var t = this.s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }
    };
  }
  function nameOf(c) { return c === 0 ? 'Red (you)' : NAMES[c]; }
  function homeCount(c) { var n = 0; for (var i = 0; i < 4; i++) if (state.tokens[c][i] === 56) n++; return n; }

  /* ---------- rules ---------- */
  // Legal moves for colour c with die value d. Tokens of the same colour on one square are
  // indistinguishable, so each from-square appears once.
  function movesFor(s, c, die) {
    var out = [], seen = {}, toks = s.tokens[c], i, from, to, abs, caps, q, j, p, act = MODES[s.mode];
    for (i = 0; i < 4; i++) {
      from = toks[i];
      if (from === 56) continue;
      if (from === -1) { if (die !== 6) continue; to = 0; }
      else { to = from + die; if (to > 56) continue; }
      if (seen[from]) continue;
      seen[from] = 1;
      caps = [];
      if (to <= 50) {
        abs = (STARTS[c] + to) % 52;
        if (SAFE.indexOf(abs) === -1) {
          for (q = 0; q < 4; q++) {
            if (q === c || act.indexOf(q) === -1) continue;
            for (j = 0; j < 4; j++) {
              p = s.tokens[q][j];
              if (p >= 0 && p <= 50 && (STARTS[q] + p) % 52 === abs) caps.push([q, j]);
            }
          }
        }
      }
      out.push({ from: from, to: to, caps: caps, finish: to === 56 });
    }
    return out;
  }
  function applyMove(s, c, m) {
    var toks = s.tokens[c], i;
    for (i = 0; i < 4; i++) if (toks[i] === m.from) { toks[i] = m.to; break; }
    for (i = 0; i < m.caps.length; i++) s.tokens[m.caps[i][0]][m.caps[i][1]] = -1;
  }
  // Heuristic: capture > finish > leave yard > home lane > safe square > advance furthest.
  function aiPick(c, moves) {
    var best = moves[0], bestS = -1e9, i, abs, m, sc;
    for (i = 0; i < moves.length; i++) {
      m = moves[i]; sc = 0;
      if (m.caps.length) sc += 120 + 8 * m.caps.length + 0.4 * m.to;
      if (m.finish) sc += 95;
      if (m.from === -1) sc += 55;
      if (m.to > 50 && m.to < 56) sc += 22 + m.to * 0.2;
      else if (m.to <= 50) {
        abs = (STARTS[c] + m.to) % 52;
        if (SAFE.indexOf(abs) !== -1) sc += 28;
        sc += m.to * 0.45;
      }
      if (sc > bestS) { bestS = sc; best = m; }
    }
    return best;
  }

  /* ---------- state ---------- */
  function freshTokens() { return [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]]; }
  function freshState(mode, seed) {
    return { v: 1, mode: mode, seed: (seed >>> 0) || 1, tokens: freshTokens(), turn: 0, dice: 0, phase: 'roll', sixes: 0, winner: -1, scored: false };
  }
  function normalize(s) {
    if (!s || typeof s !== 'object' || !MODES[s.mode] || !Array.isArray(s.tokens) || s.tokens.length !== 4) return null;
    var c, i, v, a;
    for (c = 0; c < 4; c++) {
      a = s.tokens[c];
      if (!Array.isArray(a) || a.length !== 4) return null;
      for (i = 0; i < 4; i++) { v = a[i]; if (typeof v !== 'number' || v % 1 || v < -1 || v > 56) return null; }
    }
    if (['roll', 'move', 'wait', 'over'].indexOf(s.phase) === -1) return null;
    if (typeof s.turn !== 'number' || MODES[s.mode].indexOf(s.turn) === -1) return null;
    var out = {
      v: 1, mode: s.mode, seed: (Number(s.seed) >>> 0) || 1, tokens: s.tokens.map(function (x) { return x.slice(); }),
      turn: s.turn, dice: [0, 1, 2, 3, 4, 5, 6].indexOf(s.dice) !== -1 ? s.dice : 0, phase: s.phase,
      sixes: Math.max(0, Math.min(2, Number(s.sixes) || 0)), winner: MODES[s.mode].indexOf(s.winner) !== -1 ? s.winner : -1, scored: !!s.scored
    };
    if (out.phase === 'move' && (!out.dice || !movesFor(out, out.turn, out.dice).length)) out.phase = 'wait';
    return out;
  }
  function readStats() {
    var s = store.get('stats', null), out = { w: 0, p: 0 };
    if (s && typeof s === 'object') { out.w = Math.max(0, Number(s.w) || 0); out.p = Math.max(0, Number(s.p) || 0); }
    return out;
  }
  function prefMode() { var m = Number(store.get('mode', 2)); return MODES[m] ? m : 2; }
  function modeKey() { return String(state && state.mode ? state.mode : prefMode()); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: stats.w, p: stats.p };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.p !== s.p) {
      cur = {};
      cur[modeKey()] = { w: s.w, d: 0, l: Math.max(0, s.p - s.w) };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, p: s.p });
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { w: stats.w, p: stats.p }); }
  function hudRecord() { ensureLb(); return UP.lbLocal.get(store, 'lb', modeKey()) || { w: 0, d: 0, l: 0 }; }
  function save() { store.set('state', state); }

  /* ---------- flow ---------- */
  function showResult(silent) {
    var tok = ++resultTok, won = state.winner === 0, w = state.winner;
    var rows = [['Winner', won ? 'You (Red)' : NAMES[w]], ['Your tokens home', homeCount(0) + ' / 4']];
    if (won) { var o = MODES[state.mode].filter(function (c) { return c !== 0; })[0]; rows.push([NAMES[o] + ' home', homeCount(o) + ' / 4']); }
    else rows.push(['Winning tokens home', homeCount(w) + ' / 4']);
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    var botsN = state.mode - 1, lrec = hudRecord();
    var lbResult = {
      metric: { label: 'Wins', value: lrec.w, display: String(lrec.w), hi: true },
      variant: 'vs ' + botsN + ' bot' + (botsN === 1 ? '' : 's'),
      details: [['Games', lrec.w + 'W \u00B7 ' + lrec.l + 'L'], ['Last game', won ? 'You won' : NAMES[w] + ' won'], ['Your tokens home', homeCount(0) + ' / 4']],
      outcome: won ? 'win' : 'loss',
      excluded: false,
    };
    UP.result({
      mount: dom.overlay,
      result: lbResult,
      kicker: won ? 'Four tokens home' : 'Game over',
      title: won ? 'You win.' : NAMES[w] + ' wins.',
      text: won ? 'All four of your tokens reached home first.' : NAMES[w] + ' brought all four tokens home before you did.',
      stats: rows,
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'review', label: 'Review board', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultTok) return;
      dom.overlay.replaceChildren();
      if (id === 'again') newGame();
    });
  }
  function gameOver(c) {
    gen++; clearTimeout(timer);
    state.phase = 'over'; state.winner = c;
    if (!state.scored) {
      state.scored = true;
      ensureLb();
      stats.p++; if (c === 0) stats.w++;
      store.set('stats', stats);
      UP.lbLocal.add(store, 'lb', modeKey(), c === 0 ? 'win' : 'loss');
      syncLbSrc();
    }
    save(); render();
    showResult(false);
  }
  function advanceTurn() {
    if (state.phase === 'over') return;
    var act = MODES[state.mode], next = act[(act.indexOf(state.turn) + 1) % act.length];
    state.turn = next; state.sixes = 0; state.dice = 0; state.phase = 'roll';
    save(); render();
    if (next === 0) { say('Your turn. Roll the dice.'); UP.sfx('tap'); }
    else { say(NAMES[next] + ' is rolling…'); arm(doRoll, T_THINK); }
  }
  function afterMove(c, m) {
    var who = nameOf(c), bits = [], extra, i;
    if (m.caps.length) bits.push(m.caps.length > 1 ? 'captured ' + m.caps.length + ' tokens' : 'captured a token');
    if (m.finish) bits.push('brought a token home');
    UP.sfx(m.caps.length || m.finish ? 'ok' : 'move');
    if (homeCount(c) === 4) {
      say(who + ' brought all four tokens home' + (m.caps.length ? ' with a capture' : '') + '.');
      gameOver(c);
      return;
    }
    extra = state.dice === 6 || m.caps.length > 0 || m.finish;
    if (extra) {
      state.phase = 'roll'; save(); render();
      say(who + ': ' + (bits.length ? bits.join(' and ') + ', ' : '') + 'extra roll.' + (c === 0 ? ' Roll again.' : ''));
      if (c !== 0) arm(doRoll, T_THINK);
    } else {
      state.phase = 'wait'; save(); render();
      say(who + ': ' + (bits.length ? bits.join(' and ') + '.' : 'moved.') + (c === 0 ? ' Turn passes.' : ''));
      arm(advanceTurn, T_TURN);
    }
  }
  // Roll for the player whose turn it is (human after pressing Roll, computer automatically).
  function doRoll() {
    if (state.phase !== 'roll' || state.phase === 'over') return;
    var rng = makeRng(state.seed), d = 1 + Math.floor(rng.next() * 6), c = state.turn, who = nameOf(c), moves;
    state.seed = rng.s; state.dice = d;
    state.sixes = d === 6 ? state.sixes + 1 : 0;
    UP.sfx('tap');
    if (d === 6 && state.sixes >= 3) {
      state.phase = 'wait'; save(); render();
      say(who + ' rolled a third 6 in a row. Turn forfeited.');
      arm(advanceTurn, T_PASS);
      return;
    }
    moves = movesFor(state, c, d);
    if (!moves.length) {
      state.phase = 'wait'; save(); render();
      say(who + ' rolled ' + d + '. No legal move.' + (c === 0 ? ' Turn passes.' : ''));
      arm(advanceTurn, T_PASS);
      return;
    }
    state.phase = 'move'; save(); render();
    if (c === 0) say('Rolled ' + d + (d === 6 ? '. Six!' : '.') + ' Choose a highlighted token or square.');
    else { say(who + ' rolled ' + d + '.'); arm(aiMove, T_MOVE); }
  }
  function aiMove() {
    if (state.phase !== 'move' || state.turn === 0) return;
    var c = state.turn, moves = movesFor(state, c, state.dice);
    if (!moves.length) { state.phase = 'wait'; save(); render(); arm(advanceTurn, T_PASS); return; }
    var m = aiPick(c, moves);
    applyMove(state, c, m);
    afterMove(c, m);
  }
  function humanRoll() {
    if (state.phase === 'roll' && state.turn === 0) doRoll();
  }
  function choose(idx) {
    if (state.phase !== 'move' || state.turn !== 0) return;
    var moves = movesFor(state, 0, state.dice), m = moves[idx], had;
    if (!m) return;
    had = !!(layer && layer.contains(document.activeElement));
    applyMove(state, 0, m);
    afterMove(0, m);
    if (had && state.phase === 'roll' && state.turn === 0) { try { dom.roll.focus({ preventScroll: true }); } catch (e) {} }
  }
  function startNew(mode) {
    gen++; clearTimeout(timer); resultTok++; dom.overlay.replaceChildren();
    state = freshState(mode, (Math.random() * 4294967296) >>> 0);
    save(); render();
    say('Your turn. Roll the dice. A 6 brings a token out of the yard.');
  }
  function newGame() { startNew(prefMode()); }

  /* ---------- board + tokens ---------- */
  function pct(x) { return (x / 15 * 100).toFixed(3) + '%'; }
  function starPts(cx, cy, r) {
    var pts = [], i, a, rr;
    for (i = 0; i < 10; i++) {
      a = -Math.PI / 2 + i * Math.PI / 5; rr = i % 2 ? r * 0.46 : r;
      pts.push((cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }
  function buildBoard() {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), c, k, i, x, y, rc, sc, l, p;
    function add(tag, attrs) {
      var e = document.createElementNS(NS, tag);
      for (var key in attrs) e.setAttribute(key, attrs[key]);
      svg.appendChild(e);
      return e;
    }
    svg.setAttribute('viewBox', '0 0 15 15'); svg.setAttribute('class', 'ld-svg'); svg.setAttribute('aria-hidden', 'true');
    for (c = 0; c < 4; c++) {
      x = YARD[c][0]; y = YARD[c][1];
      add('rect', { x: x + 0.12, y: y + 0.12, width: 5.76, height: 5.76, rx: 0.6, 'class': 'ld-yard ld-p' + c });
      add('rect', { x: x + 1.1, y: y + 1.1, width: 3.8, height: 3.8, rx: 0.5, 'class': 'ld-ypanel' });
      for (k = 0; k < 4; k++) add('circle', { cx: x + (k % 2 ? 4 : 2), cy: y + (k < 2 ? 2 : 4), r: 0.56, 'class': 'ld-slot ld-p' + c });
    }
    for (i = 0; i < 52; i++) {
      rc = TRACK[i]; sc = STARTS.indexOf(i);
      add('rect', { x: rc[1] + 0.055, y: rc[0] + 0.055, width: 0.89, height: 0.89, rx: 0.17, 'class': 'ld-sq' + (sc >= 0 ? ' ld-st ld-p' + sc : '') });
      if (SAFE.indexOf(i) !== -1) add('polygon', { points: starPts(rc[1] + 0.5, rc[0] + 0.5, 0.29), 'class': 'ld-star' + (sc >= 0 ? ' ld-p' + sc : '') });
    }
    for (c = 0; c < 4; c++) {
      for (k = 0; k < 5; k++) { l = LANES[c][k]; add('rect', { x: l[1] + 0.055, y: l[0] + 0.055, width: 0.89, height: 0.89, rx: 0.17, 'class': 'ld-lane ld-p' + c }); }
    }
    p = ['6,6 6,9 7.5,7.5', '6,6 9,6 7.5,7.5', '9,6 9,9 7.5,7.5', '6,9 9,9 7.5,7.5'];
    for (c = 0; c < 4; c++) add('polygon', { points: p[c], 'class': 'ld-cent ld-p' + c });
    add('rect', { x: 6, y: 6, width: 3, height: 3, 'class': 'ld-centline' });
    dom.board.replaceChildren(svg);
    layer = mk('div', 'ld-tokens');
    dom.board.appendChild(layer);
  }
  function fit() {
    var w = dom.board.clientWidth;
    if (w > 0) dom.board.style.setProperty('--ld-cell', (w / 15).toFixed(3) + 'px');
  }
  function yardXY(c, k) { return [YARD[c][0] + (k % 2 ? 4 : 2), YARD[c][1] + (k < 2 ? 2 : 4)]; }
  function tokenXY(c, pos) {
    if (pos <= 50) { var rc = TRACK[(STARTS[c] + pos) % 52]; return [rc[1] + 0.5, rc[0] + 0.5]; }
    var l = LANES[c][pos - 51];
    return [l[1] + 0.5, l[0] + 0.5];
  }
  function destName(pos) { return pos <= 50 ? 'square ' + (pos + 1) : pos === 56 ? 'home' : 'home lane ' + (pos - 50); }
  function renderTokens() {
    var act = MODES[state.mode], i, k, j, c, groups = {}, key, g, n, offs, xy, mv, el, it;
    var hm = (state.phase === 'move' && state.turn === 0) ? movesFor(state, 0, state.dice) : [];
    var hIdx = {};
    hm.forEach(function (m, idx) { hIdx[m.from] = idx; });
    layer.replaceChildren();
    function chip(col, x, y, count, cls, idx, label) {
      var tag = idx === undefined ? 'span' : 'button', e = mk(tag, 'ld-chip ld-p' + col + ' ' + cls);
      if (idx !== undefined) { e.type = 'button'; e.setAttribute('data-m', idx); e.setAttribute('aria-label', label); e.addEventListener('click', function () { choose(idx); }); }
      e.style.left = pct(x); e.style.top = pct(y);
      e.appendChild(mk('span', 'ld-glyph', '★'));
      if (count > 1) e.appendChild(mk('span', 'ld-badge', String(count)));
      return e;
    }
    // yard tokens (one chip per token, in the four base slots)
    act.forEach(function (col) {
      var nY = 0, idx;
      for (i = 0; i < 4; i++) if (state.tokens[col][i] === -1) nY++;
      for (k = 0; k < nY; k++) {
        xy = yardXY(col, k); idx = col === 0 ? hIdx[-1] : undefined;
        layer.appendChild(chip(col, xy[0], xy[1], 1, 'ld-chip--yard' + (idx !== undefined ? ' is-move' : ''), idx, NAMES[col] + ' token in the yard' + (col === 0 ? '. Move it to the start square.' : '.')));
      }
    });
    // tokens on track cells / home lanes, grouped per cell and colour
    act.forEach(function (col) {
      for (i = 0; i < 4; i++) {
        var pos = state.tokens[col][i];
        if (pos < 0 || pos > 55) continue;
        key = pos <= 50 ? 't' + ((STARTS[col] + pos) % 52) : 'l' + col + ':' + (pos - 51);
        g = groups[key] || (groups[key] = { xy: tokenXY(col, pos), pos: pos, items: [] });
        it = null;
        for (j = 0; j < g.items.length; j++) if (g.items[j].c === col) it = g.items[j];
        if (!it) { it = { c: col, n: 0 }; g.items.push(it); }
        it.n++;
      }
    });
    Object.keys(groups).forEach(function (gk) {
      var grp = groups[gk], items = grp.items, cnt = items.length, small = cnt > 1;
      xy = grp.xy;
      if (cnt === 1) offs = [[0, 0]];
      else if (cnt === 2) offs = [[-0.16, -0.12], [0.16, 0.12]];
      else if (cnt === 3) offs = [[-0.2, -0.1], [0.2, -0.1], [0, 0.2]];
      else offs = [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]];
      items.forEach(function (item, n2) {
        mv = item.c === 0 ? hIdx[grp.pos] : undefined;
        layer.appendChild(chip(item.c, xy[0] + offs[n2][0], xy[1] + offs[n2][1], item.n, (small ? 'ld-chip--sm ' : '') + (mv !== undefined ? 'is-move' : ''), mv,
          NAMES[item.c] + (item.n > 1 ? ', ' + item.n + ' tokens' : ' token') + ' on the board' + (mv !== undefined ? '. Move it.' : '.')));
      });
    });
    // destination buttons for the human player
    hm.forEach(function (m, idx) {
      if (m.to > 55) return;
      xy = tokenXY(0, m.to);
      el = mk('button', 'ld-dst');
      el.type = 'button'; el.setAttribute('data-m', idx);
      el.style.left = pct(xy[0]); el.style.top = pct(xy[1]);
      el.setAttribute('aria-label', 'Move ' + (m.from === -1 ? 'a token out of the yard' : 'token') + ' to ' + destName(m.to) + ' with the ' + state.dice);
      el.addEventListener('click', function () { choose(idx); });
      layer.appendChild(el);
    });
    // tokens that reached home, as pips in the centre triangles
    act.forEach(function (col) {
      for (k = 0; k < homeCount(col); k++) {
        el = mk('span', 'ld-pip ld-p' + col);
        el.style.left = pct(FIN[col][k][0]); el.style.top = pct(FIN[col][k][1]);
        layer.appendChild(el);
      }
    });
  }
  function renderPlayers() {
    var act = MODES[state.mode], c, i, home, yard, li, txt;
    dom.players.replaceChildren();
    dom.players.style.gridTemplateColumns = 'repeat(' + act.length + ', minmax(0, 1fr))';
    act.forEach(function (col) {
      home = 0; yard = 0;
      for (i = 0; i < 4; i++) { if (state.tokens[col][i] === 56) home++; else if (state.tokens[col][i] === -1) yard++; }
      c = state.turn === col && state.phase !== 'over';
      li = mk('li', 'ld-pl ld-p' + col + (c ? ' is-active' : ''));
      li.title = NAMES[col] + (col === 0 ? ' (you)' : '') + ': ' + home + ' home, ' + (4 - home - yard) + ' on the board, ' + yard + ' in the yard';
      li.setAttribute('aria-label', li.title);
      if (c) li.setAttribute('aria-current', 'true');
      li.appendChild(mk('i', 'ld-dot'));
      txt = mk('span', 'ld-pl__txt');
      txt.appendChild(mk('span', 'ld-pl__n', col === 0 ? 'You' : NAMES[col]));
      var v = mk('span', 'ld-pl__v');
      v.appendChild(mk('b', '', home + '/4'));
      v.appendChild(mk('span', 'ld-pl__x', ' · ' + yard + ' yard'));
      txt.appendChild(v);
      li.appendChild(txt);
      dom.players.appendChild(li);
    });
  }
  function render() {
    root.setAttribute('data-phase', state.phase);
    root.setAttribute('data-turn', String(state.turn));
    var hr = hudRecord();
    dom.w.textContent = UP.fmt.num(hr.w);
    dom.played.textContent = UP.fmt.num(hr.w + hr.d + hr.l);
    dom.modes.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-mode')) === state.mode)); });
    renderPlayers(); renderTokens();
    var v = state.dice || 0, d = dom.die;
    if (d.getAttribute('data-v') !== String(v)) {
      d.setAttribute('data-v', String(v));
      d.classList.remove('is-roll'); void d.offsetWidth;
      if (v) d.classList.add('is-roll');
    }
    d.setAttribute('aria-label', v ? 'Die showing ' + v : 'Die not rolled');
    dom.roll.disabled = !(state.phase === 'roll' && state.turn === 0);
  }

  /* ---------- events + boot ---------- */
  dom.roll.addEventListener('click', humanRoll);
  dom.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  dom.modes.forEach(function (b) {
    b.addEventListener('click', function () {
      var m = Number(b.getAttribute('data-mode'));
      if (!MODES[m]) return;
      store.set('mode', m); UP.sfx('tap');
      if (state.mode === m && state.phase !== 'over') return;
      startNew(m);
    });
  });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); humanRoll(); }
  });
  function load() {
    stats = readStats();
    var saved = normalize(store.get('state', null));
    if (saved) {
      state = saved;
      if (state.phase === 'over') {
        if (!state.scored) {
          state.scored = true;
          ensureLb();
          stats.p++; if (state.winner === 0) stats.w++;
          store.set('stats', stats);
          UP.lbLocal.add(store, 'lb', modeKey(), state.winner === 0 ? 'win' : 'loss');
          syncLbSrc();
        }
        save(); render();
        say(state.winner === 0 ? 'You win. All four of your tokens are home.' : NAMES[state.winner] + ' brought all four tokens home.');
        showResult(true);
        return;
      }
      render();
      if (state.phase === 'wait') { say('Please wait…'); arm(advanceTurn, T_PASS); return; }
      if (state.phase === 'move') {
        if (state.turn === 0) say('Your move: die shows ' + state.dice + '. Choose a highlighted token or square.');
        else { say(NAMES[state.turn] + ' is moving…'); arm(aiMove, T_MOVE); }
        return;
      }
      if (state.turn === 0) say('Your turn. Roll the dice.');
      else { say(NAMES[state.turn] + ' is rolling…'); arm(doRoll, T_THINK); }
      return;
    }
    startNew(prefMode());
  }
  buildBoard();
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(dom.board); else window.addEventListener('resize', fit);
  load();
})();
