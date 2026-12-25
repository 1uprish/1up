/* Mahjong Solitaire · 1UP board game (no dependencies; talks only to window.UP + its own root).
   Rules (sources: play-mahjong-online.com, playdreamlab.com/blog/mahjong-solitaire-layouts,
   en.wikipedia.org/wiki/Mahjong_solitaire):
   - 144 tiles: bamboo / characters / dots 1-9 ×4 (=108), 4 winds ×4, 3 dragons ×4, 4 flowers and
     4 seasons (one each). Free = nothing on top and the left or right side open.
   - Remove free matching pairs; flowers match any flower and seasons any season, everything else
     needs its exact twin. A mismatched second pick only moves the selection.
   - Layout: classic five-layer Turtle, 87 + 36 + 16 + 4 + 1 positions (GNOME Mahjongg map, see
     hinata-ya.tech/games/en/games/shanghai/source); 35 tiles are free at the start.
   - Deals and shuffles (3 per game) are built backwards from free pairs, so every deal is solvable
     and a remix is solvable whenever the remaining tiles allow one. Hint follows a solved line
     (greedy restarts + bounded DFS) or picks the free pair that opens most tiles. Undo reverts a
     pair or a shuffle (and its count).
   - No free pair: prompt to shuffle while shuffles remain, otherwise dead end (streak resets).
     Timer starts on the first pick, pauses when the tab is hidden, stops on win / dead end. */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="mahjong"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('mahjong');
  var RM = UP.reducedMotion();

  var N = 144, MAX_SHUF = 3, SHIFT = 0.13, ASPECT = 1.3, BW = 15, BH = 8 * ASPECT;

  var POS = (function () {
    var list = [];
    function add(x, y, z) { list.push({ x: x, y: y, z: z, hx: Math.round(x * 2), hy: Math.round(y * 2) }); }
    var rows = [[0, 1, 12], [1, 3, 8], [2, 2, 10], [3, 1, 12], [4, 1, 12], [5, 2, 10], [6, 3, 8], [7, 1, 12]], r, i, x, y;
    for (r = 0; r < rows.length; r++) for (i = 0; i < rows[r][2]; i++) add(rows[r][1] + i, rows[r][0], 0);
    add(0, 3.5, 0); add(13, 3.5, 0); add(14, 3.5, 0);
    for (y = 1; y <= 6; y++) for (x = 4; x <= 9; x++) add(x, y, 1);
    for (y = 2; y <= 5; y++) for (x = 5; x <= 8; x++) add(x, y, 2);
    for (y = 3; y <= 4; y++) for (x = 6; x <= 7; x++) add(x, y, 3);
    add(6.5, 3.5, 4);
    return list;
  })();

  var cover = [], leftN = [], rightN = [], geom = [], FULL = new Uint8Array(N);
  (function () {
    var i, j, p, q, d;
    for (i = 0; i < N; i++) { cover[i] = []; leftN[i] = []; rightN[i] = []; FULL[i] = 1; }
    for (i = 0; i < N; i++) {
      p = POS[i];
      for (j = 0; j < N; j++) {
        if (i === j) continue;
        q = POS[j];
        if (q.z === p.z + 1 && Math.abs(q.hx - p.hx) < 2 && Math.abs(q.hy - p.hy) < 2) cover[i].push(j);
        else if (q.z === p.z && Math.abs(q.hy - p.hy) < 2) {
          d = q.hx - p.hx;
          if (d === 1 || d === 2) rightN[i].push(j);
          else if (d === -1 || d === -2) leftN[i].push(j);
        }
      }
      var vx = p.x - p.z * SHIFT, vy = p.y * ASPECT - p.z * SHIFT;
      geom[i] = {
        left: (vx / BW) * 100, top: (vy / BH) * 100,
        z: p.z * 1000 + p.hy * 20 + p.hx, vx: vx, vy: vy, lz: p.z
      };
    }
  })();

  function isFree(p, A) {
    if (!A[p]) return false;
    var c = cover[p], l = leftN[p], r = rightN[p], i, L = false, R = false;
    for (i = 0; i < c.length; i++) if (A[c[i]]) return false;
    for (i = 0; i < l.length; i++) if (A[l[i]]) { L = true; break; }
    for (i = 0; i < r.length; i++) if (A[r[i]]) { R = true; break; }
    return !(L && R);
  }

  var KINDS = {}, PAIR_KINDS = [];
  function defKind(id, cls, mark, main, label, small) {
    KINDS[id] = { cls: cls, mark: mark, main: main, label: label, small: !!small };
  }
  (function () {
    var suits = { b: ['mj-t--bamboo', 'bars', 'Bamboo'], c: ['mj-t--chars', 'W', 'Character'], d: ['mj-t--dots', 'dot', 'Dot'] }, s, n, S, i;
    for (s in suits) {
      S = suits[s];
      for (n = 1; n <= 9; n++) {
        defKind(s + n, S[0], S[1], String(n), S[2] + ' ' + n);
        PAIR_KINDS.push([s + n, s + n], [s + n, s + n]);
      }
    }
    [['wind-e', 'E', 'East Wind'], ['wind-s', 'S', 'South Wind'], ['wind-w', 'W', 'West Wind'], ['wind-n', 'N', 'North Wind']].forEach(function (w) {
      defKind(w[0], 'mj-t--wind', '~', w[1], w[2]);
      PAIR_KINDS.push([w[0], w[0]], [w[0], w[0]]);
    });
    [['drag-r', 'mj-t--red', 'R', 'Red Dragon'], ['drag-g', 'mj-t--green', 'G', 'Green Dragon'], ['drag-w', 'mj-t--blue', 'Wh', 'White Dragon', 1]].forEach(function (d) {
      defKind(d[0], 'mj-t--dragon ' + d[1], '', d[2], d[3], d[4]);
      PAIR_KINDS.push([d[0], d[0]], [d[0], d[0]]);
    });
    for (i = 1; i <= 4; i++) defKind('flower-' + i, 'mj-t--flower', 'F', String(i), 'Flower ' + i);
    for (i = 1; i <= 4; i++) defKind('season-' + i, 'mj-t--season', 'S', String(i), 'Season ' + i);
    PAIR_KINDS.push(['flower-1', 'flower-2'], ['flower-3', 'flower-4'], ['season-1', 'season-2'], ['season-3', 'season-4']);
  })();
  function isFlower(k) { return k.slice(0, 7) === 'flower-'; }
  function isSeason(k) { return k.slice(0, 7) === 'season-'; }
  function matches(a, b) { return a === b || ((isFlower(a) && isFlower(b)) || (isSeason(a) && isSeason(b))); }
  function groupOf(k) { return isFlower(k) ? 'flower' : isSeason(k) ? 'season' : k; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffleArr(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function peelPairs(start, tries) {
    for (var t = 0; t < tries; t++) {
      var A = start.slice(), pairs = [], left = 0, p, ok = true;
      for (p = 0; p < N; p++) if (A[p]) left++;
      while (left > 0) {
        var free = [];
        for (p = 0; p < N; p++) if (A[p] && isFree(p, A)) free.push(p);
        if (free.length < 2) { ok = false; break; }
        var i = rnd(free.length), j = rnd(free.length - 1);
        if (j >= i) j++;
        var a = free[i], b = free[j];
        A[a] = 0; A[b] = 0; left -= 2;
        pairs.push([a, b]);
      }
      if (ok) return pairs;
    }
    return null;
  }
  function dealKinds() {
    var pairs = null, k;
    for (k = 0; k < 40 && !pairs; k++) pairs = peelPairs(FULL, 1);
    if (!pairs) {
      var A = FULL.slice(), left = N, p;
      pairs = [];
      while (left > 0) {
        var free = [];
        for (p = 0; p < N; p++) if (A[p] && isFree(p, A)) free.push(p);
        if (free.length < 2) return null;
        A[free[0]] = 0; A[free[1]] = 0; left -= 2; pairs.push([free[0], free[1]]);
      }
    }
    var kp = shuffleArr(PAIR_KINDS.slice()), kinds = new Array(N), pr, a, b;
    for (k = 0; k < pairs.length; k++) {
      a = pairs[k][0]; b = pairs[k][1]; pr = kp[k];
      if (Math.random() < 0.5) { kinds[a] = pr[0]; kinds[b] = pr[1]; }
      else { kinds[a] = pr[1]; kinds[b] = pr[0]; }
    }
    return kinds;
  }
  /* Redeal the remaining tiles over the same occupied positions. Preferred route: peel the
     occupied positions into pairs, then assign the remaining matching kind-pairs to that order
     (guaranteed solvable). If the positions cannot be peeled in pairs, permute the kinds flat. */
  function remix(act, curKinds, curActive) {
    var out = curKinds.slice(), i, k, g;
    if (act.length <= 2) return out;
    var groups = {}, even = true;
    for (i = 0; i < act.length; i++) { g = groupOf(curKinds[act[i]]); (groups[g] = groups[g] || []).push(curKinds[act[i]]); }
    for (k in groups) if (groups[k].length % 2) even = false;
    var order = even ? peelPairs(curActive, 24) : null;
    if (order) {
      var kp = [];
      for (k in groups) {
        var list = shuffleArr(groups[k]);
        for (i = 0; i < list.length; i += 2) kp.push([list[i], list[i + 1]]);
      }
      shuffleArr(kp);
      for (i = 0; i < order.length; i++) {
        var pr = kp[i], a = order[i][0], b = order[i][1];
        if (Math.random() < 0.5) { out[a] = pr[0]; out[b] = pr[1]; } else { out[a] = pr[1]; out[b] = pr[0]; }
      }
      return out;
    }
    var flat = [];
    for (i = 0; i < act.length; i++) flat.push(curKinds[act[i]]);
    shuffleArr(flat);
    for (i = 0; i < act.length; i++) out[act[i]] = flat[i];
    return out;
  }

  var solveSeed = 1;
  function freeTilesIn(A) { var f = [], p; for (p = 0; p < N; p++) if (A[p] && isFree(p, A)) f.push(p); return f; }
  function freeCountIn(A) { var c = 0, p; for (p = 0; p < N; p++) if (A[p] && isFree(p, A)) c++; return c; }
  function candidatePairs(free, K) {
    var out = [], i, j;
    for (i = 0; i < free.length; i++) for (j = i + 1; j < free.length; j++) if (matches(K[free[i]], K[free[j]])) out.push([free[i], free[j]]);
    return out;
  }
  function rankMoves(moves, A) {
    for (var m = 0; m < moves.length; m++) {
      var mv = moves[m];
      A[mv[0]] = 0; A[mv[1]] = 0; mv.push(freeCountIn(A)); A[mv[0]] = 1; A[mv[1]] = 1;
    }
    moves.sort(function (x, y) { return y[2] - x[2]; });
    return moves;
  }
  function greedySolve(active0, K, seed) {
    var A = active0.slice(), seq = [], left = 0, p, s = (seed >>> 0) || 1;
    for (p = 0; p < N; p++) if (A[p]) left++;
    function r() { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }
    while (left > 0) {
      var moves = candidatePairs(freeTilesIn(A), K);
      if (!moves.length) return null;
      if (moves.length > 1) {
        for (var m = 0; m < moves.length; m++) {
          var mv = moves[m];
          A[mv[0]] = 0; A[mv[1]] = 0;
          mv.push(freeCountIn(A) + r() * 4);
          A[mv[0]] = 1; A[mv[1]] = 1;
        }
        moves.sort(function (x, y) { return y[2] - x[2]; });
      }
      var b = moves[0];
      A[b[0]] = 0; A[b[1]] = 0; left -= 2; seq.push([b[0], b[1]]);
    }
    return seq;
  }

  function q(sel) { return root.querySelector(sel); }
  var el = {
    board: q('[data-board]'), wrap: q('[data-wrap]'), overlay: q('[data-overlay]'), status: q('[data-status]'),
    time: q('[data-time]'), left: q('[data-left]'), best: q('[data-best]'), shufLeft: q('[data-shufleft]'), record: q('[data-record]'),
    hint: q('[data-hint]'), shuffle: q('[data-shuffle]'), undo: q('[data-undo]'), fresh: q('[data-new]')
  };
  var tileEls = [];
  function buildTiles() {
    var frag = document.createDocumentFragment(), p;
    tileEls = new Array(N);
    for (p = 0; p < N; p++) {
      var b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.className = 'mj-tile';
      b.setAttribute('data-p', String(p));
      b.setAttribute('data-x', String(POS[p].x)); b.setAttribute('data-y', String(POS[p].y)); b.setAttribute('data-z', String(POS[p].z));
      b.style.left = geom[p].left.toFixed(4) + '%';
      b.style.top = geom[p].top.toFixed(4) + '%';
      b.style.zIndex = String(geom[p].z);
      var face = document.createElement('span'); face.className = 'mj-face';
      b.appendChild(face);
      frag.appendChild(b);
      tileEls[p] = { b: b, face: face };
    }
    el.board.replaceChildren(frag);
  }
  function paintFace(p) {
    var k = kinds[p], def = KINDS[k], t = tileEls[p], f = t.face;
    t.b.setAttribute('data-kind', k);
    f.className = 'mj-face ' + def.cls;
    f.replaceChildren();
    var mk = document.createElement('span'); mk.className = 'mj-mark';
    if (def.mark === 'bars') {
      var bars = document.createElement('span'); bars.className = 'mj-bars';
      bars.appendChild(document.createElement('i')); bars.appendChild(document.createElement('i'));
      mk.appendChild(bars);
    } else if (def.mark === 'dot') {
      var dot = document.createElement('i'); dot.className = 'mj-dot'; mk.appendChild(dot);
    } else if (def.mark) mk.textContent = def.mark;
    var mn = document.createElement('b');
    mn.className = 'mj-main' + (def.small ? ' mj-main--sm' : '');
    mn.textContent = def.main;
    f.appendChild(mk); f.appendChild(mn);
  }

  var kinds = new Array(N), active = new Uint8Array(N), freeNow = new Uint8Array(N);
  var activeCount = N, shufflesLeft = MAX_SHUF, history = [];
  var UNDO_MAX = UP.UNDO_MAX || 3, undosLeft = UNDO_MAX, HINT_MAX = 3, hints = 0;
  var sel = -1, curP = -1, hintT = 0, hintOn = [];
  var started = false, done = false, dead = false, over = 0;
  var elapsed = 0, since = 0, tickId = 0, hideTimer = 0, resultToken = 0;
  var stats = { won: 0, streak: 0, best: 0 };

  function overlayOpen() { return el.overlay.childElementCount > 0; }
  function curMs() { return elapsed + (since ? Date.now() - since : 0); }
  function accrue() { if (since) { elapsed += Date.now() - since; since = 0; } }
  function focusBoard() { try { el.board.focus({ preventScroll: true }); } catch (e) { el.board.focus(); } }
  function cancelHide() { if (hideTimer) { clearTimeout(hideTimer); hideTimer = 0; } }
  function setStatus(msg) { el.status.textContent = msg; }
  function fmt(ms) { return UP.fmt.time(ms / 1000); }

  function paintTime() { el.time.textContent = UP.fmt.time(curMs() / 1000); }
  function tick() { if (since) paintTime(); }
  function runTimer() {
    if (since || done) return;
    since = Date.now();
    if (tickId) clearInterval(tickId);
    tickId = setInterval(tick, 250);
    paintTime();
  }
  function stopTimer() {
    accrue();
    if (tickId) { clearInterval(tickId); tickId = 0; }
    paintTime();
  }
  function stopTimerHard() {
    if (tickId) { clearInterval(tickId); tickId = 0; }
    since = 0; cancelHide();
  }

  function save() {
    store.set('state', {
      v: 1, kinds: kinds.slice(), active: Array.prototype.join.call(active, ''),
      shuf: shufflesLeft, hints: hints, t: Math.round(curMs()), started: started, result: over, history: history.slice(-400), undos: undosLeft
    });
  }
  function validHistory(h) {
    if (!Array.isArray(h) || h.length > 400) return false;
    for (var i = 0; i < h.length; i++) {
      var e = h[i];
      if (!e || typeof e !== 'object') return false;
      if (e.t === 'p') {
        if (!(e.a >= 0 && e.a < N && e.b >= 0 && e.b < N && e.a !== e.b)) return false;
      } else if (e.t === 's') {
        if (!Array.isArray(e.k) || e.k.length !== N || !(e.s >= 0 && e.s <= MAX_SHUF)) return false;
        for (var j = 0; j < N; j++) if (typeof e.k[j] !== 'string' || !KINDS[e.k[j]]) return false;
      } else return false;
    }
    return true;
  }
  function validState(s) {
    if (!s || typeof s !== 'object' || s.v !== 1) return false;
    if (!Array.isArray(s.kinds) || s.kinds.length !== N) return false;
    for (var i = 0; i < N; i++) if (typeof s.kinds[i] !== 'string' || !KINDS[s.kinds[i]]) return false;
    if (typeof s.active !== 'string' || s.active.length !== N || !/^[01]+$/.test(s.active)) return false;
    if (!(s.shuf >= 0 && s.shuf <= MAX_SHUF && s.shuf === Math.floor(s.shuf))) return false;
    if (typeof s.t !== 'number' || !isFinite(s.t) || s.t < 0) return false;
    if (s.result !== 0 && s.result !== 1 && s.result !== 2) return false;
    return validHistory(s.history);
  }

  function hasMove() {
    var seen = {}, p, g;
    for (p = 0; p < N; p++) {
      if (!active[p] || !freeNow[p]) continue;
      g = groupOf(kinds[p]);
      if (seen[g]) return true;
      seen[g] = 1;
    }
    return false;
  }
  function freePairs() {
    var free = [], out = [], i, j, p;
    for (p = 0; p < N; p++) if (active[p] && freeNow[p]) free.push(p);
    for (i = 0; i < free.length; i++) for (j = i + 1; j < free.length; j++) if (matches(kinds[free[i]], kinds[free[j]])) out.push([free[i], free[j]]);
    return out;
  }
  function clearHint() {
    if (hintT) { clearTimeout(hintT); hintT = 0; }
    for (var i = 0; i < hintOn.length; i++) tileEls[hintOn[i]].b.classList.remove('is-hint');
    hintOn = [];
  }
  /* Recompute free/blocked, selection and target highlights for every tile. */
  function refreshAll() {
    clearHint();
    var p, t, f, def;
    for (p = 0; p < N; p++) {
      t = tileEls[p];
      if (!active[p]) {
        freeNow[p] = 0;
        t.b.classList.add('is-gone');
        t.b.classList.remove('is-free', 'is-blocked', 'is-sel', 'is-target', 'is-cursor');
        t.b.removeAttribute('aria-pressed');
        continue;
      }
      t.b.classList.remove('is-gone');
      f = isFree(p, active) ? 1 : 0;
      freeNow[p] = f;
      t.b.classList.toggle('is-free', !!f);
      t.b.classList.toggle('is-blocked', !f);
      def = KINDS[kinds[p]];
      t.b.setAttribute('aria-label', def.label + ', ' + (f ? 'free' : 'blocked'));
      t.b.setAttribute('aria-disabled', f ? 'false' : 'true');
      t.b.classList.toggle('is-sel', p === sel);
      t.b.classList.toggle('is-target', sel >= 0 && p !== sel && !!f && matches(kinds[sel], kinds[p]));
      t.b.classList.toggle('is-cursor', p === curP);
      if (p === sel) t.b.setAttribute('aria-pressed', 'true'); else t.b.removeAttribute('aria-pressed');
    }
  }
  function updateHud() {
    paintTime();
    el.left.textContent = String(activeCount);
    el.best.textContent = stats.best > 0 ? fmt(stats.best) : '–';
    el.shufLeft.textContent = String(shufflesLeft);
    el.record.textContent = 'Won ' + stats.won + ' · Streak ' + stats.streak;
    el.shuffle.disabled = done || dead || shufflesLeft <= 0;
    var hl = Math.max(0, HINT_MAX - hints);
    el.hint.disabled = done || dead || hl <= 0;
    var lbl = el.hint.querySelector('span');
    if (lbl) lbl.textContent = 'Hint (' + hl + ')';
    el.hint.setAttribute('aria-label', hl > 0 ? 'Hint, ' + hl + ' left for this game, show a matching pair' : 'Hint, no hints left for this game');
    UP.undoUi(el.undo, undosLeft, history.length > 0, done);
  }
  function centerBoard() {
    if (el.wrap.scrollWidth > el.wrap.clientWidth + 4) {
      el.wrap.scrollLeft = Math.round((el.wrap.scrollWidth - el.wrap.clientWidth) / 2);
    }
  }

  function clearResult() { resultToken++; el.overlay.replaceChildren(); }
  function showWinOverlay(isBest) {
    clearHint();
    var tok = ++resultToken, used = MAX_SHUF - shufflesLeft;
    UP.result({
      mount: el.overlay,
      kicker: 'Board cleared',
      title: 'Turtle cleared.',
      text: isBest === null ? 'All 144 tiles are gone.' : isBest ? 'New best time.' : 'Best time: ' + fmt(stats.best) + '.',
      stats: [
        ['Time', fmt(elapsed)],
        ['Shuffles used', used + ' of ' + MAX_SHUF],
        ['Win streak', String(stats.streak)],
        ['Games won', String(stats.won)],
        ['Hints used', String(hints)]
      ],
      actions: [{ id: 'again', label: 'Play again', kind: 'primary' }]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'again') newGame(true);
    });
  }
  function showLoseOverlay() {
    clearHint();
    var tok = ++resultToken, canUndo = history.length > 0 && undosLeft > 0;
    var actions = [{ id: 'new', label: 'New game', kind: 'primary' }];
    if (canUndo) actions.push({ id: 'undo', label: 'Undo last move', kind: 'secondary' });
    UP.result({
      mount: el.overlay,
      kicker: 'No moves left',
      title: 'Board stuck.',
      text: canUndo ? 'No free pairs and no shuffles left. Undo your last move or deal a new board.' : 'No free pairs and no shuffles left. Deal a new board to go again.',
      stats: [['Tiles left', String(activeCount)], ['Time', fmt(elapsed)], ['Win streak', '0'], ['Hints used', String(hints)]],
      actions: actions
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      if (id === 'new') { newGame(true); return; }
      if (dead) {
        if (history.length && undosLeft > 0) undo();
        else { dead = false; over = 0; root.classList.remove('is-stuck'); updateHud(); save(); }
      }
    });
  }
  function win() {
    done = true; over = 1; dead = false; sel = -1; curP = -1;
    stopTimer();
    var final = Math.round(elapsed);
    stats.won += 1; stats.streak += 1;
    var isBest = !stats.best || final < stats.best;
    if (isBest) stats.best = final;
    store.set('stats', stats);
    root.classList.remove('is-stuck');
    refreshAll(); updateHud(); save();
    UP.sfx('win');
    setStatus('Board cleared in ' + fmt(final) + '. Win streak ' + stats.streak + '.');
    showWinOverlay(isBest);
  }
  function lose() {
    if (dead || done) return;
    dead = true; over = 2; sel = -1; curP = -1;
    stopTimer();
    stats.streak = 0; store.set('stats', stats);
    clearResult();
    refreshAll(); updateHud(); save();
    UP.sfx('lose');
    setStatus('No moves left. The board is stuck and the win streak resets.');
    showLoseOverlay();
  }
  /* No free pair: nudge towards Shuffle when any remain, otherwise it is a dead end. */
  function stuckOrLose(silent) {
    if (activeCount === 0) { win(); return; }
    if (hasMove()) { root.classList.remove('is-stuck'); return; }
    if (shufflesLeft > 0) {
      var was = root.classList.contains('is-stuck');
      root.classList.add('is-stuck');
      if (!silent && !was) { UP.toast('No free pairs left. Shuffle or undo.'); UP.sfx('bad'); }
      setStatus('No free pairs left. Shuffle (' + shufflesLeft + ' left) or undo.');
    } else lose();
  }

  function removePair(a, b) {
    history.push({ t: 'p', a: a, b: b });
    if (history.length > 400) history.shift();
    active[a] = 0; active[b] = 0; activeCount -= 2;
    sel = -1; curP = -1;
    refreshAll(); updateHud(); save();
    UP.sfx('move');
    setStatus('Removed ' + KINDS[kinds[a]].label + ' and ' + KINDS[kinds[b]].label + '. ' + activeCount + ' tiles left.');
    if (activeCount === 0) { win(); return; }
    stuckOrLose(false);
  }
  function pickTile(p) {
    if (done || dead || !active[p] || overlayOpen()) return;
    if (!freeNow[p]) {
      UP.sfx('bad');
      setStatus(KINDS[kinds[p]].label + ' is blocked. It needs nothing on top and one open side.');
      return;
    }
    clearHint();
    if (!started) started = true;
    runTimer();
    if (sel === p) {
      sel = -1; curP = p; refreshAll(); save(); UP.sfx('tap');
      setStatus('Deselected ' + KINDS[kinds[p]].label + '.');
      return;
    }
    if (sel < 0) {
      sel = p; curP = p; refreshAll(); save(); UP.sfx('tap');
      setStatus('Selected ' + KINDS[kinds[p]].label + '. Pick its match.');
      return;
    }
    var a = sel;
    if (matches(kinds[a], kinds[p])) { removePair(a, p); return; }
    sel = p; curP = p; refreshAll(); save(); UP.sfx('tap');
    setStatus('No match with ' + KINDS[kinds[a]].label + '. Selected ' + KINDS[kinds[p]].label + ' instead.');
  }
  function panToPair(pair) {
    if (el.wrap.scrollWidth <= el.wrap.clientWidth + 4) return;
    var cx = ((geom[pair[0]].left + geom[pair[1]].left) / 2 + (100 / BW) / 2) / 100 * el.board.clientWidth;
    var target = Math.max(0, Math.min(el.wrap.scrollWidth - el.wrap.clientWidth, Math.round(cx - el.wrap.clientWidth / 2)));
    try { el.wrap.scrollTo({ left: target, behavior: RM ? 'auto' : 'smooth' }); } catch (e) { el.wrap.scrollLeft = target; }
  }
  function doHint() {
    if (done || dead || overlayOpen() || !activeCount) return;
    if (hints >= HINT_MAX) { setStatus('No hints left for this game. Shuffle, undo or deal a new game.'); return; }
    refreshAll();
    var pairs = freePairs(), pick = null, i;
    if (!pairs.length) { stuckOrLose(false); return; }
    if (sel >= 0 && freeNow[sel]) {
      for (i = 0; i < pairs.length; i++) {
        if (pairs[i][0] === sel) { pick = [sel, pairs[i][1]]; break; }
        if (pairs[i][1] === sel) { pick = [sel, pairs[i][0]]; break; }
      }
    }
    if (!pick) {
      for (i = 0; i < 4 && !pick; i++) {
        var sol = greedySolve(active, kinds, 0x9e3779b9 ^ Math.imul(i + 1, 2654435761) ^ (solveSeed++));
        if (sol && sol.length) pick = sol[0];
      }
    }
    if (!pick) {
      var ranked = rankMoves(pairs.map(function (pr) { return pr.slice(); }), active);
      pick = ranked[0];
    }
    hintOn = [pick[0], pick[1]];
    hints++;
    tileEls[pick[0]].b.classList.add('is-hint');
    tileEls[pick[1]].b.classList.add('is-hint');
    hintT = setTimeout(clearHint, 3600);
    panToPair(pick);
    save(); updateHud();
    UP.sfx('tap');
    setStatus('Hint: ' + KINDS[kinds[pick[0]]].label + ' and ' + KINDS[kinds[pick[1]]].label + ' can be removed.');
  }
  function doShuffle() {
    if (done || dead || overlayOpen() || shufflesLeft <= 0) return;
    refreshAll();
    var act = [], p;
    for (p = 0; p < N; p++) if (active[p]) act.push(p);
    if (!started) started = true;
    runTimer();
    var prevK = kinds.slice(), prevS = shufflesLeft;
    var nk = remix(act, kinds, active);
    history.push({ t: 's', k: prevK, s: prevS });
    if (history.length > 400) history.shift();
    kinds = nk; shufflesLeft--;
    sel = -1; curP = -1;
    for (p = 0; p < N; p++) if (active[p]) paintFace(p);
    refreshAll(); updateHud(); save();
    UP.sfx('move');
    if (hasMove()) {
      root.classList.remove('is-stuck');
      setStatus('Shuffled. ' + shufflesLeft + ' shuffle' + (shufflesLeft === 1 ? '' : 's') + ' left, ' + activeCount + ' tiles on the board.');
    } else stuckOrLose(false);
  }
  function undo() {
    if (done || !history.length) return;
    if (undosLeft <= 0) { setStatus('No undos left this game (max 3).'); return; }
    undosLeft--;
    var wasDead = dead, wasOverlay = overlayOpen();
    if (wasOverlay) clearResult();
    clearHint();
    var h = history.pop(), p;
    if (h.t === 'p') {
      active[h.a] = 1; active[h.b] = 1; activeCount += 2;
    } else {
      kinds = h.k.slice(); shufflesLeft = h.s;
      for (p = 0; p < N; p++) if (active[p]) paintFace(p);
    }
    dead = false; over = 0; sel = -1; curP = -1;
    root.classList.remove('is-stuck');
    if (wasDead) runTimer();
    refreshAll(); updateHud(); save();
    UP.sfx('tap');
    setStatus(h.t === 'p' ? 'Pair restored. ' + activeCount + ' tiles left.' : 'Shuffle undone. ' + shufflesLeft + ' shuffles left, ' + activeCount + ' tiles.');
    if (!hasMove() && activeCount > 0) stuckOrLose(true);
  }
  function newGame(focus) {
    clearResult(); clearHint(); stopTimerHard();
    var k = null, p, guard = 0;
    while (!k && guard++ < 20) k = dealKinds();
    kinds = k || new Array(N).fill('b1');
    active = new Uint8Array(N); active.fill(1); activeCount = N;
    shufflesLeft = MAX_SHUF; hints = 0; history = []; undosLeft = UNDO_MAX;
    elapsed = 0; started = false; done = false; dead = false; over = 0; sel = -1; curP = -1;
    root.classList.remove('is-stuck');
    for (p = 0; p < N; p++) paintFace(p);
    refreshAll(); updateHud(); paintTime(); save(); centerBoard();
    setStatus('New game. ' + N + ' tiles, ' + MAX_SHUF + ' shuffles. Timer starts on your first pick.');
    if (focus) { UP.sfx('tap'); focusBoard(); }
  }
  function restore(s) {
    clearResult(); clearHint(); stopTimerHard();
    var p, cnt = 0;
    kinds = s.kinds.slice();
    active = new Uint8Array(N);
    for (p = 0; p < N; p++) { active[p] = s.active.charAt(p) === '1' ? 1 : 0; if (active[p]) cnt++; }
    activeCount = cnt; shufflesLeft = s.shuf; history = s.history.slice(-400);
    hints = typeof s.hints === 'number' && isFinite(s.hints) && s.hints >= 0 ? Math.min(HINT_MAX, Math.floor(s.hints)) : 0;
    undosLeft = typeof s.undos === 'number' && s.undos >= 0 && s.undos <= UNDO_MAX ? Math.floor(s.undos) : UNDO_MAX;
    elapsed = Math.max(0, Number(s.t) || 0); started = !!s.started || elapsed > 0;
    done = false; dead = false; over = 0; sel = -1; curP = -1;
    for (p = 0; p < N; p++) paintFace(p);
    root.classList.remove('is-stuck');
    refreshAll(); updateHud();
    if (activeCount === 0) {
      done = true; over = 1; stopTimer(); refreshAll(); updateHud(); save();
      setStatus('Board cleared in ' + fmt(elapsed) + '.');
      showWinOverlay(null);
      return;
    }
    if (s.result === 2) {
      dead = true; over = 2; stopTimer(); refreshAll(); updateHud(); save();
      setStatus('No moves left. The board is stuck.');
      showLoseOverlay();
      return;
    }
    if (started) runTimer(); else paintTime();
    if (!hasMove()) { save(); stuckOrLose(true); return; }
    save();
    setStatus(activeCount + ' tiles left. ' + (started ? 'Timer running.' : 'Timer starts on your first pick.'));
  }

  function kbStart() {
    var best = -1, bv = 1e9, bw = 1e9, p;
    for (p = 0; p < N; p++) {
      if (!active[p] || !freeNow[p]) continue;
      if (geom[p].vy < bv - 0.01 || (Math.abs(geom[p].vy - bv) <= 0.01 && geom[p].vx < bw)) { best = p; bv = geom[p].vy; bw = geom[p].vx; }
    }
    return best;
  }
  function kbAnnounce() {
    if (curP < 0 || !active[curP]) return;
    var msg = KINDS[kinds[curP]].label + ', ' + (freeNow[curP] ? 'free' : 'blocked') + '.';
    if (sel >= 0) msg += ' Selected: ' + KINDS[kinds[sel]].label + '.';
    setStatus(msg);
  }
  function kbMove(dx, dy) {
    if (done || dead) return;
    el.board.classList.add('is-kb');
    var cur = (curP >= 0 && active[curP] && freeNow[curP]) ? curP : kbStart();
    if (cur < 0) return;
    if (curP !== cur) { curP = cur; refreshAll(); kbAnnounce(); return; }
    var cx = geom[cur].vx, cy = geom[cur].vy, best = -1, bs = 1e9, p, ddx, ddy, pri, perp, sc;
    for (p = 0; p < N; p++) {
      if (p === cur || !active[p] || !freeNow[p]) continue;
      ddx = geom[p].vx - cx; ddy = geom[p].vy - cy;
      pri = dx ? ddx * dx : ddy * dy;
      if (pri <= 0.3) continue;
      perp = dx ? Math.abs(ddy) : Math.abs(ddx);
      sc = pri + perp * 2.4 + geom[p].lz * 0.6;
      if (sc < bs) { bs = sc; best = p; }
    }
    if (best >= 0) { curP = best; refreshAll(); kbAnnounce(); }
  }
  el.board.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (done || dead || overlayOpen()) return;
    var k = e.key, p;
    if (k === 'ArrowLeft') { e.preventDefault(); kbMove(-1, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); kbMove(1, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); kbMove(0, -1); }
    else if (k === 'ArrowDown') { e.preventDefault(); kbMove(0, 1); }
    else if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      refreshAll();
      p = (curP >= 0 && active[curP] && freeNow[curP]) ? curP : kbStart();
      if (p >= 0) { curP = p; pickTile(p); }
    } else if (k === 'Escape') {
      if (sel >= 0 || curP >= 0) {
        e.preventDefault(); sel = -1; curP = -1; el.board.classList.remove('is-kb'); refreshAll(); save();
        setStatus('Selection cleared.');
      }
    }
  });

  el.board.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.mj-tile') : null;
    if (!t) return;
    var p = Number(t.getAttribute('data-p'));
    el.board.classList.remove('is-kb');
    focusBoard();
    pickTile(p);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (document.querySelector('dialog[open]') || overlayOpen()) return;
    var k = String(e.key).length === 1 ? e.key.toLowerCase() : '';
    if ('hsun'.indexOf(k) < 0 || k === '' || !KINDS[kinds[0]]) return;
    if (k === 'h') { e.preventDefault(); doHint(); }
    else if (k === 's') { e.preventDefault(); doShuffle(); }
    else if (k === 'u') { e.preventDefault(); undo(); }
    else if (k === 'n') { e.preventDefault(); newGame(true); }
  });
  var rzT = 0;
  window.addEventListener('resize', function () {
    if (rzT) cancelAnimationFrame(rzT);
    rzT = requestAnimationFrame(function () { rzT = 0; centerBoard(); });
  });
  el.hint.addEventListener('click', function () { doHint(); });
  el.shuffle.addEventListener('click', function () { doShuffle(); });
  el.undo.addEventListener('click', function () { undo(); });
  el.fresh.addEventListener('click', function () { newGame(true); });

  /* Hidden tab: pause the clock, save after a beat (not during reload teardown). */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearHint();
      if (since) {
        accrue();
        if (tickId) { clearInterval(tickId); tickId = 0; }
        paintTime();
      }
      if (started && !done && !dead) {
        cancelHide();
        hideTimer = setTimeout(function () {
          hideTimer = 0;
          if (document.hidden && started && !done && !dead) save();
        }, 1000);
      }
    } else {
      cancelHide();
      if (started && !done && !dead && !since) { runTimer(); save(); }
    }
  });

  (function boot() {
    var st = store.get('stats', null);
    stats = { won: 0, streak: 0, best: 0 };
    if (st && typeof st === 'object') {
      stats.won = Math.max(0, Math.floor(Number(st.won) || 0));
      stats.streak = Math.max(0, Math.floor(Number(st.streak) || 0));
      stats.best = Math.max(0, Number(st.best) || 0);
    }
    buildTiles();
    var s = store.get('state', null);
    if (validState(s)) restore(s); else newGame(false);
    centerBoard();
  })();
})();
