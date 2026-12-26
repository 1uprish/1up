/* Backgammon · 1UP. Talks only to window.UP + its own root.
   Rules: standard single game (no doubling cube, no gammon multipliers). 15 checkers each on 24 points;
   you move first from high to low and bear off from points 1–6, computer mirrored from 19–24. Two dice,
   doubles = four moves; both dice must be used when a legal way exists, otherwise the only playable die
   (or the larger, if either alone can be played). Bar checkers enter first (you on 25 − die, computer on
   die). A lone checker hit goes to the bar; 2+ checkers block a point; own checkers stack. Bear off only
   with all 15 home: exact die, or a higher die for the highest occupied point. First to bear off all 15
   wins. Easy = random legal; Medium = heuristic; Hard = 2-ply over the opponent's 36 replies. Seeded RNG
   dice are persisted so reload resumes and tests can rig rolls. Undo restores the start of your turn.
   Sources: https://www.bkgm.com/rules.html , http://usbgf.org/learn-backgammon/rules-of-backgammon */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="backgammon"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('backgammon');
  var LEVELS = ['easy', 'medium', 'hard'];
  var RM = UP.reducedMotion();
  var T_THINK = RM ? 80 : 420, T_SHOW = RM ? 160 : 900, T_PASS = RM ? 150 : 600, T_NOMOVE = RM ? 250 : 1100;

  var dom = {
    w: root.querySelector('[data-w]'),
    l: root.querySelector('[data-l]'),
    board: root.querySelector('[data-board]'),
    overlay: root.querySelector('[data-overlay]'),
    roll: root.querySelector('[data-roll]'),
    undo: root.querySelector('[data-undo]'),
    fresh: root.querySelector('[data-new]'),
    status: root.querySelector('[data-status]'),
    diceWrap: root.querySelector('[data-dice]'),
    dice: Array.prototype.slice.call(root.querySelectorAll('[data-die]')),
    dbl: root.querySelector('[data-dbl]'),
    levels: Array.prototype.slice.call(root.querySelectorAll('[data-level]'))
  };
  var pts = [], barP, barC, trayP, trayC;
  var state = null, stats = { w: 0, l: 0, g: 0 };
  function levelLabel() { var l = state && state.level ? state.level : 'medium'; return l.charAt(0).toUpperCase() + l.slice(1); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: stats.w, d: 0, l: stats.l };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      cur = {};
      var bucket = state && state.level ? state.level : 'medium';
      cur[bucket] = { w: s.w, d: 0, l: s.l };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, d: 0, l: s.l });
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { w: stats.w, d: 0, l: stats.l }); }
  function hudRecord() {
    ensureLb();
    var lv = state && state.level ? state.level : 'medium';
    return UP.lbLocal.get(store, 'lb', lv) || { w: 0, d: 0, l: 0 };
  }
  function lbResult() {
    ensureLb();
    var rec = UP.lbLocal.get(store, 'lb', state.level) || { w: 0, d: 0, l: 0 };
    var won = state.winner === 'p';
    return {
      metric: { label: 'Wins', value: rec.w, display: String(rec.w), hi: true },
      variant: 'vs Computer \u00B7 ' + levelLabel(),
      details: [['Record', rec.w + 'W \u00B7 ' + rec.l + 'L'], ['Last game', won ? 'Won' : 'Lost'], ['Your checkers off', state.off[0] + ' / 15']],
      outcome: won ? 'win' : 'loss',
      excluded: false,
    };
  }
  var sel = null, focusPt = 23, timer = 0, gen = 0, resultTok = 0;

    function asc(a, b) { return a - b; }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function say(msg) { dom.status.textContent = msg; }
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
  function isDie(v) { return v === 1 || v === 2 || v === 3 || v === 4 || v === 5 || v === 6; }
  function diceArr(d) { return d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : [d[0], d[1]]; }
  function fmtDice(d) { return d[0] + ' and ' + d[1]; }
  function notation(s) { return (s[0] === 24 ? 'bar' : s[0] + 1) + '/' + (s[2] === 25 ? 'off' : s[2] + 1); }
  function arm(fn, ms) {
    clearTimeout(timer);
    var g = gen;
    timer = setTimeout(function () { if (g === gen) fn(); }, ms);
  }
  function snap(s) { return { pts: s.pts.slice(), bar: s.bar.slice(), off: s.off.slice() }; }
  function cloneBoard(b) { return { pts: b.pts.slice(), bar: b.bar.slice(), off: b.off.slice() }; }

    function inHome(who, b) {
    var pi = who === 'p' ? 0 : 1, lo = who === 'p' ? 0 : 18, hi = lo + 6, i, cnt = 0, v;
    if (b.bar[pi] > 0) return false;
    for (i = lo; i < hi; i++) { v = b.pts[i]; if (who === 'p' ? v > 0 : v < 0) cnt += Math.abs(v); }
    return cnt === 15 - b.off[pi];
  }
  // any of who's checkers further from the edge than i (between i and the bear-off edge)?
  function hasHigher(who, b, i) {
    var j;
    if (who === 'p') { for (j = i + 1; j < 6; j++) if (b.pts[j] > 0) return true; }
    else { for (j = i + 1; j < 24; j++) if (b.pts[j] < 0) return true; }
    return false;
  }
  // All single steps for one die, as [from, die, to] (from 24 = bar, to 25 = off).
  function stepsFrom(b, who, die) {
    var out = [], i, t, bar = b.bar[who === 'p' ? 0 : 1];
    function open(idx) { return who === 'p' ? b.pts[idx] >= -1 : b.pts[idx] <= 1; }
    if (bar > 0) {
      i = who === 'p' ? 24 - die : die - 1;
      if (open(i)) out.push([24, die, i]);
      return out;
    }
    for (i = 0; i < 24; i++) {
      if (who === 'p' ? b.pts[i] <= 0 : b.pts[i] >= 0) continue;
      if (who === 'p') {
        t = i - die;
        if (t >= 0) { if (open(t)) out.push([i, die, t]); }
        else if (inHome('p', b) && (die === i + 1 || (die > i + 1 && !hasHigher('p', b, i)))) out.push([i, die, 25]);
      } else {
        t = i + die;
        if (t < 24) { if (open(t)) out.push([i, die, t]); }
        else if (inHome('c', b) && (die === 24 - i || (die > 24 - i && !hasHigher('c', b, i)))) out.push([i, die, 25]);
      }
    }
    return out;
  }
  function applyStep(b, who, s) {
    var pi = who === 'p' ? 0 : 1, oi = 1 - pi, from = s[0], to = s[2], v, hit = false;
    if (from === 24) b.bar[pi]--;
    else b.pts[from] += who === 'p' ? -1 : 1;
    if (to === 25) { b.off[pi]++; return { hit: false }; }
    v = b.pts[to];
    if (who === 'p' ? v === -1 : v === 1) { b.bar[oi]++; b.pts[to] = 0; hit = true; }
    b.pts[to] += who === 'p' ? 1 : -1;
    return { hit: hit };
  }
  // Every legal full play for a roll. Returns { seqs: [{steps, board}], len } where every seq uses
  // the maximum number of dice; if only one die can be used (non-doubles) only the larger is kept.
  function legalPlays(board, who, dice) {
    var sorted = dice.slice().sort(function (a, c) { return a - c; }), memo = {};
    function key(b, left) { return b.pts.join(',') + '|' + b.bar.join(',') + '|' + b.off.join(',') + '|' + left.join(','); }
    function rec(b, left) {
      var k = key(b, left);
      if (memo[k]) return memo[k];
      var lists = [], tried = {}, i, j, o, sub, nb, nl, opts;
      for (i = 0; i < left.length; i++) {
        if (tried[left[i]]) continue;
        tried[left[i]] = 1;
        opts = stepsFrom(b, who, left[i]);
        for (j = 0; j < opts.length; j++) {
          nb = cloneBoard(b); applyStep(nb, who, opts[j]);
          nl = left.slice(); nl.splice(i, 1);
          sub = rec(nb, nl);
          if (!sub.length) lists.push([opts[j]]);
          else for (o = 0; o < sub.length; o++) lists.push([opts[j]].concat(sub[o]));
        }
      }
      memo[k] = lists;
      return lists;
    }
    var lists = rec(cloneBoard(board), sorted), best = 0, i;
    for (i = 0; i < lists.length; i++) if (lists[i].length > best) best = lists[i].length;
    lists = lists.filter(function (l) { return l.length === best; });
    if (best === 1 && dice[0] !== dice[1]) {
      var hi = Math.max(dice[0], dice[1]);
      var hiOnly = lists.filter(function (l) { return l[0][1] === hi; });
      if (hiOnly.length) lists = hiOnly;
    }
    if (!best) return { seqs: [], len: 0 };
    var seqs = lists.map(function (steps) {
      var b = cloneBoard(board);
      for (var j = 0; j < steps.length; j++) applyStep(b, who, steps[j]);
      return { steps: steps, board: b };
    });
    return { seqs: seqs, len: best };
  }

    function evalBoard(b, who) {
    var me = who === 'p' ? 1 : -1, i, d, j, v, threats, s = 0, pipMe = 0, pipOp = 0, made = 0, risk = 0;
    var pi = who === 'p' ? 0 : 1;
    for (i = 0; i < 24; i++) {
      v = b.pts[i] * me;
      if (v > 0) {
        pipMe += v * (who === 'p' ? i + 1 : 24 - i);
        if (v >= 2) made++;
        else {
          threats = 0;
          for (d = 1; d <= 6; d++) {
            j = who === 'p' ? i + d : i - d;
            if (j >= 0 && j < 24 && b.pts[j] * me < 0) threats++;
          }
          if (threats) risk += 3 + threats * 1.3;
        }
      } else if (v < 0) pipOp += (-v) * (who === 'p' ? 24 - i : i + 1);
    }
    s += (b.off[pi] - b.off[1 - pi]) * 9 + (b.bar[1 - pi] - b.bar[pi]) * 13 + made * 2.2 - (pipMe - pipOp) * 0.1 - risk;
    return s;
  }
  function oppBest(b, who) {
    var opp = who === 'p' ? 'c' : 'p', sum = 0, a, c, plays, best, i, v;
    for (a = 1; a <= 6; a++) {
      for (c = 1; c <= 6; c++) {
        plays = legalPlays(b, opp, a === c ? [a, a, a, a] : [a, c]);
        best = evalBoard(b, opp);
        for (i = 0; i < plays.seqs.length; i++) { v = evalBoard(plays.seqs[i].board, opp); if (v > best) best = v; }
        sum += best;
      }
    }
    return sum / 36;
  }
  function chooseCompPlay(board, d, level, rng) {
    var plays = legalPlays(board, 'c', diceArr(d)), seqs = plays.seqs, i;
    if (!seqs.length) return null;
    if (level === 'easy') return seqs[Math.floor(rng.next() * seqs.length)];
    var ranked = seqs.map(function (p, idx) { return { i: idx, v: evalBoard(p.board, 'c') }; });
    ranked.sort(function (a, b) { return b.v - a.v; });
    if (level === 'medium') return seqs[ranked[0].i];
    var top = ranked.slice(0, 4), bestI = top[0].i, bestV = -Infinity, sc, pb;
    for (i = 0; i < top.length; i++) {
      pb = seqs[top[i].i].board;
      sc = evalBoard(pb, 'c') - 0.55 * oppBest(pb, 'c');
      if (sc > bestV) { bestV = sc; bestI = top[i].i; }
    }
    return seqs[bestI];
  }

    function startPts() {
    var p = [], i;
    for (i = 0; i < 24; i++) p.push(0);
    p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5;
    p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5;
    return p;
  }
  function freshState(level, seed) {
    return { v: 1, level: level, seed: (seed >>> 0) || 1, pts: startPts(), bar: [0, 0], off: [0, 0], turn: 'p', dice: null, prefix: [], start: null, phase: 'play', winner: '', scored: false, undos: UP.UNDO_MAX || 3 };
  }
  function validStep(s) {
    return Array.isArray(s) && s.length === 3 && s[0] % 1 === 0 && s[2] % 1 === 0 && s[0] >= 0 && s[0] <= 24 && isDie(s[1]) && s[2] >= 0 && s[2] <= 25;
  }
  function validBoard(b) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.pts) || b.pts.length !== 24 || !Array.isArray(b.bar) || b.bar.length !== 2 || !Array.isArray(b.off) || b.off.length !== 2) return false;
    var pos = 0, neg = 0, i, v;
    for (i = 0; i < 24; i++) {
      v = b.pts[i];
      if (typeof v !== 'number' || v % 1 || v < -15 || v > 15) return false;
      if (v > 0) pos += v; else neg -= v;
    }
    for (i = 0; i < 2; i++) {
      if (typeof b.bar[i] !== 'number' || typeof b.off[i] !== 'number' || b.bar[i] < 0 || b.off[i] < 0 || b.bar[i] % 1 || b.off[i] % 1) return false;
    }
    return pos + b.bar[0] + b.off[0] === 15 && neg + b.bar[1] + b.off[1] === 15;
  }
  function normalize(s) {
    if (!s || typeof s !== 'object' || !validBoard(s) || LEVELS.indexOf(s.level) === -1) return null;
    if ((s.turn !== 'p' && s.turn !== 'c') || (s.phase !== 'play' && s.phase !== 'over')) return null;
    var out = {
      v: 1, level: s.level, seed: (Number(s.seed) >>> 0) || 1, pts: s.pts.slice(), bar: s.bar.slice(), off: s.off.slice(),
      turn: s.turn, dice: null, prefix: [], start: null, phase: s.phase, winner: s.winner === 'p' || s.winner === 'c' ? s.winner : '', scored: !!s.scored,
      undos: typeof s.undos === 'number' && s.undos >= 0 && s.undos <= 3 ? Math.floor(s.undos) : (UP.UNDO_MAX || 3)
    };
    if (Array.isArray(s.dice) && s.dice.length === 2 && isDie(s.dice[0]) && isDie(s.dice[1]) && validBoard(s.start)) {
      out.dice = s.dice.slice();
      out.start = { pts: s.start.pts.slice(), bar: s.start.bar.slice(), off: s.start.off.slice() };
      if (Array.isArray(s.prefix) && s.prefix.length <= 4 && s.prefix.every(validStep)) out.prefix = s.prefix.map(function (x) { return x.slice(); });
    }
    return out;
  }
  function readStats() {
    var s = store.get('stats', null), out = { w: 0, l: 0, g: 0 };
    if (s && typeof s === 'object') { out.w = Math.max(0, Number(s.w) || 0); out.l = Math.max(0, Number(s.l) || 0); out.g = out.w + out.l; }
    return out;
  }
  function prefLevel() { var v = store.get('level', 'medium'); return LEVELS.indexOf(v) === -1 ? 'medium' : v; }
  function save() { store.set('state', state); }
  function restoreStart() { state.pts = state.start.pts.slice(); state.bar = state.start.bar.slice(); state.off = state.start.off.slice(); state.prefix = []; }
  function fits(steps, prefix) {
    for (var i = 0; i < prefix.length; i++) if (steps[i][0] !== prefix[i][0] || steps[i][1] !== prefix[i][1] || steps[i][2] !== prefix[i][2]) return false;
    return true;
  }
  // Next legal steps for the player from the persisted turn-start board + prefix.
  function computeNext() {
    var empty = { len: 0, next: [] };
    if (state.phase !== 'play' || state.turn !== 'p' || !state.dice || !state.start) return empty;
    var plays = legalPlays(state.start, 'p', diceArr(state.dice));
    if (!plays.seqs.length) return empty;
    var k = state.prefix.length, seen = {}, next = [], i, st, key;
    for (i = 0; i < plays.seqs.length; i++) {
      var s = plays.seqs[i].steps;
      if (s.length <= k || !fits(s, state.prefix)) continue;
      st = s[k]; key = st.join(',');
      if (!seen[key]) { seen[key] = 1; next.push(st); }
    }
    return { len: plays.len, next: next };
  }
  function remainingDice() {
    var arr = state.dice ? diceArr(state.dice) : [], i, k;
    for (i = 0; i < state.prefix.length; i++) { k = arr.indexOf(state.prefix[i][1]); if (k >= 0) arr.splice(k, 1); }
    return arr;
  }

  function score(w) {
    if (state.scored) return;
    ensureLb();
    state.scored = true; stats.g++;
    if (w === 'p') stats.w++; else stats.l++;
    store.set('stats', stats);
    UP.lbLocal.add(store, 'lb', state.level, w === 'p' ? 'win' : 'loss');
    syncLbSrc();
  }
  function showResult(silent) {
    var tok = ++resultTok, won = state.winner === 'p';
    if (!silent) UP.sfx(won ? 'win' : 'lose');
    UP.result({
      mount: dom.overlay,
      result: lbResult(),
      kicker: won ? 'Single game won' : 'Single game lost',
      title: won ? 'You win.' : 'Computer wins.',
      text: won ? 'All fifteen of your checkers are off the board.' : 'The computer bore off all fifteen of its checkers first.',
      stats: [['Your checkers off', state.off[0] + ' / 15'], ['Computer off', state.off[1] + ' / 15'], ['Games won', hudRecord().w + ' of ' + (hudRecord().w + hudRecord().l)]],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }, { id: 'review', label: 'Review board', kind: 'secondary' }]
    }).then(function (id) {
      if (tok !== resultTok) return;
      dom.overlay.replaceChildren();
      if (id === 'again') newGame();
    });
  }
  function gameOver(w) {
    gen++; clearTimeout(timer);
    state.phase = 'over'; state.winner = w; sel = null;
    score(w); save(); render();
    say(w === 'p' ? 'You win. All fifteen of your checkers are off.' : 'Computer wins. It bore off all fifteen checkers first.');
    showResult(false);
  }
  function startCompTurn() {
    if (state.phase !== 'play') return;
    state.turn = 'c'; state.dice = null; state.prefix = []; state.start = null; sel = null;
    save(); render(); say('Computer is rolling…');
    arm(compMove, T_THINK);
  }
  function compMove() {
    if (state.phase !== 'play' || state.turn !== 'c') return;
    var rng = makeRng(state.seed);
    var d = [1 + Math.floor(rng.next() * 6), 1 + Math.floor(rng.next() * 6)];
    state.start = snap(state); state.dice = d; state.prefix = [];
    var play = chooseCompPlay(state.start, d, state.level, rng);
    state.seed = rng.s;
    var hits = 0, i, desc = 'no legal move.';
    if (play) {
      for (i = 0; i < play.steps.length; i++) if (applyStep(state, 'c', play.steps[i]).hit) hits++;
      state.prefix = play.steps.map(function (s) { return s.slice(); });
      desc = play.steps.map(notation).join(', ') + (hits ? '. Hit, your checker goes to the bar.' : '.');
    }
    save(); render();
    say('Computer rolled ' + fmtDice(d) + ': ' + desc);
    if (state.off[1] === 15) { gameOver('c'); return; }
    arm(endCompTurn, T_SHOW);
  }
  function endCompTurn() {
    if (state.phase !== 'play') return;
    state.turn = 'p'; state.dice = null; state.prefix = []; state.start = null;
    save(); render(); say('Your turn. Roll the dice.');
  }
  function finishPlayerTurn(note) {
    sel = null;
    if (state.off[0] === 15) { gameOver('p'); return; }
    save(); render();
    say(note + ' Computer is rolling…');
    arm(startCompTurn, T_PASS);
  }
  function roll() {
    if (state.phase !== 'play' || state.turn !== 'p' || state.dice) return;
    var rng = makeRng(state.seed);
    var d = [1 + Math.floor(rng.next() * 6), 1 + Math.floor(rng.next() * 6)];
    state.seed = rng.s; state.dice = d; state.start = snap(state); state.prefix = []; sel = null;
    save(); render(); UP.sfx('tap');
    var ctx = computeNext();
    if (!ctx.next.length) {
      say('Rolled ' + fmtDice(d) + '. No legal move. Passing to the computer.');
      arm(startCompTurn, T_NOMOVE);
      return;
    }
    say('Rolled ' + fmtDice(d) + (d[0] === d[1] ? '. Doubles, four moves of ' + d[0] + '.' : '.') + ' Pick a checker to move.');
  }
  function undo() {
    if (state.phase !== 'play' || state.turn !== 'p' || !state.dice || !state.start || !state.prefix.length) return;
    var ctx = computeNext();
    if (state.prefix.length >= ctx.len) return;
    if (state.undos <= 0) { say('No undos left this game (max 3).'); return; }
    state.undos--;
    restoreStart(); sel = null;
    save(); render(); UP.sfx('tap');
    say('Turn reset. Dice still show ' + fmtDice(state.dice) + '. Pick a checker to move.');
  }
  function stepPlayer(step, ctx) {
    var pi = step[2] === 25 || step[0] === 24;
    var info = applyStep(state, 'p', step);
    state.prefix.push(step);
    var note = 'You played ' + notation(step) + (info.hit ? '. Hit, computer checker to the bar.' : '.');
    UP.sfx(info.hit || pi ? 'ok' : 'move');
    if (state.prefix.length >= ctx.len) { finishPlayerTurn(note); return; }
    var nctx = computeNext(), left = remainingDice(), still = false, i;
    if (sel !== null) { for (i = 0; i < nctx.next.length; i++) if (nctx.next[i][0] === sel) still = true; if (!still) sel = null; }
    save(); render();
    say(note + (left.length > 1 ? ' Dice left: ' + left.join(' and ') + '.' : ' One die left: ' + left[0] + '.') + ' Pick a checker to move.');
  }
  function tap(target) {
    if (state.phase !== 'play' || state.turn !== 'p' || !state.dice) return;
    var ctx = computeNext(), i;
    if (!ctx.next.length) return;
    if (sel !== null) {
      var steps = [];
      for (i = 0; i < ctx.next.length; i++) if (ctx.next[i][0] === sel && ctx.next[i][2] === target) steps.push(ctx.next[i]);
      if (steps.length) {
        steps.sort(function (a, b) { return a[1] - b[1]; });
        stepPlayer(steps[0], ctx);
        return;
      }
    }
    var can = false;
    if (target === 24) { for (i = 0; i < ctx.next.length; i++) if (ctx.next[i][0] === 24) can = true; }
    else if (target < 24) { for (i = 0; i < ctx.next.length; i++) if (ctx.next[i][0] === target) can = true; }
    if (can) {
      if (sel === target) { sel = null; render(); return; }
      sel = target; UP.sfx('tap');
      if (target === 24) { for (i = 0; i < ctx.next.length; i++) if (ctx.next[i][0] === 24) { focusPt = ctx.next[i][2]; break; } }
      render();
      if (target === 24 && focusPt !== null) { try { pts[focusPt].focus({ preventScroll: true }); } catch (e) { pts[focusPt].focus(); } }
      return;
    }
    if (sel !== null) { sel = null; render(); }
  }
  function newGame() {
    gen++; clearTimeout(timer); resultTok++; dom.overlay.replaceChildren(); sel = null; focusPt = 23;
    state = freshState(prefLevel(), (Math.random() * 4294967296) >>> 0);
    save(); render(); say('New game. You start. Roll the dice.');
  }
  function reconcile() {
    var plays = legalPlays(state.start, 'p', diceArr(state.dice));
    if (!plays.seqs.length) { restoreStart(); return 'nomove'; }
    var k = state.prefix.length, ok = k <= plays.len, i;
    if (ok) { ok = false; for (i = 0; i < plays.seqs.length; i++) if (fits(plays.seqs[i].steps, state.prefix)) { ok = true; break; } }
    if (!ok) { restoreStart(); return 'reset'; }
    return k === plays.len ? 'done' : 'move';
  }

    function buildBoard() {
    dom.board.replaceChildren();
    var layout = [
      ['tl', 'top', [12, 13, 14, 15, 16, 17]],
      ['tr', 'top', [18, 19, 20, 21, 22, 23]],
      ['bl', 'bot', [11, 10, 9, 8, 7, 6]],
      ['br', 'bot', [5, 4, 3, 2, 1, 0]]
    ];
    layout.forEach(function (g) {
      var half = mk('div', 'bg-half bg-' + g[0]);
      g[2].forEach(function (idx) {
        var b = mk('button', 'bg-pt bg-pt--' + g[1]);
        b.type = 'button'; b.setAttribute('data-pt', idx);
        b.addEventListener('click', function () { tap(idx); });
        pts[idx] = b; half.appendChild(b);
      });
      dom.board.appendChild(half);
    });
    var bar = mk('div', 'bg-bar');
    barC = mk('div', 'bg-barz bg-barz--c'); barC.setAttribute('role', 'img'); barC.setAttribute('data-bar', 'c');
    barP = mk('button', 'bg-barz bg-barz--p'); barP.type = 'button'; barP.setAttribute('data-bar', 'p');
    barP.addEventListener('click', function () { tap(24); });
    bar.appendChild(barC); bar.appendChild(barP); dom.board.appendChild(bar);
    trayC = mk('div', 'bg-tray bg-tray--c'); trayC.setAttribute('role', 'img'); trayC.setAttribute('data-tray', 'c');
    trayP = mk('button', 'bg-tray bg-tray--p'); trayP.type = 'button'; trayP.setAttribute('data-tray', 'p');
    trayP.addEventListener('click', function () { tap(25); });
    dom.board.appendChild(trayC); dom.board.appendChild(trayP);
  }
  function fit() {
    var half = dom.board.querySelector('.bg-half');
    if (!half) return;
    var w = half.clientWidth / 6;
    if (w > 0) dom.board.style.setProperty('--bg-cw', (w * 0.84).toFixed(2) + 'px');
  }
  function stack(host, base, n, who, extra) {
    var k;
    host.className = base + (n > 4 ? ' is-stack' : '');
    host.replaceChildren();
    for (k = 0; k < n; k++) host.appendChild(mk('span', 'bg-ck bg-ck--' + who));
    if (extra) host.appendChild(mk('span', 'bg-hint', String(extra)));
  }
  function render() {
    root.setAttribute('data-phase', state.phase);
    root.setAttribute('data-turn', state.turn);
    var hr = hudRecord();
    dom.w.textContent = UP.fmt.num(hr.w);
    dom.l.textContent = UP.fmt.num(hr.l);
    dom.levels.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-level') === state.level)); });
    var ctx = computeNext(), src = {}, dst = {}, i, k, s;
    for (i = 0; i < ctx.next.length; i++) src[ctx.next[i][0]] = 1;
    if (sel !== null && !src[sel]) sel = null;
    if (sel !== null) {
      for (i = 0; i < ctx.next.length; i++) {
        s = ctx.next[i];
        if (s[0] !== sel) continue;
        if (!(s[2] in dst) || s[1] < dst[s[2]]) dst[s[2]] = s[1];
      }
    }
    for (i = 0; i < 24; i++) {
      var b = pts[i], v = state.pts[i], n = Math.abs(v), own = v > 0;
      var cls = 'bg-pt bg-pt--' + (i < 12 ? 'bot' : 'top');
      if (n > 4) cls += ' is-stack';
      if (src[i]) cls += ' is-src';
      if (sel === i) cls += ' is-sel';
      if (i in dst) cls += ' is-dst';
      b.className = cls;
      b.tabIndex = i === focusPt ? 0 : -1;
      var label = 'Point ' + (i + 1) + ', ' + (n ? n + (own ? ' of yours' : ' of computer') : 'empty');
      if (i in dst) label += ', move here with die ' + dst[i];
      else if (sel === i) label += ', selected';
      else if (src[i]) label += ', can move';
      b.setAttribute('aria-label', label);
      b.replaceChildren(mk('span', 'bg-tri'), mk('span', 'bg-num', String(i + 1)));
      for (k = 0; k < n; k++) b.appendChild(mk('span', 'bg-ck bg-ck--' + (own ? 'p' : 'c')));
      if (i in dst) b.appendChild(mk('span', 'bg-hint', String(dst[i])));
    }
    // bar
    barC.className = 'bg-barz bg-barz--c' + (state.bar[1] > 4 ? ' is-stack' : '');
    barC.replaceChildren(mk('span', 'bg-zlab', 'bar'));
    for (k = 0; k < state.bar[1]; k++) barC.appendChild(mk('span', 'bg-ck bg-ck--c'));
    barC.setAttribute('aria-label', 'Computer bar, ' + state.bar[1] + ' checkers');
    stack(barP, 'bg-barz bg-barz--p' + (src[24] ? ' is-src' : '') + (sel === 24 ? ' is-sel' : ''), state.bar[0], 'p');
    barP.appendChild(mk('span', 'bg-zlab', 'bar'));
    barP.tabIndex = state.bar[0] > 0 ? 0 : -1;
    barP.setAttribute('aria-label', 'Your bar, ' + state.bar[0] + ' checkers' + (src[24] ? ', can enter' : ''));
    // trays
    trayC.className = 'bg-tray bg-tray--c';
    trayC.replaceChildren(mk('span', 'bg-tray__n', String(state.off[1])), mk('span', 'bg-tray__l', 'off'));
    trayC.setAttribute('aria-label', 'Computer off tray, ' + state.off[1] + ' of 15 checkers off');
    trayP.className = 'bg-tray bg-tray--p' + (25 in dst ? ' is-dst' : '');
    trayP.replaceChildren(mk('span', 'bg-tray__n', String(state.off[0])), mk('span', 'bg-tray__l', 'off'));
    if (25 in dst) trayP.appendChild(mk('span', 'bg-hint', String(dst[25])));
    trayP.setAttribute('aria-label', 'Your off tray, ' + state.off[0] + ' of 15 checkers off' + (25 in dst ? ', bear off here with die ' + dst[25] : ''));
    // dice + buttons
    var d = state.dice;
    for (i = 0; i < 2; i++) {
      var de = dom.dice[i], val = d ? d[i] : 0;
      de.setAttribute('data-v', String(val));
    }
    dom.dbl.hidden = !(d && d[0] === d[1]);
    dom.diceWrap.setAttribute('aria-label', d ? 'Dice: ' + d[0] + ' and ' + d[1] + (d[0] === d[1] ? ', doubles' : '') : 'Dice not rolled');
    dom.roll.disabled = !(state.phase === 'play' && state.turn === 'p' && !state.dice);
    UP.undoUi(dom.undo, state.undos, state.phase === 'play' && state.turn === 'p' && !!state.dice && state.prefix.length > 0 && state.prefix.length < ctx.len, false);
  }

    dom.roll.addEventListener('click', roll);
  dom.undo.addEventListener('click', undo);
  dom.fresh.addEventListener('click', function () { UP.sfx('tap'); newGame(); });
  dom.levels.forEach(function (b) {
    b.addEventListener('click', function () {
      var lv = b.getAttribute('data-level');
      if (LEVELS.indexOf(lv) === -1) return;
      state.level = lv; store.set('level', lv); save(); render(); UP.sfx('tap');
      say('Computer set to ' + lv.charAt(0).toUpperCase() + lv.slice(1) + '.');
    });
  });
  function idxAt(col, top) { col = Math.max(0, Math.min(11, col)); return top ? col + 12 : 11 - col; }
  function moveFocus(i) {
    focusPt = i;
    pts.forEach(function (b, k) { b.tabIndex = k === i ? 0 : -1; });
    try { pts[i].focus({ preventScroll: true }); } catch (e) { pts[i].focus(); }
  }
  dom.board.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'ArrowUp' && k !== 'ArrowDown') return;
    var t = document.activeElement, a = t && t.getAttribute ? t.getAttribute('data-pt') : null;
    if (a === null || a === undefined) return;
    e.preventDefault();
    var idx = Number(a), col = idx < 12 ? 11 - idx : idx - 12, top = idx >= 12;
    if (k === 'ArrowLeft') col--; else if (k === 'ArrowRight') col++; else top = !top;
    moveFocus(idxAt(col, top));
  });
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); roll(); }
    else if (e.key === 'u' || e.key === 'U') { e.preventDefault(); undo(); }
  });

    function load() {
    stats = readStats();
    var saved = normalize(store.get('state', null));
    if (saved) {
      state = saved; render();
      if (state.phase === 'over') {
        score(state.winner === 'c' ? 'c' : 'p'); save(); render();
        say(state.winner === 'p' ? 'You win. All fifteen of your checkers are off.' : 'Computer wins. It bore off all fifteen checkers first.');
        showResult(true);
        return;
      }
      if (state.turn === 'c') {
        if (!state.dice) { say('Computer is rolling…'); arm(compMove, T_THINK); }
        else { say('Computer has moved. Your turn next.'); arm(endCompTurn, T_SHOW); }
        return;
      }
      if (!state.dice) { say('Your turn. Roll the dice.'); return; }
      var st = reconcile();
      render();
      if (st === 'nomove') { say('Rolled ' + fmtDice(state.dice) + '. No legal move. Passing to the computer.'); arm(startCompTurn, T_NOMOVE); }
      else if (st === 'done') { if (state.off[0] === 15) gameOver('p'); else { say('Your turn is done. Computer is rolling…'); arm(startCompTurn, T_PASS); } }
      else say('Your move: dice show ' + fmtDice(state.dice) + '. Pick a checker to move.');
      return;
    }
    newGame();
  }
  buildBoard();
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(dom.board); else window.addEventListener('resize', fit);
  load();
})();
