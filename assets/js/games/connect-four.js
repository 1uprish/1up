/* Connect Four · 1UP board game. No dependencies; talks only to window.UP + its own root.
   Rules implemented (standard Hasbro "Classic Connect 4" drop play):
   - Two players alternate dropping one disc into one of seven columns of a 6-row grid.
   - A disc falls to the lowest empty slot in that column; a full column cannot be played.
   - The first player to connect four discs of their colour horizontally, vertically or
     diagonally wins. If all 42 slots fill with no four, the round is a draw.
   - vs Computer: the human plays Red and drops first; Yellow replies. Easy picks a random
     legal column, Medium takes wins, blocks open threes and prefers the centre, Hard runs
     alpha-beta negamax (depth 6, centre-first ordering, threat + centre evaluation) and
     always takes an immediate win or blocks an immediate threat. 2 Players: pass-and-play.
   - The PopOut / Pop 10 variants are not part of standard drop play and are out of scope.
   Sources: https://instructions.hasbro.com/en-gb/instruction/the-classic-game-of-connect-4
            https://en.wikipedia.org/wiki/Connect_Four (rules, solved-game context) */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="connect-four"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('connect-four');
  var W = 7, H = 6, N = 42;
  var ORDER = [3, 2, 4, 1, 5, 0, 6];
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  var DEPTH = 6;
  var DROP = 230, AI_WAIT = 280, END_WAIT = 460;
  var WINSCORE = 100000;
  var WINDOWS = (function () {
    var out = [], r, c, d, dr, dc, k, r3, c3, cells;
    for (r = 0; r < H; r++) {
      for (c = 0; c < W; c++) {
        for (d = 0; d < 4; d++) {
          dr = DIRS[d][0];
          dc = DIRS[d][1];
          r3 = r + 3 * dr;
          c3 = c + 3 * dc;
          if (r3 < 0 || r3 >= H || c3 < 0 || c3 >= W) continue;
          cells = [];
          for (k = 0; k < 4; k++) cells.push((r + k * dr) * W + (c + k * dc));
          out.push(cells);
        }
      }
    }
    return out;
  })();

  /* ---------- pure rules ---------- */
  function zeros() {
    var a = [], i;
    for (i = 0; i < N; i++) a.push(0);
    return a;
  }
  function landRow(b, c) {
    for (var r = H - 1; r >= 0; r--) if (!b[r * W + c]) return r;
    return -1;
  }
  function legalCols(b) {
    var m = [], i;
    for (i = 0; i < W; i++) if (!b[ORDER[i]]) m.push(ORDER[i]);
    return m;
  }
  function winAt(b, idx) {
    var p = b[idx];
    if (!p) return null;
    var r0 = (idx / W) | 0, c0 = idx % W;
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], back = 0, fwd = 0, r, c, k;
      while (true) {
        r = r0 - (back + 1) * dr;
        c = c0 - (back + 1) * dc;
        if (r < 0 || r >= H || c < 0 || c >= W || b[r * W + c] !== p) break;
        back++;
      }
      while (true) {
        r = r0 + (fwd + 1) * dr;
        c = c0 + (fwd + 1) * dc;
        if (r < 0 || r >= H || c < 0 || c >= W || b[r * W + c] !== p) break;
        fwd++;
      }
      if (back + fwd + 1 >= 4) {
        var sr = r0 - back * dr, sc = c0 - back * dc, cells = [];
        for (k = 0; k < 4; k++) cells.push((sr + k * dr) * W + (sc + k * dc));
        return cells;
      }
    }
    return null;
  }
  function findWin(b) {
    for (var i = 0; i < N; i++) {
      if (!b[i]) continue;
      var w = winAt(b, i);
      if (w) return { cells: w, p: b[i] };
    }
    return null;
  }
  function winDir(cells) {
    var a = cells[0], b = cells[1];
    if (((a / W) | 0) === ((b / W) | 0)) return 'horizontally';
    if (a % W === b % W) return 'vertically';
    return 'diagonally';
  }

  /* ---------- computer opponent ---------- */
  function hashOf(b) {
    var h = 2166136261, i;
    for (i = 0; i < N; i++) {
      h ^= b[i] + i * 3 + 1;
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function evalBoard(b, me) {
    var opp = 3 - me, s = 0, i, k, w, a, o, v;
    for (i = 0; i < WINDOWS.length; i++) {
      w = WINDOWS[i];
      a = 0;
      o = 0;
      for (k = 0; k < 4; k++) {
        v = b[w[k]];
        if (v === me) a++;
        else if (v === opp) o++;
      }
      if (a && o) continue;
      if (a === 3) s += 32;
      else if (a === 2) s += 6;
      else if (a === 1) s += 1;
      else if (o === 3) s -= 36;
      else if (o === 2) s -= 6;
      else if (o === 1) s -= 1;
    }
    for (i = 0; i < H; i++) {
      v = b[i * W + 3];
      if (v === me) s += 5;
      else if (v === opp) s -= 5;
    }
    return s;
  }
  // Negamax with alpha-beta pruning, called with player p to move at the given depth.
  // A win for p scores WINSCORE - ply so faster wins are preferred.
  function negamax(b, p, depth, alpha, beta, ply) {
    var moves = legalCols(b), n = moves.length;
    if (!n) return 0; // grid full: draw
    if (depth <= 0) return evalBoard(b, p);
    var best = -Infinity;
    for (var k = 0; k < n; k++) {
      var c = moves[k], r = landRow(b, c), idx = r * W + c;
      b[idx] = p;
      var s = winAt(b, idx) ? WINSCORE - ply : -negamax(b, 3 - p, depth - 1, -beta, -alpha, ply + 1);
      b[idx] = 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }
  // Immediate win, then immediate block, then alpha-beta search for Yellow (player 2).
  function hardColumn(b) {
    var free = legalCols(b), i, c, idx, w;
    if (!free.length) return -1;
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 2;
      w = winAt(b, idx);
      b[idx] = 0;
      if (w) return c;
    }
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 1;
      w = winAt(b, idx);
      b[idx] = 0;
      if (w) return c;
    }
    var best = -Infinity, choice = free[0];
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 2;
      var s = -negamax(b, 1, DEPTH - 1, -Infinity, Infinity, 1);
      b[idx] = 0;
      if (s > best) { best = s; choice = c; }
    }
    return choice;
  }
  function easyColumn(b) {
    var free = [], c;
    for (c = 0; c < W; c++) if (!b[c]) free.push(c);
    return free.length ? free[hashOf(b) % free.length] : -1;
  }
  function mediumColumn(b) {
    var free = legalCols(b), i, c, idx, w;
    if (!free.length) return -1;
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 2;
      w = winAt(b, idx);
      b[idx] = 0;
      if (w) return c;
    }
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 1;
      w = winAt(b, idx);
      b[idx] = 0;
      if (w) return c;
    }
    var seed = hashOf(b), best = -Infinity, choice = free[0];
    for (i = 0; i < free.length; i++) {
      c = free[i];
      idx = landRow(b, c) * W + c;
      b[idx] = 2;
      var s = evalBoard(b, 2), danger = false, threats = 0, j, cc, ii;
      for (j = 0; j < W && !danger; j++) {
        cc = ORDER[j];
        if (b[cc]) continue;
        ii = landRow(b, cc) * W + cc;
        b[ii] = 1;
        if (winAt(b, ii)) danger = true;
        b[ii] = 0;
      }
      if (danger) s -= 400;
      else {
        for (j = 0; j < W; j++) {
          cc = ORDER[j];
          if (b[cc]) continue;
          ii = landRow(b, cc) * W + cc;
          b[ii] = 2;
          if (winAt(b, ii)) threats++;
          b[ii] = 0;
        }
        if (threats > 1) s += 140;
      }
      b[idx] = 0;
      s += ((((seed ^ Math.imul(c + 1, 2654435761)) >>> 0) % 1000) / 1000) * 6;
      if (s > best) { best = s; choice = c; }
    }
    return choice;
  }
  function aiMove(b, lv) {
    if (lv === 'hard') return hardColumn(b);
    if (lv === 'easy') return easyColumn(b);
    return mediumColumn(b);
  }

  /* ---------- DOM ---------- */
  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  var el = {
    board: $('[data-board]'),
    pieces: $('[data-pieces]'),
    cols: $all('.c4-col'),
    cells: $all('.c4-cell'),
    overlay: $('[data-overlay]'),
    status: $('[data-status]'),
    w: $('[data-w]'), d: $('[data-d]'), l: $('[data-l]'),
    labW: $('[data-lab-w]'), labL: $('[data-lab-l]'),
    modes: $all('[data-mode]'),
    levels: $all('[data-level]'),
    levelWrap: $('[data-levels]'),
    newBtn: $('[data-new]'),
    resetBtn: $('[data-reset]')
  };

  var mode = 'cpu', level = 'medium';
  var scores = { cpu: { w: 0, d: 0, l: 0 }, pvp: { w: 0, d: 0, l: 0 } };

  function levelLabel() { return level.charAt(0).toUpperCase() + level.slice(1); }
  function ensureLb() {
    var cur = store.get('lb', null), src = store.get('lbSrc', null);
    var s = { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l };
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || !src || typeof src !== 'object' || src.w !== s.w || src.d !== s.d || src.l !== s.l) {
      cur = {};
      cur[level] = { w: s.w, d: s.d, l: s.l };
      store.set('lb', cur);
      store.set('lbSrc', { w: s.w, d: s.d, l: s.l });
    }
    return cur;
  }
  function syncLbSrc() { store.set('lbSrc', { w: scores.cpu.w, d: scores.cpu.d, l: scores.cpu.l }); }
  function hudRecord() {
    if (mode !== 'cpu') return scores.pvp;
    ensureLb();
    return UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
  }
  function lbResultFor(outcome) {
    if (mode !== 'cpu') return { excluded: true, outcome: 'neutral' };
    ensureLb();
    var rec = UP.lbLocal.get(store, 'lb', level) || { w: 0, d: 0, l: 0 };
    return {
      metric: { label: 'Wins', value: rec.w, display: String(rec.w), hi: true },
      variant: 'vs Computer \u00B7 ' + levelLabel(),
      details: [['Record', rec.w + 'W \u00B7 ' + rec.d + 'D \u00B7 ' + rec.l + 'L'], ['Last result', outcome === 'win' ? 'Win' : outcome === 'loss' ? 'Loss' : 'Draw']],
      outcome: outcome,
      excluded: false,
    };
  }
  var board = zeros();
  var shown = zeros();
  var pieces = zeros();
  var turn = 1, over = false, winner = 0, winCells = [], lock = false;
  var pending = 0, gen = 0, resultToken = 0, resultShown = false;

  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function setStatus(text) { el.status.textContent = text; }

  function syncCols() {
    var locked = over || lock || !!pending || (mode === 'cpu' && turn !== 1);
    for (var c = 0; c < W; c++) {
      var r = landRow(board, c), btn = el.cols[c];
      btn.setAttribute('aria-disabled', locked || r < 0 ? 'true' : 'false');
      btn.setAttribute('aria-label', r < 0 ? 'Column ' + (c + 1) + ' is full' : 'Drop in column ' + (c + 1));
      if (r >= 0) btn.style.setProperty('--gr', r);
    }
    el.board.setAttribute('data-turn', String(turn));
  }

  function render(animIdx) {
    var i, v;
    for (i = 0; i < N; i++) {
      v = board[i];
      if (v && !shown[i]) {
        var row = (i / W) | 0, col = i % W;
        var pe = document.createElement('div');
        pe.className = 'c4-piece ' + (v === 1 ? 'is-r' : 'is-y');
        pe.style.setProperty('--c', col);
        pe.style.setProperty('--r', row);
        var disc = document.createElement('span');
        disc.className = 'c4-disc';
        pe.appendChild(disc);
        if (i === animIdx) {
          pe.style.setProperty('--from', (-(row + 1) * 100) + '%');
          pe.classList.add('is-drop');
        }
        el.pieces.appendChild(pe);
        pieces[i] = pe;
        shown[i] = v;
      }
      var win = winCells.indexOf(i) >= 0;
      if (pieces[i]) pieces[i].classList.toggle('is-win', win);
      el.cells[i].classList.toggle('is-win', win);
    }
    var sc = hudRecord();
    el.w.textContent = String(sc.w);
    el.d.textContent = String(sc.d);
    el.l.textContent = String(sc.l);
    el.labW.textContent = mode === 'cpu' ? 'Wins' : 'Red wins';
    el.labL.textContent = mode === 'cpu' ? 'Losses' : 'Yellow wins';
    el.modes.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-mode') === mode));
    });
    el.levels.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-level') === level));
      btn.disabled = mode !== 'cpu';
    });
    el.levelWrap.classList.toggle('is-off', mode !== 'cpu');
    syncCols();
  }

  function save() {
    store.set('state', { mode: mode, level: level, board: board.slice(), turn: turn });
  }
  function saveScores() { store.set('scores', scores); }

  function turnText() {
    if (mode === 'cpu') return turn === 1 ? 'Your turn. Drop a red disc.' : 'Computer thinking\u2026';
    return turn === 1 ? 'Red to play. Pick a column.' : 'Yellow to play. Pick a column.';
  }
  function endText() {
    if (!winner) return 'Draw. The grid is full and nobody connected four.';
    var dir = winDir(winCells), who;
    if (mode === 'cpu') {
      who = winner === 1 ? 'You win. Red lines up four ' : 'Computer wins. Yellow lines up four ';
      return who + dir + '.';
    }
    return (winner === 1 ? 'Red wins' : 'Yellow wins') + ', four in a row ' + dir + '.';
  }
  function clearResult() {
    resultToken++;
    resultShown = false;
    el.overlay.replaceChildren();
  }

  /* ---------- result overlay ---------- */
  function showResult() {
    if (resultShown || !over) return;
    resultShown = true;
    var tok = ++resultToken, sc = hudRecord();
    var kicker, title, text, dir = winCells.length ? winDir(winCells) : '';
    if (!winner) {
      kicker = 'Draw';
      title = 'Grid full.';
      text = 'No four in a row for either colour.';
    } else if (mode === 'cpu') {
      kicker = winner === 1 ? 'You win' : 'Computer wins';
      title = winner === 1 ? 'Red connects four.' : 'Yellow connects four.';
      text = (winner === 1 ? 'Red lines up four ' : 'Yellow lines up four ') + dir + '.';
    } else {
      kicker = winner === 1 ? 'Red wins' : 'Yellow wins';
      title = winner === 1 ? 'Red connects four.' : 'Yellow connects four.';
      text = 'Four in a row ' + dir + '.';
    }
    var lbResult = lbResultFor(!winner ? 'draw' : winner === 1 ? 'win' : 'loss');
    UP.result({
      mount: el.overlay,
      kicker: kicker,
      title: title,
      text: text,
      result: lbResult,
      stats: [[el.labW.textContent, String(sc.w)], ['Draws', String(sc.d)], [el.labL.textContent, String(sc.l)]],
      actions: [
        { id: 'again', label: 'New round', kind: 'primary' },
        { id: 'view', label: 'View board', kind: 'secondary' }
      ]
    }).then(function (id) {
      if (tok !== resultToken) return;
      el.overlay.replaceChildren();
      resultShown = false;
      if (id === 'again') { newRound(true); return; }
      focusCol(firstPlayable());
    });
  }

  /* ---------- game flow ---------- */
  function finish(cells, win, animIdx) {
    over = true;
    winner = win;
    winCells = cells || [];
    lock = true;
    var sc = scores[mode];
    if (mode === 'cpu') ensureLb();
    if (win === 1) sc.w++;
    else if (!win) sc.d++;
    else sc.l++;
    saveScores();
    if (mode === 'cpu') { UP.lbLocal.add(store, 'lb', level, !win ? 'draw' : win === 1 ? 'win' : 'loss'); syncLbSrc(); }
    render(animIdx);
    setStatus(endText());
    save();
    UP.sfx(!win ? 'move' : mode === 'cpu' && win === 2 ? 'lose' : 'win');
    var g = gen, t = pause(END_WAIT);
    resultShown = false;
    if (t === 0) { showResult(); return; }
    setTimeout(function () { if (g === gen) showResult(); }, t);
  }

  function aiTurn() {
    pending = 0;
    if (over || mode !== 'cpu' || turn !== 2) { syncCols(); return; }
    var col = aiMove(board, level);
    if (col < 0) { syncCols(); return; }
    lock = false;
    place(col, 2);
  }

  function place(col, p) {
    var row = landRow(board, col);
    if (row < 0) return;
    var idx = row * W + col;
    board[idx] = p;
    turn = 3 - p;
    var cells = winAt(board, idx);
    if (cells || board.indexOf(0) < 0) {
      finish(cells, cells ? p : 0, idx);
      return;
    }
    lock = true;
    render(idx);
    save();
    UP.sfx('move');
    var g = gen;
    setStatus(turnText());
    if (mode === 'cpu' && turn === 2) {
      var wait = pause(DROP + AI_WAIT);
      if (wait === 0) { lock = false; aiTurn(); return; }
      pending = setTimeout(function () {
        if (g !== gen) return;
        pending = 0;
        lock = false;
        aiTurn();
      }, wait);
      return;
    }
    var d = pause(DROP);
    if (d === 0) { lock = false; syncCols(); return; }
    pending = setTimeout(function () {
      if (g !== gen) return;
      pending = 0;
      lock = false;
      syncCols();
    }, d);
  }

  function humanInput(col) {
    if (over || lock || pending) return;
    if (!(col >= 0 && col < W)) return;
    if (mode === 'cpu' && turn !== 1) return;
    if (board[col]) return;
    place(col, turn);
  }

  function newRound(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    board = zeros();
    shown = zeros();
    pieces = zeros();
    el.pieces.replaceChildren();
    turn = 1;
    over = false;
    winner = 0;
    winCells = [];
    lock = false;
    render(-1);
    save();
    setStatus(turnText());
    if (focus) focusCol(0);
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || (s.mode !== 'cpu' && s.mode !== 'pvp')) return false;
    if (s.level !== 'easy' && s.level !== 'medium' && s.level !== 'hard') return false;
    if (!Array.isArray(s.board) || s.board.length !== N) return false;
    var i, r, c;
    for (i = 0; i < N; i++) if (s.board[i] !== 0 && s.board[i] !== 1 && s.board[i] !== 2) return false;
    for (c = 0; c < W; c++) {
      var gap = false;
      for (r = H - 1; r >= 0; r--) {
        var v = s.board[r * W + c];
        if (!v) gap = true;
        else if (gap) return false;
      }
    }
    return s.turn === 1 || s.turn === 2;
  }
  function load() {
    var s = store.get('scores', null);
    if (s && typeof s === 'object') {
      ['cpu', 'pvp'].forEach(function (m) {
        var o = s[m];
        if (o && typeof o === 'object') {
          ['w', 'd', 'l'].forEach(function (k) {
            scores[m][k] = Math.max(0, Math.floor(Number(o[k]) || 0));
          });
        }
      });
    }
    var st = store.get('state', null);
    if (!validState(st)) {
      render(-1);
      setStatus(turnText());
      return;
    }
    mode = st.mode;
    level = st.level;
    board = st.board.slice();
    turn = st.turn;
    var w = findWin(board), full = board.indexOf(0) < 0;
    if (w || full) {
      over = true;
      winner = w ? w.p : 0;
      winCells = w ? w.cells : [];
      lock = true;
      render(-1);
      setStatus(endText());
      showResult();
      return;
    }
    render(-1);
    setStatus(turnText());
    if (mode === 'cpu' && turn === 2) {
      var g = ++gen, wait = pause(AI_WAIT);
      if (wait === 0) { lock = false; aiTurn(); return; }
      lock = true;
      syncCols();
      pending = setTimeout(function () {
        if (g !== gen) return;
        pending = 0;
        lock = false;
        aiTurn();
      }, wait);
    }
  }

  /* ---------- focus + events ---------- */
  function focusCol(i) {
    for (var k = 0; k < W; k++) el.cols[k].tabIndex = k === i ? 0 : -1;
    try { el.cols[i].focus({ preventScroll: true }); } catch (e) { el.cols[i].focus(); }
  }
  function firstPlayable() {
    for (var c = 0; c < W; c++) if (!board[c]) return c;
    return 0;
  }

  el.board.addEventListener('click', function (e) {
    var b = e.target.closest('.c4-col');
    if (b) humanInput(Number(b.getAttribute('data-col')));
  });
  el.board.addEventListener('focusin', function (e) {
    var b = e.target.closest('.c4-col');
    if (!b) return;
    var i = Number(b.getAttribute('data-col'));
    for (var k = 0; k < W; k++) el.cols[k].tabIndex = k === i ? 0 : -1;
  });
  el.board.addEventListener('keydown', function (e) {
    var b = e.target.closest('.c4-col');
    if (!b) return;
    var i = Number(b.getAttribute('data-col')), n = -1;
    if (e.key === 'ArrowLeft') n = (i + W - 1) % W;
    else if (e.key === 'ArrowRight') n = (i + 1) % W;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = W - 1;
    if (n >= 0) { e.preventDefault(); focusCol(n); }
  });

  el.modes.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = btn.getAttribute('data-mode');
      if (m === mode) return;
      mode = m;
      UP.sfx('tap');
      newRound(false);
    });
  });
  el.levels.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (mode !== 'cpu') return;
      var lv = btn.getAttribute('data-level');
      if (lv === level) return;
      level = lv;
      UP.sfx('tap');
      newRound(false);
    });
  });
  el.newBtn.addEventListener('click', function () {
    UP.sfx('tap');
    newRound(false);
  });
  el.resetBtn.addEventListener('click', function () {
    scores[mode] = { w: 0, d: 0, l: 0 };
    saveScores();
    if (mode === 'cpu') {
      var lrec = store.get('lb', null);
      if (lrec && typeof lrec === 'object') {
        lrec.easy = { w: 0, d: 0, l: 0 }; lrec.medium = { w: 0, d: 0, l: 0 }; lrec.hard = { w: 0, d: 0, l: 0 };
        store.set('lb', lrec); syncLbSrc();
      }
    }
    UP.sfx('tap');
    render(-1);
  });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (!e.repeat && e.key.length === 1 && e.key >= '1' && e.key <= '7') {
      e.preventDefault();
      humanInput(Number(e.key) - 1);
    }
  });

  load();
})();
