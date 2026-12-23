/* Go 9x9 · 1UP. Player is Black, computer is White. Rules implemented: alternating moves
   on empty intersections, orthogonal groups, captures when a group has no liberties, suicide
   forbidden (unless the move captures first), simple ko (a move may not recreate the position
   from before the opponent's last move), pass, two consecutive passes end the game, Chinese-style
   area scoring (stones on board + territory surrounded only by one colour) with 7.5 komi for
   White. The computer always answers a pass with a pass. Undo (max 3 per game) takes back the
   player's last move together with the reply. Sources: British Go Association rules overview
   (britgo.org), Sensei's Library on ko and area scoring. */
(function () {
  'use strict';
  var root = document.querySelector('[data-game="go-9x9"]');
  if (!root || !window.UP) return;
  var UP = window.UP, store = UP.store('go-9x9');
  var N = 9, SIZE = 81, KOMI = 7.5, BLACK = 1, WHITE = 2, UNDO_MAX = UP.UNDO_MAX || 3;
  var NEI = [];
  (function () {
    for (var i = 0; i < SIZE; i++) {
      var r = (i / N) | 0, c = i % N, a = [];
      if (r > 0) a.push(i - N); if (r < N - 1) a.push(i + N); if (c > 0) a.push(i - 1); if (c < N - 1) a.push(i + 1);
      NEI.push(a);
    }
  })();

  var el = {
    turn: root.querySelector('[data-go-turn]'), caps: root.querySelector('[data-go-caps]'), wins: root.querySelector('[data-go-wins]'),
    undo: root.querySelector('[data-undo]'), pass: root.querySelector('[data-go-pass]'), fresh: root.querySelector('[data-go-new]'),
    msg: root.querySelector('[data-go-msg]'), overlay: root.querySelector('[data-go-overlay]')
  };
  var btns = Array.prototype.slice.call(root.querySelectorAll('[data-go-pt]'));
  var S = null, busy = false, resultToken = 0, gen = 0, aiTimer = 0, cursor = 40;
  var wins = Math.max(0, Math.floor(Number(store.get('wins', 0)) || 0));
  var losses = Math.max(0, Math.floor(Number(store.get('losses', 0)) || 0));

  /* ---------- rules engine ---------- */
  function posStr(b) { return b.join(''); }
  function analyze(b, i) {
    var col = b[i], stack = [i], inGroup = {}, libSeen = {}, stones = [], libs = 0;
    inGroup[i] = 1;
    while (stack.length) {
      var x = stack.pop(); stones.push(x);
      var ns = NEI[x];
      for (var k = 0; k < ns.length; k++) {
        var y = ns[k];
        if (b[y] === 0) { if (!libSeen[y]) { libSeen[y] = 1; libs++; } }
        else if (b[y] === col && !inGroup[y]) { inGroup[y] = 1; stack.push(y); }
      }
    }
    return { stones: stones, libs: libs };
  }
  /* Play col at i on a copy of b. Returns null for occupied points or suicide. */
  function tryPlay(b, i, col) {
    if (b[i] !== 0) return null;
    var opp = 3 - col, nb = b.slice(), caps = 0, ns = NEI[i], k, s, seen = {};
    nb[i] = col;
    for (k = 0; k < ns.length; k++) {
      var j = ns[k];
      if (nb[j] === opp && !seen[j]) {
        var g = analyze(nb, j);
        for (s = 0; s < g.stones.length; s++) seen[g.stones[s]] = 1;
        if (g.libs === 0) { for (s = 0; s < g.stones.length; s++) { nb[g.stones[s]] = 0; caps++; } }
      }
    }
    var mine = analyze(nb, i);
    if (mine.libs === 0) return { suicide: true };
    return { b: nb, caps: caps, libs: mine.libs, size: mine.stones.length };
  }
  function isKoForbidden(res, prevB, ko) { return !!ko && posStr(res.b) === ko; }
  function nextKo(res, prevB) { return res.caps === 1 && res.libs === 1 ? posStr(prevB) : null; }

  function score(b) {
    var black = 0, white = 0, seen = new Array(SIZE), i;
    for (i = 0; i < SIZE; i++) { if (b[i] === BLACK) black++; else if (b[i] === WHITE) white++; }
    for (i = 0; i < SIZE; i++) {
      if (b[i] !== 0 || seen[i]) continue;
      var stack = [i], region = 0, tb = false, tw = false;
      seen[i] = 1;
      while (stack.length) {
        var x = stack.pop(); region++;
        var ns = NEI[x];
        for (var k = 0; k < ns.length; k++) {
          var y = ns[k];
          if (b[y] === 0) { if (!seen[y]) { seen[y] = 1; stack.push(y); } }
          else if (b[y] === BLACK) tb = true; else tw = true;
        }
      }
      if (tb && !tw) black += region; else if (tw && !tb) white += region;
    }
    return { black: black, white: white + KOMI };
  }

  /* ---------- state ---------- */
  function fresh() { return { v: 1, b: new Array(SIZE).fill(0), turn: BLACK, caps: [0, 0], passes: 0, ko: null, last: -1, moves: 0, hist: [], undos: UNDO_MAX, over: false, result: null, cur: 40 }; }
  function snap() { return { b: S.b.slice(), turn: S.turn, caps: S.caps.slice(), passes: S.passes, ko: S.ko, last: S.last, moves: S.moves }; }
  function save() { if (!S) return; store.set('state', S); }
  function validBoard(b) {
    if (!Array.isArray(b) || b.length !== SIZE) return false;
    for (var i = 0; i < SIZE; i++) if (b[i] !== 0 && b[i] !== 1 && b[i] !== 2) return false;
    return true;
  }
  function validSnap(h) {
    if (!h || !validBoard(h.b)) return false;
    if (h.turn !== BLACK && h.turn !== WHITE) return false;
    if (!Array.isArray(h.caps) || h.caps.length !== 2) return false;
    return true;
  }
  function valid(s) {
    if (!s || s.v !== 1 || !validBoard(s.b)) return false;
    if (s.turn !== BLACK && s.turn !== WHITE) return false;
    if (!Array.isArray(s.caps) || s.caps.length !== 2 || s.caps[0] < 0 || s.caps[1] < 0) return false;
    if (typeof s.undos !== 'number' || s.undos < 0 || s.undos > UNDO_MAX) return false;
    if (!Array.isArray(s.hist) || s.hist.length > 8 || s.hist.some(function (h) { return !validSnap(h); })) return false;
    if (s.ko !== null && typeof s.ko !== 'string') return false;
    if (typeof s.moves !== 'number' || s.moves < 0) return false;
    if (s.passes !== 0 && s.passes !== 1 && s.passes !== 2) return false;
    if (s.over && (!s.result || typeof s.result.black !== 'number' || typeof s.result.white !== 'number')) return false;
    return true;
  }
  function load() {
    var s = store.get('state', null);
    S = fresh();
    if (valid(s)) {
      S = {
        v: 1, b: s.b.slice(), turn: s.turn, caps: [Math.floor(s.caps[0]), Math.floor(s.caps[1])], passes: s.passes, ko: s.ko, last: -1,
        moves: Math.floor(s.moves), hist: s.hist.slice(-8).map(function (h) { return { b: h.b.slice(), turn: h.turn, caps: h.caps.slice(), passes: h.passes || 0, ko: h.ko || null, last: typeof h.last === 'number' ? h.last : -1, moves: h.moves || 0 }; }),
        undos: Math.floor(s.undos), over: !!s.over, result: s.over ? s.result : null, cur: 40
      };
    }
    cursor = 40;
  }

  /* ---------- painting ---------- */
  function updateUndo() { UP.undoUi(el.undo, S.undos, S.hist.length > 0, busy || S.turn !== BLACK); }
  function paint() {
    if (!S) return;
    el.turn.textContent = S.over ? 'Done' : S.turn === BLACK ? 'Black' : 'White';
    el.caps.textContent = String(S.caps[0]);
    el.wins.textContent = String(wins);
    el.pass.disabled = S.over || busy || S.turn !== BLACK;
    var i, v;
    for (i = 0; i < SIZE; i++) {
      v = S.b[i];
      var b = btns[i];
      b.className = 'go-pt' + (v === BLACK ? ' is-b' : v === WHITE ? ' is-w' : '') + (i === S.last ? ' is-last' : '');
      b.tabIndex = i === cursor ? 0 : -1;
      b.setAttribute('aria-label', label(i));
      b.setAttribute('aria-disabled', String(S.over || S.turn !== BLACK || v !== 0));
    }
    updateUndo();
  }
  function label(i) {
    var r = ((i / N) | 0) + 1, c = (i % N) + 1, v = S.b[i];
    return 'Row ' + r + ', column ' + c + ', ' + (v === BLACK ? 'black stone' : v === WHITE ? 'white stone' : 'empty') + (i === S.last ? ', last move' : '');
  }
  function say(t) { el.msg.textContent = t; }
  function focusCursor(scroll) {
    var b = btns[cursor];
    if (!b) return;
    try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); }
  }
  function moveCursor(dc, dr) {
    var r = (cursor / N) | 0, c = cursor % N;
    cursor = Math.max(0, Math.min(N - 1, r + dr)) * N + Math.max(0, Math.min(N - 1, c + dc));
    paint();
    focusCursor();
  }

  /* ---------- game flow ---------- */
  function pushHist() { S.hist.push(snap()); if (S.hist.length > 8) S.hist.shift(); }
  function applyMove(i, col, res) {
    var prev = S.b;
    S.ko = nextKo(res, prev);
    S.b = res.b;
    S.caps[col === BLACK ? 0 : 1] += res.caps;
    S.last = i; S.passes = 0; S.moves++;
    S.turn = 3 - col;
    return prev;
  }
  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function play(i) {
    if (!S || S.over) { if (S && S.over) say('The game is over. Start a new game or review the board.'); return; }
    if (busy || S.turn !== BLACK) return;
    cursor = i;
    if (S.b[i] !== 0) { say('That point already has a stone.'); UP.sfx('bad'); paint(); return; }
    var res = tryPlay(S.b, i, BLACK);
    if (!res || res.suicide) { say('Suicide is not allowed: that stone would have no liberties.'); UP.sfx('bad'); paint(); return; }
    if (isKoForbidden(res, S.b, S.ko)) { say('Ko: that move would repeat the previous position. Play elsewhere first.'); UP.sfx('bad'); paint(); return; }
    pushHist();
    applyMove(i, BLACK, res);
    busy = true;
    UP.sfx(res.caps ? 'ok' : 'move');
    paint(); save();
    say('Your move. ' + (res.caps ? 'Captured ' + res.caps + (res.caps === 1 ? ' stone. ' : ' stones. ') : '') + 'White is thinking.');
    scheduleAi();
  }
  function scheduleAi() {
    clearTimeout(aiTimer);
    var myGen = gen;
    aiTimer = setTimeout(function () { if (myGen !== gen) return; aiMove(); }, UP.reducedMotion() ? 40 : 300);
  }
  function aiPass() {
    S.passes++;
    S.ko = null; S.last = -1; S.moves++;
    if (S.passes >= 2) { busy = false; finish(); return; }
    S.turn = BLACK; busy = false;
    save(); paint(); UP.sfx('tap');
    say('White passed. Your move.');
  }
  function finish() {
    var sc = score(S.b), won = sc.black > sc.white;
    S.over = true; busy = false;
    S.result = { black: sc.black, white: sc.white, won: won, counted: true };
    if (won) wins++; else losses++;
    store.set('wins', wins); store.set('losses', losses);
    save(); paint();
    UP.sfx(won ? 'win' : 'lose');
    say(won ? 'You win. Black ' + sc.black + ' to White ' + sc.white + '.' : 'White wins. Black ' + sc.black + ' to White ' + sc.white + '.');
    showResult(false);
  }
  function showResult(silent) {
    if (!S.result) return;
    var tok = ++resultToken, r = S.result;
    var acts = [{ id: 'new', label: 'New game', kind: 'primary' }];
    if (S.hist.length > 0 && S.undos > 0) acts.push({ id: 'undo', label: 'Undo last move', kind: 'secondary' });
    acts.push({ id: 'view', label: 'Review board', kind: 'ghost' });
    UP.result({
      mount: el.overlay,
      kicker: 'Two passes · area scoring',
      title: r.won ? 'You win.' : 'White wins.',
      text: 'Black ' + r.black + ' points, White ' + r.white + ' points including 7.5 komi.',
      stats: [['Black (you)', String(r.black)], ['White (computer)', String(r.white)], ['Wins', String(wins)], ['Losses', String(losses)]],
      actions: acts
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') newGame(true);
      else if (id === 'undo') undo();
      else say('Board under review. Press N for a new game.');
    });
  }
  function newGame(focus) {
    gen++; clearTimeout(aiTimer); busy = false; clearResult();
    S = fresh(); cursor = 40;
    save(); paint(); UP.sfx('tap');
    say('New game. Your move. You are Black.');
    if (focus) focusCursor();
  }
  function undo() {
    if (!S) return;
    if (S.undos <= 0) { say('No undos left this game (max 3).'); UP.sfx('bad'); return; }
    if (!S.hist.length || busy) return;
    gen++; clearTimeout(aiTimer);
    if (S.over && S.result && S.result.counted) {
      if (S.result.won) wins = Math.max(0, wins - 1); else losses = Math.max(0, losses - 1);
      store.set('wins', wins); store.set('losses', losses);
    }
    S.undos--;
    var h = S.hist.pop();
    S.b = h.b.slice(); S.turn = BLACK; S.caps = h.caps.slice(); S.passes = h.passes; S.ko = h.ko; S.last = h.last; S.moves = h.moves;
    S.over = false; S.result = null;
    clearTimeout(aiTimer); busy = false; clearResult();
    cursor = S.last >= 0 ? S.last : 40;
    UP.sfx('tap'); save(); paint(); say('Move taken back. ' + S.undos + (S.undos === 1 ? ' undo' : ' undos') + ' left this game. Your move.');
    focusCursor();
  }
  function pass() {
    if (!S || S.over || busy || S.turn !== BLACK) return;
    pushHist();
    S.passes++; S.ko = null; S.last = -1; S.moves++;
    if (S.passes >= 2) { finish(); return; }
    S.turn = WHITE; busy = true;
    save(); paint(); UP.sfx('tap');
    say('You passed. White replies.');
    scheduleAi();
  }

  /* ---------- computer opponent ---------- */
  function isEye(b, i, col) {
    var ns = NEI[i], k;
    for (k = 0; k < ns.length; k++) if (b[ns[k]] !== col) return false;
    var r = (i / N) | 0, c = i % N, bad = 0, diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (k = 0; k < 4; k++) {
      var rr = r + diag[k][0], cc = c + diag[k][1];
      if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
      if (b[rr * N + cc] !== col) bad++;
    }
    var edges = (r === 0 || r === N - 1 ? 1 : 0) + (c === 0 || c === N - 1 ? 1 : 0);
    return bad <= (edges === 0 ? 1 : 0);
  }
  function aiChoose() {
    var b = S.b, stones = 0, i, k;
    for (i = 0; i < SIZE; i++) if (b[i]) stones++;
    var best = -1, bestSc = -1e9;
    for (i = 0; i < SIZE; i++) {
      if (b[i] !== 0) continue;
      var r = (i / N) | 0, c = i % N, edge = Math.min(r, c, N - 1 - r, N - 1 - c);
      if (isEye(b, i, WHITE)) continue;
      var res = tryPlay(b, i, WHITE);
      if (!res || res.suicide) continue;
      if (S.ko && posStr(res.b) === S.ko) continue;
      var sc = res.caps * 14;
      if (res.caps) sc += 6;
      if (res.libs === 1) sc -= res.size * 8 + 14;
      var ns = NEI[i], seenG = {};
      for (k = 0; k < ns.length; k++) {
        var j = ns[k];
        if (b[j] === WHITE && !seenG[j]) {
          var g = analyze(b, j);
          for (var s = 0; s < g.stones.length; s++) seenG[g.stones[s]] = 1;
          if (g.libs === 1 && res.libs >= 2) sc += 9 + g.stones.length * 4;
        }
      }
      if (stones < 12) {
        sc += edge === 0 ? -7 : edge === 1 ? -2 : edge === 2 ? 1.2 : edge === 3 ? 1.4 : 0.5;
      } else {
        sc += edge === 0 ? -1.8 : edge === 1 ? -0.6 : 0.2;
      }
      /* influence near existing stones, and a small nudge near the player's last move */
      for (k = 0; k < ns.length; k++) {
        var y = ns[k];
        if (b[y] === WHITE) sc += 0.9; else if (b[y] === BLACK) sc += res.libs >= 2 ? 0.3 : 0;
        var r2 = (y / N) | 0, c2 = y % N;
        if (r2 > 0 && b[y - N]) sc += 0.35; if (r2 < N - 1 && b[y + N]) sc += 0.35;
        if (c2 > 0 && b[y - 1]) sc += 0.35; if (c2 < N - 1 && b[y + 1]) sc += 0.35;
      }
      if (S.last >= 0) {
        var lr = (S.last / N) | 0, lc = S.last % N, d = Math.max(Math.abs(lr - r), Math.abs(lc - c));
        if (d === 1) sc += 1.2; else if (d === 2) sc += 0.6;
      }
      sc += Math.random() * 1.1;
      if (sc > bestSc) { bestSc = sc; best = i; }
    }
    return bestSc < -22 ? -1 : best;
  }
  function aiMove() {
    if (!S || S.over || S.turn !== WHITE) { busy = false; paint(); return; }
    if (S.passes > 0) { aiPass(); return; }
    var i = aiChoose();
    if (i < 0) { aiPass(); return; }
    var res = tryPlay(S.b, i, WHITE);
    if (!res || res.suicide) { aiPass(); return; }
    applyMove(i, WHITE, res);
    busy = false;
    save(); paint(); UP.sfx(res.caps ? 'ok' : 'move');
    say('White played row ' + (((i / N) | 0) + 1) + ', column ' + ((i % N) + 1) + '.' + (res.caps ? ' Captured ' + res.caps + (res.caps === 1 ? ' stone.' : ' stones.') : '') + ' Your move.');
  }

  /* ---------- input ---------- */
  btns.forEach(function (b, i) {
    b.addEventListener('click', function () { cursor = i; play(i); });
    b.addEventListener('focus', function () { if (cursor !== i) { cursor = i; paint(); } });
  });
  el.pass.addEventListener('click', function () { pass(); });
  el.undo.addEventListener('click', function () { undo(); });
  el.fresh.addEventListener('click', function () { newGame(true); });

  root.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === 'ArrowLeft') { e.preventDefault(); moveCursor(-1, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); moveCursor(1, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); moveCursor(0, -1); }
    else if (k === 'ArrowDown') { e.preventDefault(); moveCursor(0, 1); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || !S) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'p' || k === 'P') { e.preventDefault(); pass(); }
    else if (k === 'u' || k === 'U') { e.preventDefault(); undo(); }
    else if (k === 'n' || k === 'N') { e.preventDefault(); newGame(true); }
  });

  window.__go = {
    get state() { return S; },
    posStr: posStr,
    score: function (b) { return score(b || S.b); },
    aiChoose: aiChoose
  };

  load();
  paint();
  if (S.over) {
    say(S.result.won ? 'Game over. You won.' : 'Game over. White won.');
    showResult(true);
  } else if (S.turn === WHITE) {
    busy = true; paint();
    say('White is thinking.');
    scheduleAi();
  } else {
    say(S.moves ? 'Your move.' : 'Your move. You are Black.');
  }
})();
