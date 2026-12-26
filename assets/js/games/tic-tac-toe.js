/* Tic-Tac-Toe · 1UP board game. No dependencies; talks only to window.UP + its own root.
   Rules implemented (standard 3x3 tic-tac-toe):
   - Two players alternate marking one empty square of a 3x3 grid; X moves first.
   - The first player to complete a row, column or diagonal of three wins.
   - If all nine squares are filled with no line, the round is a draw.
   - vs Computer: the human is X and moves first; O replies. Hard is full minimax
     (optimal play, so the human can never win), Medium takes wins and blocks immediate
     threats, Easy picks at random. 2 Players: pass-and-play on the same board.
   Sources: https://en.wikipedia.org/wiki/Tic-tac-toe (game rules, first-player draw with perfect play). */
(function () {
  'use strict';

  var root = document.querySelector('[data-game="tic-tac-toe"]');
  if (!root || !window.UP) return;
  var UP = window.UP;
  var store = UP.store('tic-tac-toe');
  var THINK = 380;
  var END_WAIT = 640;
  var SVG = 'http://www.w3.org/2000/svg';
  var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  var LINE_NAMES = ['top row', 'middle row', 'bottom row', 'left column', 'middle column', 'right column', 'diagonal', 'diagonal'];

  function $(s) { return root.querySelector(s); }
  function $all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }

  var el = {
    cells: $all('.ttt-cell'),
    board: $('[data-board]'),
    win: $('[data-win]'),
    winLine: $('[data-win] line'),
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
  var board = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  var shown = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  var turn = 1, over = false, winner = 0, winLine = -1, lock = false;
  var pending = 0, gen = 0, resultToken = 0, resultShown = false;

  /* ---------- pure rules ---------- */
  function winInfo(b) {
    for (var i = 0; i < LINES.length; i++) {
      var L = LINES[i];
      if (b[L[0]] && b[L[0]] === b[L[1]] && b[L[1]] === b[L[2]]) return { p: b[L[0]], line: i };
    }
    return null;
  }
  function full(b) {
    for (var i = 0; i < 9; i++) if (!b[i]) return false;
    return true;
  }
  function freeCells(b) {
    var a = [];
    for (var i = 0; i < 9; i++) if (!b[i]) a.push(i);
    return a;
  }
  function pause(ms) { return UP.reducedMotion() ? 0 : ms; }
  function winsWith(b, i, p) {
    b[i] = p;
    var hit = !!winInfo(b);
    b[i] = 0;
    return hit;
  }
  // Deterministic pick: the same position always yields the same "random" square.
  function seedOf(b) {
    var h = 2166136261;
    for (var i = 0; i < 9; i++) {
      h ^= b[i] + i * 3 + 1;
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  // Negamax: called at the start of player p's turn. A win for the player who just moved
  // scores poorly for p (depth - 10); faster wins score higher for the winner.
  function negamax(b, p, depth, alpha, beta) {
    if (winInfo(b)) return depth - 10;
    if (full(b)) return 0;
    var moves = freeCells(b), best = -Infinity;
    for (var k = 0; k < moves.length; k++) {
      b[moves[k]] = p;
      var s = -negamax(b, 3 - p, depth + 1, -beta, -alpha);
      b[moves[k]] = 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }
  // Perfect play for O (the computer, player 2).
  function perfectMove(b) {
    var moves = freeCells(b), best = -Infinity, choice = moves[0];
    for (var k = 0; k < moves.length; k++) {
      b[moves[k]] = 2;
      var s = -negamax(b, 1, 1, -Infinity, Infinity);
      b[moves[k]] = 0;
      if (s > best) { best = s; choice = moves[k]; }
    }
    return choice;
  }
  function aiMove(b, lv) {
    var free = freeCells(b);
    if (!free.length) return -1;
    if (lv === 'hard') return perfectMove(b);
    if (lv === 'easy') return free[seedOf(b) % free.length];
    var i;
    for (i = 0; i < free.length; i++) if (winsWith(b, free[i], 2)) return free[i];
    for (i = 0; i < free.length; i++) if (winsWith(b, free[i], 1)) return free[i];
    return free[seedOf(b) % free.length];
  }

  /* ---------- drawing ---------- */
  function makeMark(p) {
    var svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ttt-m ttt-m--' + (p === 1 ? 'x' : 'o'));
    if (p === 1) {
      var a = document.createElementNS(SVG, 'path');
      a.setAttribute('d', 'M6 6l12 12');
      var b = document.createElementNS(SVG, 'path');
      b.setAttribute('d', 'M18 6 6 18');
      svg.appendChild(a);
      svg.appendChild(b);
    } else {
      var c = document.createElementNS(SVG, 'circle');
      c.setAttribute('cx', '12');
      c.setAttribute('cy', '12');
      c.setAttribute('r', '6.6');
      svg.appendChild(c);
    }
    return svg;
  }
  function inWinLine(k) {
    return winLine >= 0 && LINES[winLine].indexOf(k) >= 0;
  }
  function render(animIdx) {
    var k, v;
    for (k = 0; k < 9; k++) {
      v = board[k];
      if (shown[k] !== v) {
        shown[k] = v;
        var cell = el.cells[k];
        cell.replaceChildren();
        cell.classList.remove('is-x', 'is-o', 'is-new');
        if (v) {
          cell.appendChild(makeMark(v));
          cell.classList.add(v === 1 ? 'is-x' : 'is-o');
          if (k === animIdx) cell.classList.add('is-new');
        }
      }
      var cell2 = el.cells[k];
      var label = 'Row ' + (Math.floor(k / 3) + 1) + ', column ' + (k % 3 + 1) + ', ' + (v === 1 ? 'X' : v === 2 ? 'O' : 'empty');
      if (inWinLine(k)) label += ', winning square';
      cell2.setAttribute('aria-label', label);
      cell2.setAttribute('aria-disabled', v || over || (mode === 'cpu' && turn !== 1) ? 'true' : 'false');
      cell2.classList.toggle('is-win', inWinLine(k));
    }
    if (winLine >= 0) {
      var L = LINES[winLine], a = L[0], b = L[2];
      el.winLine.setAttribute('x1', (a % 3) + 0.5);
      el.winLine.setAttribute('y1', Math.floor(a / 3) + 0.5);
      el.winLine.setAttribute('x2', (b % 3) + 0.5);
      el.winLine.setAttribute('y2', Math.floor(b / 3) + 0.5);
      el.win.classList.add('is-on');
    } else {
      el.win.classList.remove('is-on');
      el.winLine.setAttribute('x2', el.winLine.getAttribute('x1'));
      el.winLine.setAttribute('y2', el.winLine.getAttribute('y1'));
    }
    var sc = hudRecord();
    el.w.textContent = String(sc.w);
    el.d.textContent = String(sc.d);
    el.l.textContent = String(sc.l);
    el.labW.textContent = mode === 'cpu' ? 'Wins' : 'X wins';
    el.labL.textContent = mode === 'cpu' ? 'Losses' : 'O wins';
    el.modes.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-mode') === mode));
    });
    el.levels.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-level') === level));
      btn.disabled = mode !== 'cpu';
    });
    el.levelWrap.classList.toggle('is-off', mode !== 'cpu');
  }
  function setStatus(text) { el.status.textContent = text; }
  function save() {
    store.set('state', { mode: mode, level: level, board: board.slice(), turn: turn });
  }
  function saveScores() { store.set('scores', scores); }

  function endText() {
    if (!winner) return 'Draw. All nine squares are full.';
    if (mode === 'cpu') {
      return (winner === 1 ? 'You win. X completes the ' : 'Computer wins. O completes the ') + LINE_NAMES[winLine] + '.';
    }
    return (winner === 1 ? 'X wins' : 'O wins') + ', completing the ' + LINE_NAMES[winLine] + '.';
  }
  function turnText() {
    if (mode === 'cpu') return turn === 1 ? 'Your turn. Place an X.' : 'Computer thinking\u2026';
    return turn === 1 ? 'X to play. Pick a square.' : 'O to play. Pick a square.';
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
    var tok = ++resultToken;
    var sc = hudRecord();
    var kicker, title, text;
    if (!winner) {
      kicker = 'Draw';
      title = 'Nobody lined up.';
      text = 'All nine squares are full.';
    } else if (mode === 'cpu') {
      kicker = winner === 1 ? 'You win' : 'Computer wins';
      title = winner === 1 ? 'Three in a row.' : 'O got there first.';
      text = (winner === 1 ? 'X completes the ' : 'O completes the ') + LINE_NAMES[winLine] + '.';
    } else {
      kicker = winner === 1 ? 'X wins' : 'O wins';
      title = winner === 1 ? 'X takes the round.' : 'O takes the round.';
      text = 'Three in a row on the ' + LINE_NAMES[winLine] + '.';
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
      focusCell(firstEmpty());
    });
  }

  /* ---------- game flow ---------- */
  function finish(win, line, animIdx) {
    over = true;
    winner = win;
    winLine = line;
    lock = true;
    var sc = scores[mode];
    if (mode === 'cpu') ensureLb();
    if (win === 1) sc.w++;
    else if (win === 0) sc.d++;
    else sc.l++;
    saveScores();
    if (mode === 'cpu') { UP.lbLocal.add(store, 'lb', level, !win ? 'draw' : win === 1 ? 'win' : 'loss'); syncLbSrc(); }
    render(animIdx >= 0 ? animIdx : -1);
    setStatus(endText());
    save();
    UP.sfx(!win ? 'move' : mode === 'cpu' && win === 2 ? 'lose' : 'win');
    var g = gen, t = pause(END_WAIT);
    resultShown = false;
    if (t === 0) { showResult(); return; }
    setTimeout(function () { if (g === gen) showResult(); }, t);
  }

  function play(i, p) {
    board[i] = p;
    turn = 3 - p;
    var w = winInfo(board);
    if (w) { finish(w.p, w.line, i); return; }
    if (full(board)) { finish(0, -1, i); return; }
    render(i);
    save();
    UP.sfx('move');
    if (mode === 'cpu' && turn === 2) { scheduleAI(); return; }
    setStatus(turnText());
  }

  function aiTurn() {
    pending = 0;
    if (over || mode !== 'cpu' || turn !== 2) return;
    var i = aiMove(board, level);
    lock = false;
    if (i < 0) return;
    play(i, 2);
  }
  function scheduleAI() {
    var g = ++gen;
    lock = true;
    setStatus(turnText());
    var t = pause(THINK);
    if (t === 0) { aiTurn(); return; }
    pending = setTimeout(function () { if (g === gen) aiTurn(); }, t);
  }

  function humanInput(i) {
    if (over || lock || pending) return;
    if (!(i >= 0 && i < 9) || board[i]) return;
    if (mode === 'cpu' && turn !== 1) return;
    play(i, turn);
  }

  function newRound(focus) {
    gen++;
    if (pending) { clearTimeout(pending); pending = 0; }
    clearResult();
    board = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    turn = 1;
    over = false;
    winner = 0;
    winLine = -1;
    lock = false;
    render(-1);
    save();
    setStatus(turnText());
    if (focus) focusCell(0);
  }

  /* ---------- persistence ---------- */
  function validState(s) {
    if (!s || (s.mode !== 'cpu' && s.mode !== 'pvp')) return false;
    if (s.level !== 'easy' && s.level !== 'medium' && s.level !== 'hard') return false;
    if (!Array.isArray(s.board) || s.board.length !== 9) return false;
    for (var i = 0; i < 9; i++) if (s.board[i] !== 0 && s.board[i] !== 1 && s.board[i] !== 2) return false;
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
    var w = winInfo(board);
    if (w || full(board)) {
      over = true;
      winner = w ? w.p : 0;
      winLine = w ? w.line : -1;
      lock = true;
      render(-1);
      setStatus(endText());
      showResult();
      return;
    }
    render(-1);
    setStatus(turnText());
    if (mode === 'cpu' && turn === 2) scheduleAI();
  }

  /* ---------- focus + events ---------- */
  function focusCell(i) {
    for (var k = 0; k < 9; k++) el.cells[k].tabIndex = k === i ? 0 : -1;
    try { el.cells[i].focus({ preventScroll: true }); } catch (e) { el.cells[i].focus(); }
  }
  function firstEmpty() {
    for (var i = 0; i < 9; i++) if (!board[i]) return i;
    return 0;
  }

  el.board.addEventListener('click', function (e) {
    var b = e.target.closest('.ttt-cell');
    if (b) humanInput(Number(b.getAttribute('data-cell')));
  });
  el.board.addEventListener('focusin', function (e) {
    var b = e.target.closest('.ttt-cell');
    if (!b) return;
    var i = Number(b.getAttribute('data-cell'));
    for (var k = 0; k < 9; k++) el.cells[k].tabIndex = k === i ? 0 : -1;
  });
  el.board.addEventListener('keydown', function (e) {
    var b = e.target.closest('.ttt-cell');
    if (!b) return;
    var i = Number(b.getAttribute('data-cell')), r = Math.floor(i / 3), c = i % 3, n = -1;
    if (e.key === 'ArrowLeft') n = r * 3 + (c + 2) % 3;
    else if (e.key === 'ArrowRight') n = r * 3 + (c + 1) % 3;
    else if (e.key === 'ArrowUp') n = ((r + 2) % 3) * 3 + c;
    else if (e.key === 'ArrowDown') n = ((r + 1) % 3) * 3 + c;
    if (n >= 0) { e.preventDefault(); focusCell(n); }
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
    if (!e.repeat && e.key.length === 1 && e.key >= '1' && e.key <= '9') {
      e.preventDefault();
      humanInput(Number(e.key) - 1);
    }
  });

  load();
})();
